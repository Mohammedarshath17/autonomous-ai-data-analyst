# Luma India · Autonomous AI Data Analyst

[**Open the live demo**](https://luma-retail-lab.modernwhale256.chatgpt.site) · [Dataset and provenance](data/README.md) · [Run locally](#run-locally)

[![Verify retail analyst](https://github.com/Mohammedarshath17/autonomous-ai-data-analyst/actions/workflows/ci.yml/badge.svg)](https://github.com/Mohammedarshath17/autonomous-ai-data-analyst/actions/workflows/ci.yml)

**Why did sales rise 53.4% in March when orders grew only 7.4%?** Luma traces the change to order volume and average basket value. Ask a retail question in English, inspect the SQL, check the underlying rows and download a report. The public demo runs in the browser without sign-in or an API key.

[![Luma India showing the March sales breakdown, five metrics and a ranking of states and union territories](docs/dashboard.png)](https://luma-retail-lab.modernwhale256.chatgpt.site)

## A one-minute walkthrough

1. Try **Why did sales change?** Sales grew from ₹38,424 in February to ₹58,937 in March 2019. Of the ₹20,513 increase, ₹17,057.58 came from a larger average basket and ₹3,455.42 from more orders.
2. Ask **Top 5 states by sales**. Madhya Pradesh leads at ₹1,05,140. Ask **Profit by state** and Maharashtra ranks first at ₹6,176. Switch between **Chart**, **Table** and **SQL** to check the result.
3. Open **Targets**. Electronics exceeded plan by ₹36,267. Clothing and Furniture missed their combined target by ₹40,665, leaving a ₹4,398 shortfall overall.
4. Open **Forecast lab**. Raise order volume and basket size by 10% each to see the combined 21% increase over the baseline. **Export report** saves the assumptions and findings as a standalone HTML file, or opens the print dialog for PDF.

All figures come from the included [Indian e-commerce teaching dataset](https://www.kaggle.com/datasets/benroshan/ecommerce-data) by Ben Roshan, released under CC0. It contains 500 orders across 19 state and union territory labels in FY 2018–19. Amounts are interpreted as INR. The sample totals ₹4,31,502 in sales, ₹23,955 in recorded profit and 5,615 units. These figures describe a historical exercise and cannot establish current market conditions or business impact.

<details>
<summary>See the category and forecast screens</summary>

![Category attainment and monthly target comparison](docs/targets.png)
![Sales scenario controls and model backtest results](docs/forecast.png)

</details>

## Bring your own orders

Use **Import data** with a CSV or the first sheet of an XLSX workbook. Review the column mapping, amount unit and excluded-row count before analysing. Here is a minimal CSV.

```csv
date,state,units,sales
01/04/2025,Karnataka,2,1499.50
2025-04-02,Tamil Nadu,1,899
03-04-2025,Kerala,3,"₹1,20,000"
```

- Each row counts as one order. Roll up line items first. Repeated rows count separately.
- Dates can be ISO or day-first. Units must be positive integers. Sales must be positive INR amounts with up to two decimal places, or integer paise when selected. Import trims spaces, normalises state names by case and excludes invalid rows.
- Files are limited to 5 MB, 50,000 data rows, 80 columns, 500 markets and 10 years of history. XLSX contents have a 24 MB expanded-size limit. Profit and category targets are exclusive to the bundled sample.
- The app keeps imported rows and questions about them in the browser tab. Reloading clears the import. Downloaded reports and CSVs contain the selected data. Use the same care sharing them as the original file.

## How the analyst works

```mermaid
flowchart LR
    K[Kaggle CC0 archive] --> P[Python validation and aggregation]
    P --> S[Orders and targets]
    S --> D[DuckDB]
    S --> B[In-memory SQLite via sql.js]
    U[CSV or XLSX] --> C[Browser column mapping and checks] --> B
    Q[English question] --> L[Local TF-IDF and rules]
    Q -. Self-hosted sample .-> A[FastAPI and scikit-learn]
    A --> D
    A --> V[Validated query plan]
    L --> V
    V --> B
    B --> R[React charts, diagnostics and forecasts]
    R --> E[CSV, HTML and print]
```

**Questions.** A scikit-learn character TF-IDF index matches example phrases by cosine similarity. Rules identify a metric, grouping, optional market and ranking limit. The public build loads exported model weights and runs the planner locally. Compatible browsers with a ready on-device language model can optionally enable question rewriting in **Data guide**. The application uses predefined SQL templates with bound filters. No hosted language model or arbitrary SQL execution is required.

**Scope.** Ask for sales, orders, units, average order value or sample profit by month, weekday or state. Use the date picker to change the time window. For example, ask “Monthly sales in Karnataka”. Short questions work best. Unsupported phrasing can be rejected or misclassified, so check the displayed metric and filters. Top lists restrict the table and chart. Cards still cover the full selection. The data explorer shows all source orders before dashboard filters.

**Two builds.** The public site uses React, TypeScript, Recharts and WebAssembly SQLite. The Docker build also exposes an independent Python API on the sample. For eligible sample questions the browser requests its plan, then runs the plan in SQLite so the SQL tab shows exactly what produced the chart. The API returns its own DuckDB SQL, rows, totals and findings. Forecasts, report creation and file imports run in the browser.

## Methods and evaluation

- **Sales bridge.** Multiply the change in order count by the two-month mean basket value. Multiply the change in basket value by the two-month mean order count. These contributions sum to the sales change and split the interaction equally. This accounting identity does not establish causality.
- **Anomalies.** The breakdown shows the monthly mean, median and population standard deviation. With at least six months and nonzero median absolute deviation, it flags absolute modified z-scores above 3.5. Months without orders have zero gross sales and an undefined average basket.
- **Forecasts.** Each model predicts one month at a time from earlier months. The first four observations form the starting history. The lab requires six months with at least four active months and chooses the lowest mean absolute error (MAE). The following results use all eight evaluation months in the sample.

| Model | Rolling MAE | April 2019 estimate |
|---|---:|---:|
| Three-month mean | ₹11,000.13 | ₹52,933.33 |
| Four-month linear trend | ₹12,602.69 | ₹59,359.50 |
| Last observed month | ₹15,194.63 | ₹58,937.00 |

The same eight observations are used for model selection and comparison. There is no independent holdout after selection. One year of data cannot reliably establish annual seasonality. Imported files can have partial first or last months, which can distort estimates.

## Run locally

```sh
git clone https://github.com/Mohammedarshath17/autonomous-ai-data-analyst.git
cd autonomous-ai-data-analyst
docker build -t luma .
docker run --rm -p 127.0.0.1:3000:3000 luma
```

Open [the dashboard](http://localhost:3000) or [the API explorer](http://localhost:3000/docs). The container runs as an unprivileged user. For development with Python 3.12, uv and Node.js 24, run the following from the repository root.

```sh
uv sync --frozen
npm ci --prefix web
npm run build --prefix web
uv run uvicorn analyst.main:app --port 3000
```

### API and access

```sh
curl -s http://localhost:3000/api/analyze \
  -H 'Content-Type: application/json' \
  -d '{"question":"Top 5 states by sales","months":12}'
```

The API accepts 1, 3, 6 or 12 months ending in March 2019 and questions up to 200 characters. Invalid requests return HTTP 422. Successful requests log the metric, dimension and elapsed milliseconds. `GET /api/health` reports service health.

The server defaults to open access. To protect a private instance, set `LUMA_PASSWORD` through a secret manager to a random value of at least 16 characters. Optionally set `LUMA_USER` (default `analyst`). HTTP Basic requires HTTPS. The health endpoint stays public. Use a TLS proxy with request limits before exposing the service. This is single-account access with no persistent user storage.

### Test and rebuild

```sh
uv run ruff check
uv run ruff format --check
uv run pytest -q
uv run --with playwright playwright install chromium
# With the local app running on port 3000
uv run --with playwright python scripts/browser_smoke.py
# Test the standalone build using only the files in web/dist-site
npm run build:site --prefix web
uv run --with playwright python scripts/browser_smoke.py --static-dir web/dist-site
```

GitHub Actions runs the Python tests, builds Docker, checks health and exercises both browser builds. Tests cover plan selection and rejection, totals and target reconciliation, sparse data, concurrent queries, authentication, mobile layout, imports, scenarios and exports.

To refresh the sample, follow [the source and checksum guide](data/README.md). After changing metric examples, run `uv run python -m scripts.export_model` and rebuild the frontend. The tests compare the browser model to the fitted Python index.
