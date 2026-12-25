"""Use one immutable snapshot and a separate DuckDB cursor for each request."""

from datetime import date
from pathlib import Path

import duckdb

from .planner import Plan, Unsupported, plan_question

SOURCE = Path(__file__).resolve().parents[1] / "data" / "orders.csv"
DATABASE = duckdb.connect(config={"threads": 2})
DATABASE.execute(
    "CREATE TABLE orders AS SELECT * FROM read_csv(?, header=true)", [str(SOURCE)]
)
DATABASE.execute("SET enable_external_access = false")
COUNTRIES = tuple(
    r[0]
    for r in DATABASE.execute(
        "SELECT DISTINCT country FROM orders ORDER BY 1"
    ).fetchall()
)
NAMES = {
    "sales": "gross sales",
    "units": "units sold",
    "orders": "orders",
    "aov": "average order value",
}
MEASURES = """coalesce(sum(gross_pence), 0) / 100 AS sales,
       count(gross_pence) AS orders,
       coalesce(sum(units), 0) AS units,
       round(avg(gross_pence) / 100, 2) AS aov"""
PERIODS = {12: date(2010, 12, 1), 6: date(2011, 6, 1), 3: date(2011, 9, 1)}


def compile_sql(plan: Plan, months: int, dimension: str) -> tuple[str, list]:
    """Only allow predefined columns and clauses. All user values are bound."""
    params = [PERIODS[months]]
    condition = "order_date >= $1 AND order_date < DATE '2011-12-01'"
    if plan.country:
        condition += " AND country = $2"
        params.append(plan.country)
    base = f"WITH filtered AS (\n  SELECT * FROM orders\n  WHERE {condition}\n)"
    if dimension == "total":
        return f"{base}\nSELECT {MEASURES}\nFROM filtered", params
    if dimension == "month":
        label = "strftime(period, '%b %Y')"
        source = """generate_series($1::DATE, DATE '2011-11-01', INTERVAL 1 MONTH) AS calendar(period)
LEFT JOIN filtered ON date_trunc('month', order_date) = period"""
        order = "GROUP BY period ORDER BY period"
    elif dimension == "weekday":
        label = "dayname(DATE '2011-01-03' + weekday_id::INTEGER - 1)"
        source = "range(1, 8) AS days(weekday_id)\nLEFT JOIN filtered ON isodow(order_date) = weekday_id"
        order = "GROUP BY weekday_id ORDER BY weekday_id"
    elif dimension == "country":
        if plan.metric not in NAMES:
            raise ValueError("Invalid metric")
        label = "country"
        source = "filtered"
        order = f"GROUP BY country ORDER BY {plan.metric} DESC, country"
        if plan.limit:
            params.append(plan.limit)
            order += f" LIMIT ${len(params)}"
    else:
        raise ValueError("Invalid dimension")
    return (
        f"{base}\nSELECT {label} AS label,\n       {MEASURES}\nFROM {source}\n{order}",
        params,
    )


def fetch(cursor, query):
    cursor.execute(*query)
    fields = [desc[0] for desc in cursor.description]
    return [dict(zip(fields, row, strict=True)) for row in cursor.fetchall()]


def amount(metric, value):
    return f"£{value:,.2f}" if metric in ("sales", "aov") else f"{value:,}"


def findings(plan, rows, totals, monthly, markets, weekdays):
    metric = plan.metric
    label = NAMES[metric]
    best = max((r for r in rows if r[metric] is not None), key=lambda r: r[metric])
    heading = {
        "month": "Peak month",
        "weekday": "Leading weekday",
        "country": "Top market",
    }[plan.dimension]
    summary = (
        f"{best['label']} ranked first for {label} at {amount(metric, best[metric])}."
    )
    if metric == "aov":
        summary += (
            f" Based on {best['orders']:,} order{'s' if best['orders'] != 1 else ''}."
        )
    notes = [{"title": heading, "text": summary}]
    previous, current = monthly[-2:]
    if previous[metric] and current[metric] is not None:
        change = (current[metric] / previous[metric] - 1) * 100
        direction = "rose" if change > 0 else "fell"
        trend = f"{label.capitalize()} {direction} {abs(change):.1f}% from October to November 2011."
        if change == 0:
            trend = f"{label.capitalize()} held steady from October to November 2011."
    else:
        trend = f"Orders occurred in {sum(r['orders'] > 0 for r in monthly)} of the {len(monthly)} selected months."
    notes.append({"title": "Latest trend", "text": trend})
    if not plan.country and plan.dimension != "country":
        market = max(markets, key=lambda r: r["sales"])
        share = market["sales"] / totals["sales"] * 100
        name = market["label"]
        if name in ("United Kingdom", "Netherlands", "USA"):
            name = f"The {name}"
        item = {
            "title": "Market concentration",
            "text": f"{name} accounted for {share:.1f}% of gross sales across {len(markets)} markets.",
        }
    elif plan.dimension != "weekday":
        day = max(weekdays, key=lambda r: r["orders"])
        item = {
            "title": "Order pattern",
            "text": f"{day['label']} was the busiest day of the week with {day['orders']:,} order{'s' if day['orders'] != 1 else ''} in total.",
        }
    else:
        item = {
            "title": "Basket size",
            "text": f"Orders in {plan.country} averaged {totals['units'] / totals['orders']:,.1f} units over the selected period.",
        }
    return notes + [item]


def analyze(question: str, months: int):
    plan = plan_question(question, COUNTRIES)
    with DATABASE.cursor() as cursor:

        def group(dimension):
            return fetch(cursor, compile_sql(plan, months, dimension))

        totals = group("total")[0]
        if not totals["orders"]:
            raise Unsupported(
                "No orders found for this period. Try a longer date range."
            )
        by_dimension = {key: group(key) for key in ("month", "country", "weekday")}
        rows = by_dimension[plan.dimension]
        sql, params = compile_sql(plan, months, plan.dimension)
        return {
            "plan": plan,
            "months": months,
            "totals": totals,
            "monthly": by_dimension["month"],
            "rows": rows,
            "sql": sql,
            "parameters": params,
            "insights": findings(
                plan,
                rows,
                totals,
                by_dimension["month"],
                by_dimension["country"],
                by_dimension["weekday"],
            ),
        }
