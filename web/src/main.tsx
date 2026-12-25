import { useState, useEffect, useRef, ReactNode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  CalendarDays,
  Wallet,
  Target,
  ChartNoAxesCombined,
  ChevronDown,
  ChartSpline,
  CodeXml,
  Database as DatabaseIcon,
  Download,
  FileDown,
  FlaskConical,
  Globe2,
  Layers,
  LayoutDashboard,
  Lightbulb,
  Package,
  IndianRupee,
  ReceiptText,
  Search,
  ShoppingBag,
  Sparkles,
  Table2,
  UploadCloud,
  X,
} from "lucide-react";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "./style.css";
import {
  Analysis,
  Plan,
  Metric,
  metrics,
  dimensions,
  keys,
  initial,
  format,
  colors,
  exportCSV,
} from "./data";
import { Chart, Sparkline } from "./Chart";
import { Scene } from "./Scene";
import { loadDB, query } from "./engine";
import {
  clean,
  Dataset,
  parseFile,
  suggest,
  monthName,
  stamp,
} from "./importer";
import { story } from "./insights";
import { ask, languageModel, languageOptions } from "./question";
import { Lab, Evidence } from "./Lab";
import { Upload } from "./Upload";
import { Targets } from "./Targets";
import { Records } from "./Records";
import type { Database } from "sql.js";
const Report = lazy(() =>
  import("./Report").then((m) => ({ default: m.Report })),
);

const suggestions = [
  "Top 5 states by sales",
  "Profit by state",
  "Orders by weekday",
  "Monthly average order value",
  "Why did sales change?",
  "Forecast sales",
];
const nav = {
  Overview: LayoutDashboard,
  "Forecast lab": FlaskConical,
  Targets: Target,
  "Data explorer": DatabaseIcon,
};
type Page = keyof typeof nav;
const panels = {
  upload: "Import data",
  report: "Export report",
  details: "Sales breakdown",
  guide: "Data guide",
  markets: "All states & UTs",
  dataset: "Data source",
};
type Panel = keyof typeof panels;

function Dialog({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      className={title === panels.report ? "wide" : ""}
      onClose={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="drawer">
        <div className="row dialog-title">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

function Guide({
  device,
  useDevice,
  native,
}: {
  device: boolean;
  useDevice: (v: boolean) => void;
  native: boolean;
}) {
  return (
    <>
      <h3>Ask Luma</h3>
      <p className="muted">
        Choose a date range, then ask for gross sales, profit (sample only),
        units, order count or average order value by month, weekday or state.
        Try “Monthly sales in Karnataka”. A new question starts a new selection.
      </p>
      <h3>How it works</h3>
      <p className="muted">
        A TF-IDF model matches your question to a metric. Rules identify state
        and grouping. SQLite computes the figures in this tab. Inspect the SQL
        view to see the exact query and its inputs. Short questions work best.
        The breakdown and forecast each use the full selected period.
      </p>
      {device && (
        <label className="check">
          <input
            type="checkbox"
            checked={native}
            onChange={(e) => useDevice(e.target.checked)}
          />
          Use the browser’s on-device language model to interpret questions
        </label>
      )}
      <h3>Reading the figures</h3>
      <p className="muted">
        Each row represents an order. Average order value divides total gross
        sales by order count. Missing months have zero sales and no average. The
        metric cards cover the full selection, including markets outside a top
        list.
      </p>
      <h3>Data source</h3>
      <p className="muted">
        <a
          href="https://www.kaggle.com/datasets/benroshan/ecommerce-data"
          target="_blank"
          rel="noreferrer"
        >
          Ben Roshan · E-Commerce Data
        </a>{" "}
        (CC0). This Indian educational sample covers 500 orders, 19 state and
        union territory labels, and three categories in FY 2018–19. Treat
        amounts as INR. It does not represent all Indian sales.
      </p>
      <h3>Privacy</h3>
      <p className="muted">
        Imported orders and questions about them stay in the browser. Reloading
        clears the sheet. Downloaded reports contain the metrics shown here.
        Treat them as you would the original data.
      </p>
    </>
  );
}
const tabs = { Chart: ChartSpline, Table: Table2, SQL: CodeXml };
function Results({
  data,
  apply,
}: {
  data: Analysis;
  apply: (p: Plan) => void;
}) {
  const [tab, setTab] = useState<keyof typeof tabs>("Chart");
  const { metric, dimension, limit } = data.plan;
  return (
    <article className="panel chart">
      <div className="row result-head">
        <h2>
          {metrics[metric]} by {dimension}
          {limit ? " · Top " + limit : ""}
        </h2>
        <div className="tabs">
          {(Object.keys(tabs) as (keyof typeof tabs)[]).map((t) => {
            const Icon = tabs[t];
            return (
              <button
                aria-pressed={t === tab}
                key={t}
                onClick={() => setTab(t)}
              >
                <Icon />
                {t}
              </button>
            );
          })}
        </div>
      </div>
      <div className="row chartmeta">
        <span>
          <i style={{ background: colors[metric] }} />
          {metrics[metric]}
          {["sales", "profit", "aov"].includes(metric) ? " (INR)" : ""}
        </span>
        <label className="pick">
          {dimensions[dimension]}
          <ChevronDown />
          <select
            aria-label="Group by"
            value={dimension}
            onChange={(e) =>
              apply({
                ...data.plan,
                dimension: e.target.value as Plan["dimension"],
                limit: null,
                state: e.target.value === "state" ? null : data.plan.state,
              })
            }
          >
            {Object.entries(dimensions).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      {tab === "Chart" ? (
        <Chart data={data} />
      ) : tab === "Table" ? (
        <div className="plot">
          <table>
            <thead>
              <tr>
                <th>{dimensions[dimension]}</th>
                {keys
                  .filter((k) => k !== "profit" || data.totals.profit !== null)
                  .map((k) => (
                    <th key={k}>{metrics[k]}</th>
                  ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.label}>
                  <td>{r.label}</td>
                  {keys
                    .filter(
                      (k) => k !== "profit" || data.totals.profit !== null,
                    )
                    .map((k) => (
                      <td key={k} className={k === metric ? "focus" : ""}>
                        {format(k, r[k])}
                      </td>
                    ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <pre className="plot">
          {data.sql +
            ";\n\n-- Bound values\n" +
            data.parameters
              .map((v, i) => "-- $" + (i + 1) + " = " + v)
              .join("\n")}
        </pre>
      )}
    </article>
  );
}
const codes: Record<string, string> = {
  "Madhya Pradesh": "MP",
  Maharashtra: "MH",
  Delhi: "DL",
  "Uttar Pradesh": "UP",
  Rajasthan: "RJ",
  Gujarat: "GJ",
  Punjab: "PB",
  "West Bengal": "WB",
  Karnataka: "KA",
  Bihar: "BR",
  Kerala: "KL",
  Nagaland: "NL",
  "Andhra Pradesh": "AP",
  "Jammu and Kashmir": "JK",
  Haryana: "HR",
  "Himachal Pradesh": "HP",
  Goa: "GA",
  Sikkim: "SK",
  "Tamil Nadu": "TN",
};
function Places({
  data,
  all,
  open,
  choose,
}: {
  data: Analysis;
  all?: boolean;
  open: () => void;
  choose: (v: string) => void;
}) {
  const [term, search] = useState("");
  const top = data.markets
    .filter((m) => m.label.toLowerCase().includes(term.toLowerCase()))
    .slice(0, all ? 500 : 5);
  return (
    <>
      {all ? (
        <label className="search">
          <Search />
          <input
            aria-label="Search states"
            value={term}
            placeholder="Search states"
            onChange={(e) => search(e.target.value)}
          />
        </label>
      ) : (
        <div className="row">
          <h2>Top states & UTs</h2>
          <button className="link" onClick={open}>
            View all
          </button>
        </div>
      )}
      <div className="row market-label">
        <span>State / UT</span>
        <span>Share of sales</span>
      </div>
      {top.map((r) => {
        const share = (r.sales! / data.totals.sales!) * 100;
        const code = codes[r.label];
        return (
          <button
            className="market"
            aria-label={"Select " + r.label}
            key={r.label}
            onClick={() => choose(r.label)}
          >
            {code ? (
              <span aria-hidden="true" className="flag">
                {code}
              </span>
            ) : (
              <Globe2 />
            )}
            <span className="market-details">
              <span className="row">
                <strong>{r.label}</strong>
                <span>{share < 0.1 ? "<0.1" : share.toFixed(1)}%</span>
              </span>
              <span className="track">
                <span style={{ width: share + "%" }} />
              </span>
            </span>
          </button>
        );
      })}
      {!top.length && <p>No matching markets</p>}
    </>
  );
}
function Home({
  data,
  markets,
  open,
  apply,
}: {
  data: Analysis;
  markets: Analysis;
  open: (v: Panel) => void;
  apply: (p: Plan) => void;
}) {
  const icons = {
    profit: Wallet,
    sales: IndianRupee,
    orders: ShoppingBag,
    units: Package,
    aov: ReceiptText,
  };
  return (
    <>
      <section className={data.totals.profit !== null ? "cards five" : "cards"}>
        {keys
          .filter((k) => k !== "profit" || data.totals.profit !== null)
          .map((k) => {
            const Icon = icons[k];
            return (
              <button
                className="card panel"
                key={k}
                aria-pressed={data.plan.metric === k}
                onClick={() => apply({ ...data.plan, metric: k })}
              >
                <div className="card-label">
                  <span
                    style={{ color: colors[k], background: colors[k] + "12" }}
                  >
                    <Icon />
                  </span>
                  {metrics[k]}
                </div>
                <strong>{format(k, data.totals[k], false, true)}</strong>
                <Sparkline metric={k} rows={data.monthly} />
              </button>
            );
          })}
      </section>
      <section className="columns">
        <Results
          key={JSON.stringify(data.plan) + data.months}
          data={data}
          apply={apply}
        />
        <article className="panel markets">
          <Places
            data={markets}
            open={() => open("markets")}
            choose={(state) => apply({ ...initial, state })}
          />
        </article>
      </section>
    </>
  );
}

function App() {
  const [page, go] = useState<Page>("Overview");
  const [scenario, setScenario] = useState<[number, number]>([0, 0]);
  const [panel, open] = useState<Panel>();
  const [source, update] = useState<Dataset>();
  const [data, show] = useState<Analysis>();
  const [markets, rank] = useState<Analysis>();
  const [input, type] = useState("");
  const [result, reply] = useState("");
  const [error, warn] = useState("");
  const [suggesting, hints] = useState(false);
  const [busy, wait] = useState(false);
  const [device, available] = useState(false),
    [native, useDevice] = useState(false);
  const db = useRef<Database | null>(null);
  const pending = useRef(0);
  async function load(provided?: Dataset) {
    const id = ++pending.current;
    wait(true);
    warn("");
    reply("");
    try {
      const src =
        provided ||
        (await parseFile().then((s) => clean(s, suggest(s.headers), true)));
      if (!src) throw Error("Source file is missing.");
      const engine = await loadDB(src);
      if (id !== pending.current) {
        engine.close();
        return;
      }
      const start = query(engine, src, initial, src.span);
      db.current?.close();
      db.current = engine;
      update(src);
      setScenario([0, 0]);
      show(start);
      rank(start);
      open(undefined);
      go("Overview");
      type("");
    } catch (e) {
      warn((e as Error).message);
      open(undefined);
    } finally {
      if (id === pending.current) wait(false);
    }
  }
  useEffect(() => {
    load();
    languageModel
      ?.availability(languageOptions)
      .then((v) => available(v === "available"))
      .catch(() => available(false));
  }, []);
  function apply(plan: Plan, months = data?.months, answer = "") {
    ++pending.current;
    wait(false);
    warn("");
    reply("");
    hints(false);
    if (!db.current || !source || !months) return false;
    try {
      const next = query(db.current, source, plan, months);
      rank(query(db.current, source, initial, months));
      show(next);
      setScenario([0, 0]);
      reply(answer);
      open(undefined);
      return true;
    } catch (e) {
      open(undefined);
      warn((e as Error).message);
      return false;
    }
  }
  async function run(q: string) {
    if (!source || !data || !q.trim()) return;
    const id = ++pending.current;
    wait(true);
    warn("");
    hints(false);
    try {
      const choice = await ask(q, source, data.months, native);
      if (pending.current !== id) return;
      if (apply(choice.plan, data.months, q + " · " + choice.engine)) {
        type("");
        if (choice.action === "forecast") go("Forecast lab");
        if (choice.action === "investigate") open("details");
      }
    } catch (e) {
      if (id === pending.current) warn((e as Error).message);
    } finally {
      if (id === pending.current) wait(false);
    }
  }
  const text = data ? story(data) : null;
  const state = data?.plan.state;
  return (
    <>
      <header>
        <div className="wrap row bar">
          <button
            className="brand"
            onClick={() => {
              go("Overview");
              apply(initial, source?.span);
            }}
          >
            <img width="34" height="34" src="/logo.svg" alt="" />
            Luma
          </button>
          <nav>
            {(Object.keys(nav) as Page[])
              .filter((p) => p !== "Targets" || source?.sample)
              .map((p) => {
                const Icon = nav[p];
                return (
                  <button
                    key={p}
                    aria-pressed={page === p}
                    onClick={() => {
                      if (p === "Targets") apply(initial);
                      go(p);
                      hints(false);
                      warn("");
                    }}
                  >
                    <Icon />
                    {p}
                  </button>
                );
              })}
          </nav>
          <div className="actions">
            <button className="outline" onClick={() => open("upload")}>
              <UploadCloud />
              Import data
            </button>
            <button
              className="solid"
              disabled={!data}
              onClick={() => open("report")}
            >
              <FileDown />
              Export report
            </button>
          </div>
        </div>
      </header>
      <main className="wrap" aria-busy={busy}>
        {data && source && text && markets ? (
          <>
            {page === "Overview" && (
              <section className="hero">
                <div className="landscape">
                  <Scene />
                </div>
                <div className="hero-body">
                  <div className="eyebrow">
                    <Sparkles />
                    Analyst brief <span /> {state || data.monthly.at(-1)?.label}
                  </div>
                  <h1>{text.title}</h1>
                  <p>{text.detail}</p>
                  <button
                    className="investigate"
                    onClick={() => open("details")}
                  >
                    <ChartNoAxesCombined />
                    View breakdown
                  </button>
                </div>
                <div
                  className="question"
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node))
                      hints(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") hints(false);
                  }}
                >
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      run(input);
                    }}
                  >
                    <Sparkles />
                    <input
                      aria-label="Ask the analyst"
                      placeholder={
                        window.innerWidth < 560
                          ? "Ask about sales…"
                          : "Ask about sales, orders or states…"
                      }
                      value={input}
                      maxLength={200}
                      onFocus={() => hints(true)}
                      onChange={(e) => {
                        type(e.target.value);
                        hints(true);
                      }}
                    />
                    <button
                      type="button"
                      className="hint-button"
                      aria-label="Suggested questions"
                      onClick={() => hints(!suggesting)}
                    >
                      <Lightbulb />
                    </button>
                    <button
                      className="ask"
                      type={input.trim() ? "submit" : "button"}
                      disabled={busy}
                      onClick={() => {
                        if (!input.trim()) hints(!suggesting);
                      }}
                    >
                      {busy ? "Analyzing…" : "Ask Luma"}
                    </button>
                  </form>
                  {suggesting && (
                    <div className="suggestions">
                      <div className="row">
                        <strong>Try a question</strong>
                        <button
                          aria-label="Close suggestions"
                          onClick={() => hints(false)}
                        >
                          <X />
                        </button>
                      </div>
                      {suggestions
                        .filter((q) => !q.startsWith("Profit") || source.sample)
                        .map((s) => (
                          <button key={s} onClick={() => run(s)}>
                            <Search />
                            {s}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              </section>
            )}
            <div className="row toolbar">
              <div className="tools">
                <button className="dataset" onClick={() => open("dataset")}>
                  <Layers />
                  <span>{source.name}</span>
                  <ChevronDown />
                </button>
                <span className="divider" />
                <span className="metadata">
                  {source.sample ? "FY 2018–19 · " : ""}
                  {(page === "Data explorer"
                    ? source.entries.length
                    : data.totals.orders
                  )?.toLocaleString()}{" "}
                  orders
                </span>
                {state && page !== "Data explorer" && (
                  <button
                    className="clear"
                    onClick={() => apply({ ...data.plan, state: null })}
                  >
                    {state}
                    <X />
                  </button>
                )}
              </div>
              {page !== "Data explorer" && (
                <label className="pick date">
                  <CalendarDays />
                  {data.range}
                  <ChevronDown />
                  <select
                    aria-label="Date range"
                    value={data.months}
                    onChange={(e) => apply(data.plan, +e.target.value)}
                  >
                    {[...new Set([source.span, 12, 6, 3, 1])]
                      .filter((n) => n <= source.span)
                      .map((n) => (
                        <option key={n} value={n}>
                          {n === 1
                            ? monthName(stamp(source.last))
                            : monthName(stamp(source.last) - n + 1) +
                              " – " +
                              monthName(stamp(source.last))}
                        </option>
                      ))}
                  </select>
                </label>
              )}
            </div>
            {result && page === "Overview" && (
              <div className="answer row">
                <span>
                  <strong>
                    {metrics[data.plan.metric]}
                    {state ? " in " + state : ""} ·{" "}
                    {format(data.plan.metric, data.totals[data.plan.metric])}
                  </strong>{" "}
                    {result}
                </span>
                <button onClick={() => apply(initial, source.span)}>
                  Reset
                </button>
              </div>
            )}
            {error && (
              <div className="error" role="alert">
                {error} Previous results retained.{" "}
                <button onClick={() => open("guide")}>Data guide</button>
              </div>
            )}
            {page === "Overview" ? (
              <Home data={data} markets={markets} open={open} apply={apply} />
            ) : page === "Targets" ? (
              <Targets months={data.months} />
            ) : page === "Forecast lab" ? (
              <Lab
                key={data.range + state}
                data={data}
                source={source}
                scenario={scenario}
                onScenario={setScenario}
                reset={() => apply(initial, source.span)}
              />
            ) : (
              <Records source={source} />
            )}
            <footer className="row">
              <span>
                {source.sample
                  ? "India · FY 2018–19 · Kaggle CC0"
                  : "Local file · clears on reload"}{" "}
                · INR
              </span>
              <div className="tools">
                <button onClick={() => open("guide")}>
                  <BookOpen />
                  Data guide
                </button>
                <button onClick={() => exportCSV(data)}>
                  <Download />
                  Export CSV
                </button>
              </div>
            </footer>
          </>
        ) : (
          <div className="loading">
            {error ? (
              <>
                <p role="alert">{error}</p>
                <button className="outline" onClick={() => load()}>
                  Retry
                </button>
              </>
            ) : (
              <>
                <img src="/logo.svg" width={42} alt="" />
                Preparing your analysis…
              </>
            )}
          </div>
        )}
      </main>
      {panel && (
        <Dialog key={panel} title={panels[panel]} close={() => open(undefined)}>
          {panel === "upload" && <Upload load={load} />}
          {panel === "guide" && (
            <Guide device={device} native={native} useDevice={useDevice} />
          )}
          {data && panel === "details" && <Evidence data={data} />}
          {panel === "report" && data && source && (
            <Suspense fallback={<p>Composing report…</p>}>
              <Report
                data={data}
                source={source}
                scenario={page === "Forecast lab" ? scenario : undefined}
              />
            </Suspense>
          )}
          {markets && panel === "markets" && (
            <Places
              all
              data={markets}
              open={() => {}}
              choose={(c) => {
                if (apply({ ...initial, state: c })) go("Overview");
              }}
            />
          )}
          {panel === "dataset" && source && (
            <>
              <h3>{source.name}</h3>
              <p className="muted">
                {source.entries.length.toLocaleString()} orders ·{" "}
                {source.states.length} markets · {source.span} months
              </p>
              <div className="dataset-actions">
                <button
                  className="outline"
                  onClick={() => {
                    go("Data explorer");
                    open(undefined);
                  }}
                >
                  <DatabaseIcon />
                  Explore orders
                </button>
                <button className="outline" onClick={() => open("guide")}>
                  <BookOpen />
                  Data guide
                </button>
                {!source.sample && (
                  <button className="outline" onClick={() => load()}>
                    Restore sample data
                  </button>
                )}
                <button className="solid" onClick={() => open("upload")}>
                  <UploadCloud />
                  Import data
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
