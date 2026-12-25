import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Boxes,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronDown,
  CodeXml,
  Database,
  Download,
  Globe2,
  Lightbulb,
  Package,
  PoundSterling,
  ReceiptText,
  ShoppingBag,
  Sparkles,
  Table2,
  TrendingUp,
  X,
} from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
import {
  Analysis,
  metrics,
  keys,
  dimensions,
  ranges,
  format,
  exportCSV,
  Metric,
  colors,
} from "./data";
import { Chart, Sparkline } from "./Chart";

const examples = [
  "Top 5 countries by sales",
  "Orders by weekday",
  "Monthly average order value",
  "Monthly gross sales",
];
const tabs = { Chart: ChartNoAxesCombined, Table: Table2, SQL: CodeXml };
const metricIcons = {
  sales: PoundSterling,
  orders: ShoppingBag,
  units: Package,
  aov: ReceiptText,
};
const phrases = {
  sales: "gross sales",
  orders: "orders",
  units: "units sold",
  aov: "average order value",
};
const initial = "Monthly gross sales";

function Brand() {
  return (
    <div className="brand">
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <rect
            key={i}
            x="14.2"
            y="0.7"
            width="3.6"
            height="11"
            rx="1.8"
            fill="#5751ed"
            transform={"rotate(" + i * 30 + " 16 16)"}
          />
        ))}
      </svg>
      Luma
    </div>
  );
}

function DataGuide({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} onClose={close} aria-labelledby="guide-title">
      <div className="row">
        <h2 id="guide-title">Data guide</h2>
        <button aria-label="Close" onClick={() => dialog.current?.close()}>
          <X size={20} />
        </button>
      </div>
      <p>
        Ask about gross sales, orders, units sold or average order value. Choose
        a date range, then group by month, country or weekday. You can also name
        one market, as in “Monthly sales in France”.
      </p>
      <h3>How the analyst works</h3>
      <p>
        A local text model matches your question to a known metric. DuckDB
        calculates the results from invoice data. Inspect the SQL tab for the
        query and parameters. The analyst supports descriptive questions only.
      </p>
      <h3>What the figures mean</h3>
      <p>
        One row represents one invoice. Gross sales include positive charges in
        GBP, including postage. Credits, cancellations and non-positive lines
        are excluded. Average order value divides gross sales by the number of
        orders.
      </p>
      <p>
        Totals and monthly mini charts cover the full selected period and market
        filter. A top-country limit applies only to the main chart, table and
        CSV. Weekday values combine all occurrences of each day.
      </p>
      <h3>Source</h3>
      <p>
        Chen, D. (2015).{" "}
        <a
          href="https://doi.org/10.24432/C5BW33"
          target="_blank"
          rel="noreferrer"
        >
          Online Retail
        </a>
        , UCI Machine Learning Repository,{" "}
        <a
          href="https://creativecommons.org/licenses/by/4.0/"
          target="_blank"
          rel="noreferrer"
        >
          CC BY 4.0
        </a>
        . Aggregated to 19,141 invoices for the 12 complete months from December
        2010 through November 2011.
      </p>
    </dialog>
  );
}

function DataTable({ data }: { data: Analysis }) {
  return (
    <div className="plot">
      <table>
        <thead>
          <tr>
            <th>{dimensions[data.plan.dimension]}</th>
            {keys.map((k) => (
              <th key={k}>{metrics[k]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row) => (
            <tr key={row.label}>
              <td>{row.label}</td>
              {keys.map((k) => (
                <td key={k} className={k === data.plan.metric ? "focus" : ""}>
                  {format(k, row[k])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Results({ data }: { data: Analysis }) {
  const [tab, setTab] = useState<keyof typeof tabs>("Chart");
  const { metric, dimension, limit } = data.plan;
  return (
    <section className="results">
      <article className="panel chart">
        <div className="row results-head">
          <h2>
            {metrics[metric]} by {dimension}
            {limit ? " · Top " + limit : ""}
          </h2>
          <div className="tabs" role="group" aria-label="Result view">
            {(Object.keys(tabs) as (keyof typeof tabs)[]).map((name) => {
              const Icon = tabs[name];
              return (
                <button
                  key={name}
                  aria-pressed={name === tab}
                  onClick={() => setTab(name)}
                >
                  <Icon size={15} />
                  {name}
                </button>
              );
            })}
          </div>
        </div>
        {tab === "Chart" ? (
          <Chart data={data} />
        ) : tab === "Table" ? (
          <DataTable data={data} />
        ) : (
          <pre className="plot">
            {data.sql +
              ";\n\n-- Parameters\n" +
              data.parameters
                .map((v, i) => "-- $" + (i + 1) + " = " + v)
                .join("\n")}
          </pre>
        )}
      </article>
      <aside className="panel insights">
        <h2>
          <Sparkles size={20} />
          Analyst insights
        </h2>
        {data.insights.map(({ title, text }, i) => {
          const Icon = [
            TrendingUp,
            ChartNoAxesCombined,
            dimension === "country" ? Lightbulb : Globe2,
          ][i];
          return (
            <div className="note" key={title}>
              <span>
                <Icon size={17} />
              </span>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </div>
          );
        })}
      </aside>
    </section>
  );
}

function App() {
  const [data, setData] = useState<Analysis>();
  const [input, setInput] = useState("");
  const [question, setQuestion] = useState(initial);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [guide, setGuide] = useState(false);
  const pending = useRef<AbortController | null>(null);
  async function ask(text: string, months = data?.months ?? 12) {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text, months }),
        signal: request.signal,
      });
      const answer = await response.json();
      if (!response.ok) {
        setError(
          typeof answer.detail === "string"
            ? answer.detail
            : "Check your question and try again.",
        );
        return;
      }
      setData(answer);
      setQuestion(text);
      setInput("");
    } catch {
      if (!request.signal.aborted)
        setError("Unable to reach the analyst. Please retry.");
    } finally {
      if (!request.signal.aborted) setLoading(false);
    }
  }
  useEffect(() => {
    ask(initial);
    return () => pending.current?.abort();
  }, []);
  function chooseMetric(k: Metric) {
    if (!data) return;
    const { dimension, limit, country } = data.plan;
    const next =
      (limit
        ? "Top " + limit + " countries by " + phrases[k]
        : phrases[k] + " by " + dimension) + (country ? " in " + country : "");
    ask(next);
  }
  return (
    <>
      <header>
        <div className="wrap row">
          <div className="identity">
            <Brand />
            <span className="divider" />
            <span className="dataset">
              <Database size={16} />
              Online Retail
            </span>
          </div>
          <div className="actions">
            <button
              onClick={() => setGuide(true)}
              className="guide"
              aria-label="Data guide"
            >
              <BookOpen size={17} />
              <span>Data guide</span>
            </button>
            <button
              className="export"
              disabled={!data || loading}
              onClick={() => data && exportCSV(data)}
            >
              <Download size={16} />
              Export CSV
            </button>
          </div>
        </div>
      </header>
      <main className="wrap" aria-busy={loading}>
        <div className="row title">
          <h1>Sales overview</h1>
          <div className="filters">
            {data?.plan.country && (
              <button className="clear" onClick={() => ask(initial)}>
                {data.plan.country}
                <X size={14} />
              </button>
            )}
            <label className="date">
              <CalendarDays size={16} />
              {ranges[data?.months ?? 12]}
              <ChevronDown size={15} />
              <select
                aria-label="Date range"
                value={data?.months ?? 12}
                onChange={(e) => ask(question, Number(e.target.value))}
              >
                {[12, 6, 3].map((k) => (
                  <option key={k} value={k}>
                    {ranges[k]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (input.trim()) ask(input.trim());
          }}
        >
          <Sparkles size={22} />
          <input
            aria-label="Ask the analyst"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question about your sales data…"
            maxLength={200}
            required
          />
          <button
            type="submit"
            className="ask"
            disabled={loading}
            aria-label="Ask analyst"
          >
            <span>{loading ? "Analyzing…" : "Ask analyst"}</span>
            <ArrowUp size={17} />
          </button>
        </form>
        <div className="examples">
          {examples.map((q) => (
            <button key={q} onClick={() => ask(q)}>
              {q}
              <ArrowUpRight size={14} />
            </button>
          ))}
        </div>
        {error && (
          <div className="error" role="alert">
            {error} {data ? "Showing the previous result." : ""}{" "}
            <button onClick={() => setGuide(true)}>Data guide</button>
          </div>
        )}
        {data && (
          <>
            <section className="cards" aria-label="Period totals">
              {keys.map((k) => {
                const Icon = metricIcons[k];
                return (
                  <button
                    key={k}
                    className="panel card"
                    onClick={() => chooseMetric(k)}
                    aria-pressed={data.plan.metric === k}
                  >
                    <span className="card-label">
                      <Icon size={16} color={colors[k]} />
                      {metrics[k]}
                    </span>
                    <span className="number">
                      {format(k, data.totals[k], false, true)}
                    </span>
                    <Sparkline metric={k} rows={data.monthly} />
                  </button>
                );
              })}
            </section>
            <div aria-live="polite">
              <Results key={question + data.months} data={data} />
            </div>
            <footer>
              <span>
                <Boxes size={15} />
                UCI Online Retail
              </span>
              <i /> {data.totals.orders?.toLocaleString("en-GB")} orders <i />{" "}
              GBP
            </footer>
          </>
        )}
      </main>
      {guide && <DataGuide close={() => setGuide(false)} />}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
