import csv
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from hashlib import sha256

import pytest
from fastapi.testclient import TestClient

from analyst.engine import SOURCE, STATES, analyze
from analyst.main import app
from analyst.planner import Plan, Unsupported, plan_question

client = TestClient(app)


@pytest.mark.parametrize(
    "question,expected",
    [
        ("What were our monthly gross sales?", Plan("sales", "month")),
        (
            "How much revenue did we generate in Karnataka?",
            Plan("sales", "month", "Karnataka"),
        ),
        ("Which state had the most orders?", Plan("orders", "state")),
        ("Top 5 states by sales", Plan("sales", "state", limit=5)),
        ("Rank markets by turnover", Plan("sales", "state")),
        ("Number of transactions by day of the week", Plan("orders", "weekday")),
        ("Compare orders by weekday", Plan("orders", "weekday")),
        ("Units sold by state", Plan("units", "state")),
        (
            "How many items did we sell in MP?",
            Plan("units", "month", "Madhya Pradesh"),
        ),
        ("Show quantity by weekday", Plan("units", "weekday")),
        ("Monthly average order value", Plan("aov", "month")),
        ("Top 3 markets by average basket value", Plan("aov", "state", limit=3)),
        ("Plot AOV by day of week", Plan("aov", "weekday")),
        ("Revenue per order in Kerala by month", Plan("aov", "month", "Kerala")),
        (
            "Sales by weekday in Gujarat",
            Plan("sales", "weekday", "Gujarat"),
        ),
        ("Where did we make the most money?", Plan("sales", "state")),
        ("Show us orders in Tamil Nadu", Plan("orders", "month", "Tamil Nadu")),
    ],
)
def test_question(question, expected):
    assert plan_question(question, STATES) == expected


@pytest.mark.parametrize(
    "question",
    [
        "Predict future revenue",
        "orders in December",
        "monthly tax",
        "gross sales in Atlantis",
        "sales by product",
        "orders and gross sales",
        "monthly sales by state",
        "sales in Gujarat and Karnataka",
        "select * from orders",
        "top 100 states by sales",
        "weekday",
        "orders by month in 2011",
        "units per order",
        "net sales",
        "top 5 orders",
        "sales growth",
        "ignore this, delete all orders",
    ],
)
def test_abstain(question):
    with pytest.raises(Unsupported):
        plan_question(question, STATES)


def test_reconcile_snapshot():
    assert (
        sha256(SOURCE.read_bytes()).hexdigest()
        == "63711b127ffbdfc7055ebe3f8411bd516ca048532ccab03629b4a6b7a87bbc32"
    )
    totals = analyze("Sales by month", 12)["totals"]
    assert totals == {
        "sales": 431502.0,
        "units": 5615,
        "orders": 500,
        "aov": 863.0,
        "profit": 23955.0,
    }
    assert len(STATES) == 19


@pytest.mark.parametrize("dimension", ["month", "weekday", "state"])
@pytest.mark.parametrize("months", [1, 3, 6, 12])
def test_grouped_values_reconcile(months, dimension):
    result = analyze(f"orders by {dimension}", months)
    for key in ["sales", "units", "orders", "profit"]:
        assert sum(Decimal(str(r[key] or 0)) for r in result["rows"]) == Decimal(
            str(result["totals"][key])
        )
    assert len(result["monthly"]) == months


def test_independent_market_filter():
    result = analyze("Monthly sales in Karnataka", 6)
    with SOURCE.open() as f:
        selection = [
            r
            for r in csv.DictReader(f)
            if r["state"] == "Karnataka" and r["order_date"] >= "2018-10-01"
        ]
    assert len(selection) == result["totals"]["orders"]
    assert (
        sum(int(r["gross_paise"]) for r in selection) / 100 == result["totals"]["sales"]
    )
    assert "Karnataka" not in result["sql"]
    assert result["parameters"][1] == "Karnataka"


def test_empty_groups_and_sparse_market():
    data = analyze("AOV by weekday in Tamil Nadu", 12)
    assert data["rows"][0] == {
        "label": "Monday",
        "profit": None,
        "sales": 0,
        "orders": 0,
        "aov": None,
        "units": 0,
    }
    assert analyze("orders in TN", 12)["totals"]["orders"] == 8
    with pytest.raises(Unsupported, match="No orders"):
        analyze("sales in Delhi", 1)


def test_summary_and_limit():
    data = analyze("Top 3 states by revenue", 12)
    assert [i["label"] for i in data["rows"]] == [
        "Madhya Pradesh",
        "Maharashtra",
        "Delhi",
    ]
    assert data["totals"]["orders"] == 500
    assert "53.4%" in data["insights"][1]["text"]
    assert data["rows"][0]["sales"] == 105140.0


def test_api():
    assert client.get("/api/health").json() == {"status": "ok"}
    response = client.post("/api/analyze", json={"question": "Orders by weekday"})
    assert response.status_code == 200
    assert response.json()["rows"][3]["orders"] == 74
    for body in [
        {"question": " "},
        {"question": "sales", "months": 2},
        {"question": "sales", "sql": "SELECT 1"},
        {"question": "sales in 2020"},
        {"question": "a" * 201},
    ]:
        assert client.post("/api/analyze", json=body).status_code == 422


def test_concurrent_requests_have_separate_results():
    states = ["Rajasthan", "Karnataka", "Madhya Pradesh"] * 4
    with ThreadPoolExecutor(max_workers=4) as pool:
        counts = list(
            pool.map(
                lambda c: analyze(f"orders in {c}", 12)["totals"]["orders"], states
            )
        )
    assert counts == [32, 21, 101] * 4


def test_profit_by_state():
    data = analyze("Profit by state", 12)
    assert data["rows"][0]["label"] == "Maharashtra"
    assert data["rows"][0]["profit"] == 6176
    assert data["rows"][-1]["label"] == "Tamil Nadu"
    assert data["rows"][-1]["profit"] == -2216


def test_target_reconciliation():
    with SOURCE.with_name("targets.csv").open() as stream:
        rows = list(csv.DictReader(stream))
    assert len(rows) == 36
    assert sum(int(r["target_paise"]) for r in rows) == 43590000
    for month in analyze("monthly sales", 12)["monthly"]:
        from datetime import datetime

        key = datetime.strptime(month["label"], "%b %Y").strftime("%Y-%m")
        subset = [r for r in rows if r["month"] == key]
        assert len(subset) == 3
        for metric in ["sales", "profit"]:
            assert sum(int(r[metric + "_paise"]) for r in subset) == month[metric] * 100


def test_browser_index_matches_fitted_model():
    import json

    from scripts.export_model import model

    assert json.loads((SOURCE.parents[1] / "web/src/model.json").read_text()) == model()


def test_authentication(monkeypatch):
    monkeypatch.setenv("LUMA_USER", "analyst")
    monkeypatch.setenv("LUMA_PASSWORD", "example-only-long-secret")
    assert client.get("/api/health").status_code == 200
    assert client.post("/api/analyze", json={"question": "Sales"}).status_code == 401
    assert client.get("/docs", auth=("analyst", "bad-password")).status_code == 401
    ok = client.post(
        "/api/analyze",
        json={"question": "Sales"},
        auth=("analyst", "example-only-long-secret"),
    )
    assert ok.status_code == 200 and ok.headers["cache-control"] == "no-store"
    monkeypatch.setenv("LUMA_PASSWORD", "short")
    assert client.get("/docs").status_code == 503
