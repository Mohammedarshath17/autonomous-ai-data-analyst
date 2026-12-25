import {
  ChartNoAxesCombined,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import {
  LineChart,
  Line,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { Analysis, format, metrics, percent } from "./data";
import { Dataset, monthName, stamp } from "./importer";
import { diagnostics, drivers, forecast } from "./insights";

export function Evidence({ data }: { data: Analysis }) {
  const d = drivers(data);
  const { metric } = data.plan;
  const stats = diagnostics(data.monthly, metric);
  const peak = data.monthly
    .filter((r) => r[metric] !== null)
    .reduce((a, b) => (a[metric]! >= b[metric]! ? a : b));
  return (
    <>
      <p className="muted">
        {data.plan.state || "All markets"} · {data.range}
      </p>
      {d ? (
        <>
          <div className="lead-stat">
            <span>
              Sales change · {d.prev.label} – {d.last.label}
            </span>
            <strong>
              {d.change > 0 ? "+" : ""}
              {format("sales", d.change)}
            </strong>
          </div>
          {(
            [
              ["Order volume", d.volume],
              ["Average order value", d.basket],
            ] as const
          ).map(([key, v]) => (
            <div className="bridge" key={key}>
              <div className="row">
                <strong>{key}</strong>
                <b>
                  {v > 0 ? "+" : ""}
                  {format("sales", v)}
                </b>
              </div>
              <div className="track">
                <div
                  style={{
                    width:
                      (Math.abs(v) /
                        Math.max(Math.abs(d.volume) + Math.abs(d.basket), 1)) *
                        100 +
                      "%",
                    background: v < 0 ? "#ea794b" : "#6253e8",
                  }}
                />
              </div>
            </div>
          ))}
          <p className="muted">
            Orders moved from {format("orders", d.prev.orders)} to{" "}
            {format("orders", d.last.orders)}. The average basket went from{" "}
            {format("aov", d.prev.aov)} to {format("aov", d.last.aov)}. Both
            effects share the interaction equally.
          </p>
        </>
      ) : (
        <p className="muted">
          Two consecutive months with orders are needed for the sales breakdown.
        </p>
      )}
      <hr />
      <h3>Monthly {metrics[metric].toLowerCase()}</h3>
      <dl>
        {[
          ["Peak · " + peak.label, peak[metric]],
          ["Mean", stats.typical],
          ["Median", stats.center],
          ["Standard deviation", stats.sd],
        ].map(([name, val]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{format(metric, Number(val))}</dd>
          </div>
        ))}
      </dl>
      <h3>Unusual months</h3>
      <p className="muted">
        {data.monthly.length < 6 || !stats.mad
          ? "At least six months and nonzero variation are needed."
          : stats.anomalies.length
            ? stats.anomalies
                .map((r) => r.label + " (" + format(metric, r[metric]) + ")")
                .join(", ") + " stood out from the rest of this period."
            : "No months cleared the outlier threshold."}
      </p>
      <details>
        <summary>How this is calculated</summary>
        <p className="muted">
          Each factor’s contribution is its change multiplied by the other
          factor’s two-month average. This is an accounting identity. It cannot
          establish a cause. The outlier screen uses an absolute modified
          z-score above 3.5 relative to the median, excluding undefined
          averages. The standard deviation describes the observed population.
        </p>
      </details>
    </>
  );
}

export function Lab({
  data,
  source,
  reset,
  scenario,
  onScenario,
}: {
  data: Analysis;
  source: Dataset;
  reset: () => void;
  scenario: [number, number];
  onScenario: (s: [number, number]) => void;
}) {
  const [orders, basket] = scenario;
  const moveOrders = (v: number) => onScenario([v, basket]),
    moveBasket = (v: number) => onScenario([orders, v]);
  const model = forecast(data.monthly);
  const next = monthName(stamp(source.last) + 1);
  if (!model)
    return (
      <section className="panel empty">
        <ChartNoAxesCombined />
        <h2>More history needed</h2>
        <p>
          Choose six or more months with at least four active months to compare
          sales forecasts.
        </p>
        <button className="solid" onClick={reset}>
          Use full dataset
        </button>
      </section>
    );
  const { best, candidates } = model;
  const value = best.value * (1 + orders / 100) * (1 + basket / 100);
  const series = [
    ...data.monthly
      .slice(-12)
      .map((r, i, arr) => ({
        ...r,
        projection: i === arr.length - 1 ? r.sales : null,
      })),
    { label: next, projection: value, sales: null },
  ];
  return (
    <section className="lab">
      <div className="lab-heading">
        <div>
          <h1>Forecast lab</h1>
          <p>
            Explore next month’s sales under different order and spending
            assumptions.
          </p>
        </div>
        <button
          className="outline"
          onClick={() => {
            onScenario([0, 0]);
          }}
        >
          <RotateCcw />
          Reset sliders
        </button>
      </div>
      <div className="columns">
        <article className="panel lab-chart">
          <h3>Scenario for {next}</h3>
          <strong className="jumbo">
            {format("sales", value, false, true)}
          </strong>
          <p className="muted">
            {format("sales", value - best.value)} vs. baseline of{" "}
            {format("sales", best.value)}
          </p>
          <div className="plot">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={series}
                margin={{ left: 0, right: 23, top: 20, bottom: 5 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke="#e3e4ee"
                  strokeDasharray="4 5"
                />
                <XAxis
                  dataKey="label"
                  tickFormatter={(v) => v.slice(0, 3)}
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                />
                <YAxis
                  tickFormatter={(v) => format("sales", v, true)}
                  width={60}
                  axisLine={false}
                  tickLine={false}
                  fontSize={12}
                />
                <ReferenceLine
                  y={best.value}
                  stroke="#a3a6bf"
                  strokeDasharray="4 5"
                />
                <Tooltip formatter={(n) => format("sales", Number(n))} />
                <Line
                  name="Actual"
                  type="monotone"
                  dataKey="sales"
                  stroke="#594ae8"
                  strokeWidth={3}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  name="Scenario"
                  dataKey="projection"
                  stroke="#e66a36"
                  strokeDasharray="6 4"
                  strokeWidth={3}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="legend">
            <span>Actual</span>
            <span>Scenario</span>
            <span>Baseline</span>
          </div>
        </article>
        <article className="panel assumptions">
          <h2>
            <SlidersHorizontal />
            What if…
          </h2>
          {(
            [
              ["Order volume", orders, moveOrders],
              ["Average basket", basket, moveBasket],
            ] as const
          ).map(([name, v, set]) => (
            <label key={name}>
              <span className="row">
                {name}
                <b>{percent(v)}</b>
              </span>
              <input
                type="range"
                aria-label={name}
                min="-50"
                max="50"
                value={v}
                onChange={(e) => set(+e.target.value)}
              />
              <span className="row ends">
                <span>−50%</span>
                <span>+50%</span>
              </span>
            </label>
          ))}
          <p className="muted">
            Both changes multiply the baseline. A 10% increase in both would
            raise sales by 21%.
          </p>
        </article>
      </div>
      <article className="panel models">
        <h2>
          <Sparkles />
          Backtest results
        </h2>
        <p className="muted">
          Each model predicted {best.errors.length} past months, using only
          earlier observations each time. We selected the lowest mean absolute
          error. This short history cannot establish a yearly pattern.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Model</th>
                <th>Mean absolute error</th>
                <th>Next month</th>
              </tr>
            </thead>
            <tbody>
              {candidates.map((m, i) => (
                <tr key={m.name}>
                  <td>
                    {m.name} {i === 0 && <em>Selected</em>}
                  </td>
                  <td>{format("sales", m.mae)}</td>
                  <td>{format("sales", m.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted">
          The local trend fits a line through the previous four values. These
          scenarios illustrate sensitivity to assumptions. Forecast errors may
          be larger than the historical average.
        </p>
      </article>
    </section>
  );
}
