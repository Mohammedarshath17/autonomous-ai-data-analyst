import csv
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from hashlib import sha256

import pytest
from fastapi.testclient import TestClient

from analyst.engine import COUNTRIES, SOURCE, analyze
from analyst.main import app
from analyst.planner import Plan, Unsupported, plan_question

client = TestClient(app)


@pytest.mark.parametrize(
    "question,expected",
    [
        ("What were our monthly gross sales?", Plan("sales", "month")),
        (
            "How much revenue did we generate in France?",
            Plan("sales", "month", "France"),
        ),
        ("Which country had the most orders?", Plan("orders", "country")),
        ("Top 5 countries by sales", Plan("sales", "country", limit=5)),
        ("Rank markets by turnover", Plan("sales", "country")),
        ("Number of transactions by day of the week", Plan("orders", "weekday")),
        ("Compare orders by weekday", Plan("orders", "weekday")),
        ("Units sold by country", Plan("units", "country")),
        (
            "How many items did we sell in the UK?",
            Plan("units", "month", "United Kingdom"),
        ),
        ("Show quantity by weekday", Plan("units", "weekday")),
        ("Monthly average order value", Plan("aov", "month")),
        ("Top 3 markets by average basket value", Plan("aov", "country", limit=3)),
        ("Plot AOV by day of week", Plan("aov", "weekday")),
        ("Revenue per order in Ireland by month", Plan("aov", "month", "EIRE")),
        (
            "Sales by weekday in the Netherlands",
            Plan("sales", "weekday", "Netherlands"),
        ),
        ("Where did we make the most money?", Plan("sales", "country")),
        ("Show us orders in the US", Plan("orders", "month", "USA")),
    ],
)
def test_question(question, expected):
    assert plan_question(question, COUNTRIES) == expected


@pytest.mark.parametrize(
    "question",
    [
        "Predict future revenue",
        "orders in December",
        "monthly profit",
        "gross sales in Atlantis",
        "sales by product",
        "orders and gross sales",
        "monthly sales by country",
        "sales in UK and France",
        "select * from orders",
        "top 100 countries by sales",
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
        plan_question(question, COUNTRIES)


def test_reconcile_snapshot():
    assert (
        sha256(SOURCE.read_bytes()).hexdigest()
        == "5769832df2f40caf9db3e45dbd78c4f099c3e2dca86895d20c8976204625759d"
    )
    totals = analyze("Sales by month", 12)["totals"]
    assert totals == {
        "sales": 10027891.86,
        "units": 5274128,
        "orders": 19141,
        "aov": 523.90,
    }
    assert len(COUNTRIES) == 38


@pytest.mark.parametrize("dimension", ["month", "weekday", "country"])
@pytest.mark.parametrize("months", [3, 6, 12])
def test_grouped_values_reconcile(months, dimension):
    result = analyze(f"orders by {dimension}", months)
    for key in ["sales", "units", "orders"]:
        assert sum(Decimal(str(r[key])) for r in result["rows"]) == Decimal(
            str(result["totals"][key])
        )
    assert len(result["monthly"]) == months


def test_independent_market_filter():
    result = analyze("Monthly sales in France", 6)
    with SOURCE.open() as f:
        selection = [
            r
            for r in csv.DictReader(f)
            if r["country"] == "France" and r["order_date"] >= "2011-06-01"
        ]
    assert len(selection) == result["totals"]["orders"]
    assert (
        sum(int(r["gross_pence"]) for r in selection) / 100 == result["totals"]["sales"]
    )
    assert "France" not in result["sql"]
    assert result["parameters"][1] == "France"


def test_empty_groups_and_sparse_market():
    data = analyze("AOV by weekday", 12)
    assert data["rows"][5] == {
        "label": "Saturday",
        "sales": 0,
        "orders": 0,
        "aov": None,
        "units": 0,
    }
    assert analyze("orders in Brazil", 12)["totals"]["orders"] == 1
    with pytest.raises(Unsupported, match="No orders"):
        analyze("sales in Brazil", 3)


def test_summary_and_limit():
    data = analyze("Top 3 countries by revenue", 12)
    assert [i["label"] for i in data["rows"]] == [
        "United Kingdom",
        "EIRE",
        "Netherlands",
    ]
    assert data["totals"]["orders"] == 19141
    assert "30.7%" in data["insights"][1]["text"]
    assert data["rows"][0]["sales"] == 8432599.99


def test_api():
    assert client.get("/api/health").json() == {"status": "ok"}
    response = client.post("/api/analyze", json={"question": "Orders by weekday"})
    assert response.status_code == 200
    assert response.json()["rows"][3]["orders"] == 4005
    for body in [
        {"question": " "},
        {"question": "sales", "months": 2},
        {"question": "sales", "sql": "SELECT 1"},
        {"question": "sales in 2020"},
        {"question": "a" * 201},
    ]:
        assert client.post("/api/analyze", json=body).status_code == 422


def test_concurrent_requests_have_separate_results():
    countries = ["Germany", "France", "United Kingdom"] * 4
    with ThreadPoolExecutor(max_workers=4) as pool:
        counts = list(
            pool.map(
                lambda c: analyze(f"orders in {c}", 12)["totals"]["orders"], countries
            )
        )
    assert counts == [440, 374, 17273] * 4
