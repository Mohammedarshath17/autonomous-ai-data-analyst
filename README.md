# Luma · Autonomous AI Data Analyst

[![Verify retail analyst](https://github.com/Mohammedarshath17/autonomous-ai-data-analyst/actions/workflows/ci.yml/badge.svg)](https://github.com/Mohammedarshath17/autonomous-ai-data-analyst/actions/workflows/ci.yml)

Ask a question about a UK retailer's sales and inspect the query behind the answer. Luma combines a local scikit-learn text model with DuckDB, FastAPI and a React dashboard. The first release runs on a laptop without an API key.

![Luma displaying gross sales by month, four metrics and three findings](docs/dashboard.png)

## Try it

```sh
git clone https://github.com/Mohammedarshath17/autonomous-ai-data-analyst.git
cd autonomous-ai-data-analyst
docker build -t luma .
docker run --rm -p 127.0.0.1:3000:3000 luma
```

Open [the dashboard](http://localhost:3000) or [the API explorer](http://localhost:3000/docs). A processed, attributed dataset is included. The app makes no external model calls.

| Ask | Check the result |
|---|---|
| Which month had the highest gross sales? | November 2011 leads at £1,509,496.33. |
| Top 5 countries by sales | The United Kingdom leads with £8,432,599.99. |
| Orders by weekday | Thursday has 4,005 orders. Saturday has none. |
| Monthly average order value in Germany | Select **SQL** to see the bound country filter. |

These checks use the default 12-month window. Use the date menu to select the last 3, 6 or 12 complete months of the dataset. Select any metric card to change what the chart measures. The **Table** view and **Export CSV** include all four metrics for the displayed groups. A top-country limit affects the chart, table and export. The cards still summarize the full selection.

## What the data shows

Gross sales rose **30.7%** from October to November 2011. Order count rose **35.7%** while average order value fell from **£566.17** to **£545.14**. The month had more orders at a lower average value. The dataset alone cannot establish what caused the change.

The source has 541,909 line items. The [preparation script](scripts/prepare.py) validates the workbook, removes the partial final month and excluded lines, then aggregates to 19,141 invoices without retaining personal identifiers. The result covers 38 market labels and **£10,027,891.86** in gross positive charges. Gross sales exclude returns and include postage. See [data definitions and reconciliation](data/README.md).

## How it works

```mermaid
flowchart LR
    Source[UCI workbook] --> ETL[Validate and aggregate]
    ETL --> Snapshot[Invoice CSV]
    Snapshot --> DB[(DuckDB)]
    UI[React dashboard] --> API[FastAPI]
    API --> Model[TF-IDF phrase matching]
    Model --> Plan[Validate metric and grouping]
    Plan --> SQL[Parameterized SQL]
    SQL --> DB
    DB --> Checks[Peak, trend and market calculations]
    Checks --> UI
```

1. The planner uses character n-gram TF-IDF similarity to match a short question to a curated metric vocabulary. Rules identify the grouping, an optional country and a top-country count.
2. The query builder selects predefined SQL expressions and binds dates, market names and limits. It never executes a submitted SQL string. DuckDB external access is disabled after importing the snapshot.
3. The API runs additional aggregations for context, including the latest two months and sales concentration. The dashboard returns the chart, a reproducible query with its parameters and the computed findings.

The planner supports **gross sales, order count, units sold and average order value**, grouped by **month, country or weekday**. It defaults to month. Unsupported phrases can return HTTP 422. It can still misinterpret ambiguous requests, so review the selected measure and SQL. The current version has no general-purpose LLM, file uploads, forecasting, sign-in or persistent user history. Keep it on a trusted network.

## Local development

Use Python 3.12, [uv](https://docs.astral.sh/uv/), Node.js 24 and npm.

```sh
uv sync --frozen
npm ci --prefix web
npm run build --prefix web
uv run uvicorn analyst.main:app --host 127.0.0.1 --port 3000
```

The server serves the built frontend. Rebuild it after editing the TypeScript or CSS.

```sh
curl -s http://localhost:3000/api/analyze \
  -H 'Content-Type: application/json' \
  -d '{"question":"Top 5 countries by sales","months":12}'
```

## Verification

```sh
uv run ruff check
uv run ruff format --check
uv run pytest -q
# With the app running, install Chromium once and exercise the UI
uv run --with playwright playwright install chromium
uv run --with playwright python scripts/browser_smoke.py
```

The tests cover known questions, unsupported requests, data integrity, concurrent queries, edge cases and reconciliation across date ranges. The browser check exercises chart navigation, downloads, SQL parameters, errors, a mobile viewport and the data guide. The curated tests are regression checks. An independent natural-language benchmark is still needed.

## Next milestones

- Benchmark query correctness, abstention, p95 latency and cost on unseen questions before introducing a structured LLM planner.
- Support authenticated workspaces with isolated uploads, read-only connections and audited reports.
- Add rate limits, deployment monitoring and rollback checks before a public launch.

## Attribution

Chen, D. (2015). [Online Retail](https://doi.org/10.24432/C5BW33) [Dataset]. UCI Machine Learning Repository. Derived invoice table distributed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [the transformation notes](data/README.md).
