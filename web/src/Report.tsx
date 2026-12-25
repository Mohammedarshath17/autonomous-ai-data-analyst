import { renderToStaticMarkup } from "react-dom/server";
import {
  Analysis,
  keys,
  metrics,
  format,
  dimensions,
  exportCSV,
  save,
} from "./data";
import { diagnostics, drivers, forecast, story } from "./insights";
import { targets } from "./Targets";
import { Dataset } from "./importer";
import { Download, FileText, Printer, Table2 } from "lucide-react";

function Brief({
  data,
  source,
  scenario,
}: {
  data: Analysis;
  source: Dataset;
  scenario?: [number, number];
}) {
  const { plan, rows } = data,
    { metric, dimension } = plan;
  const text = story(data),
    effect = drivers(data),
    stats = diagnostics(data.monthly, metric);
  const prediction = forecast(data.monthly);
  const categories = source.sample && !plan.state ? targets(data.months) : null;
  const max = Math.max(...rows.map((r) => r[metric] || 0), 1);
  return (
    <article className="brief">
      <div className="print-brand">Luma / Retail report</div>
      <p>
        {source.name} · {data.range} · {data.plan.state || "All markets"} · INR
      </p>
      <h1>{text.title}</h1>
      <p>{text.detail}</p>
      <div className="summary">
        {keys
          .filter((k) => k !== "profit" || source.sample)
          .map((k) => (
            <div key={k}>
              {metrics[k]}
              <strong>{format(k, data.totals[k])}</strong>
            </div>
          ))}
      </div>
      <h2>
        {metrics[metric]} by {dimension}
      </h2>
      <table>
        <thead>
          <tr>
            <th>{dimensions[dimension]}</th>
            {keys
              .filter((k) => k !== "profit" || source.sample)
              .map((k) => (
                <th key={k}>{metrics[k]}</th>
              ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <td>{r.label}</td>
              {keys
                .filter((k) => k !== "profit" || source.sample)
                .map((k) => (
                  <td
                    key={k}
                    style={
                      metric === k
                        ? {
                            background:
                              "linear-gradient(90deg,#eceaff " +
                              ((r[k] || 0) / max) * 100 +
                              "%, transparent 0%)",
                          }
                        : {}
                    }
                  >
                    {format(k, r[k])}
                  </td>
                ))}
            </tr>
          ))}
        </tbody>
      </table>
      {categories && (
        <>
          <h2>Category targets across India</h2>
          <table>
            <thead>
              <tr>
                <th>Category</th>
                <th>Sales</th>
                <th>Target</th>
                <th>Attainment</th>
                <th>Profit</th>
              </tr>
            </thead>
            <tbody>
              {categories.results.map((r) => (
                <tr key={r.category}>
                  <td>{r.category}</td>
                  <td>{format("sales", r.sales)}</td>
                  <td>{format("sales", r.target)}</td>
                  <td>{r.attainment.toFixed(1)}%</td>
                  <td>{format("profit", r.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            Combined sales finished{" "}
            {format("sales", Math.abs(categories.sales - categories.goal))}{" "}
            {categories.sales >= categories.goal ? "above" : "below"} target.
          </p>
        </>
      )}
      <h2>Evidence</h2>
      {effect && (
        <p>
          From {effect.prev.label} to {effect.last.label}, order volume
          contributed {format("sales", effect.volume)} and basket value
          contributed {format("sales", effect.basket)} to the sales change. The
          interaction is split equally between both factors.
        </p>
      )}
      <p>
        Median monthly {metrics[metric].toLowerCase()} reached{" "}
        {format(metric, stats.center)}.{" "}
        {data.monthly.length >= 6 && stats.mad
          ? stats.anomalies.length
            ? "Unusual months include " +
              stats.anomalies.map((r) => r.label).join(", ") +
              "."
            : "No months passed the outlier threshold."
          : "Too little variation or history for an outlier screen."}
      </p>
      {prediction && (
        <p>
          Next month’s gross sales estimate is{" "}
          {format("sales", prediction.best.value)}. The{" "}
          {prediction.best.name.toLowerCase()} model had the lowest mean
          absolute error, {format("sales", prediction.best.mae)}, across{" "}
          {prediction.best.errors.length} historical one-month forecasts. This
          short backtest cannot measure annual seasonality.
        </p>
      )}
      {prediction && scenario && (
        <p>
          Scenario with {scenario[0]}% change in orders and {scenario[1]}%
          change in basket size yields{" "}
          <b>
            {format(
              "sales",
              prediction.best.value *
                (1 + scenario[0] / 100) *
                (1 + scenario[1] / 100),
            )}
          </b>{" "}
          in sales.
        </p>
      )}
      <p>
        {source.sample
          ? "India FY 2018–19 · Ben Roshan, E-Commerce Data, Kaggle (CC0). Amounts treated as INR. Educational sample."
          : source.entries.length +
            " imported orders. " +
            source.rejected +
            " excluded rows. Each accepted row counts as one order. The first and final months may be incomplete."}{" "}
        {plan.limit
          ? "The ranking is limited. Totals cover all selected markets."
          : ""}
      </p>
    </article>
  );
}
const css =
  "body{font:16px/1.5 system-ui;color:#20223c;max-width:980px;margin:4vw auto;padding:0 20px}h1{font-size:32px;letter-spacing:-1px;margin-bottom:0}h2{font-size:20px;margin-top:28px}p{color:#555976;margin:8px 0}.print-brand{font-weight:750;color:#5649ed}.summary{display:flex;gap:25px;flex-wrap:wrap;margin:24px 0}.summary strong{display:block;font-size:22px}table{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}td,th{text-align:right;padding:8px;border-bottom:1px solid #ddd}td:first-child,th:first-child{text-align:left}tr,h2{break-inside:avoid}article{overflow:auto}@media print{body{margin:0;padding:0;font-size:12px}td,th{font-size:12px;padding:4px}h1{font-size:24px}.summary strong{font-size:17px}article{overflow:visible}}";
export function Report({
  source,
  data,
  scenario,
}: {
  source: Dataset;
  data: Analysis;
  scenario?: [number, number];
}) {
  const markup = () =>
    "<!doctype html>" +
    '<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Luma retail report</title><style>' +
    css +
    "</style><body>" +
    renderToStaticMarkup(
      <Brief source={source} data={data} scenario={scenario} />,
    ) +
    "</body></html>";
  return (
    <>
      <p className="muted">
        Save the current analysis with its figures, forecast and source notes.
      </p>
      <div className="exports">
        <button
          className="solid"
          onClick={() => save(markup(), "text/html", "luma-report.html")}
        >
          <Download />
          Download report
        </button>
        <button
          className="outline"
          onClick={() => {
            const w = window.open("", "_blank");
            if (!w) return window.print();
            w.document.write(markup());
            w.document.close();
            w.focus();
            w.print();
          }}
        >
          <Printer />
          Print / PDF
        </button>
        <button className="outline" onClick={() => exportCSV(data)}>
          <Table2 />
          Export CSV
        </button>
      </div>
      <div className="reportpaper">
        <FileText />
        <Brief source={source} data={data} scenario={scenario} />
      </div>
    </>
  );
}
