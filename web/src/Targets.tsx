import Papa from "papaparse";
import { Target, Armchair, Shirt, Monitor } from "lucide-react";
import raw from "../../data/targets.csv?raw";
import { format, csv } from "./data";
import { monthName, stamp } from "./importer";
const entries = Papa.parse<{
  month: string;
  category: string;
  sales_paise: string;
  profit_paise: string;
  target_paise: string;
}>(raw, { header: true, skipEmptyLines: true }).data;
const icons = { Clothing: Shirt, Electronics: Monitor, Furniture: Armchair };
export function targets(months: number) {
  const start = stamp("2019-03") - months + 1;
  const scope = entries.filter((r) => stamp(r.month) >= start);
  const results = (Object.keys(icons) as (keyof typeof icons)[])
    .map((category) => {
      const selected = scope.filter((r) => r.category === category);
      const total = (field: "sales_paise" | "profit_paise" | "target_paise") =>
        selected.reduce((sum, r) => sum + Number(r[field]), 0) / 100;
      const sales = total("sales_paise"),
        profit = total("profit_paise"),
        target = total("target_paise");
      return {
        category,
        sales,
        profit,
        target,
        attainment: (sales / target) * 100,
      };
    })
    .sort((a, b) => b.attainment - a.attainment);
  const sales = results.reduce((n, r) => n + r.sales, 0),
    goal = results.reduce((n, r) => n + r.target, 0);
  return { results, sales, goal, scope, start };
}
export function Targets({ months }: { months: number }) {
  const { results, sales, goal, scope, start } = targets(months);
  return (
    <section>
      <div className="lab-heading">
        <div>
          <h1>Category targets</h1>
          <p>
            {format("sales", sales)} across all states and UTs ·{" "}
            {format("sales", Math.abs(goal - sales))}{" "}
            {sales >= goal ? "above" : "below"} the combined sales target.
          </p>
        </div>
        <button
          className="outline"
          onClick={() =>
            csv(
              [
                ["Month", "Category", "Sales INR", "Profit INR", "Target INR"],
                ...scope.map((r) => [
                  r.month,
                  r.category,
                  +r.sales_paise / 100,
                  +r.profit_paise / 100,
                  +r.target_paise / 100,
                ]),
              ],
              "luma-targets",
            )
          }
        >
          <Target />
          Export targets
        </button>
      </div>
      <div className="targets">
        {results.map(({ category, sales, target, profit, attainment }) => {
          const Icon = icons[category];
          return (
            <article className="panel" key={category}>
              <h2>
                <Icon />
                {category}
              </h2>
              <strong className="jumbo">{attainment.toFixed(1)}%</strong>
              <div className="track">
                <span
                  style={{
                    width: Math.min(attainment, 100) + "%",
                    background: attainment >= 100 ? "#008873" : "#e88937",
                  }}
                />
              </div>
              <dl>
                <div>
                  <dt>Sales</dt>
                  <dd>{format("sales", sales)}</dd>
                </div>
                <div>
                  <dt>Target</dt>
                  <dd>{format("sales", target)}</dd>
                </div>
                <div>
                  <dt>Profit</dt>
                  <dd>{format("sales", profit)}</dd>
                </div>
                <div>
                  <dt>Profit margin</dt>
                  <dd>{((profit / sales) * 100).toFixed(1)}%</dd>
                </div>
              </dl>
            </article>
          );
        })}
      </div>
      <article className="panel models">
        <h2>Monthly performance</h2>
        <p className="muted">
          Sales as a percentage of each monthly target. Select a date range to
          compare a shorter period.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Month</th>
                {results.map((r) => (
                  <th key={r.category}>{r.category}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: months }, (_, i) => (
                <tr key={i}>
                  <td>{monthName(start + i)}</td>
                  {results.map((r) => {
                    const m = scope.find(
                      (x) =>
                        x.category === r.category &&
                        stamp(x.month) === start + i,
                    )!;
                    const p =
                      (100 * Number(m.sales_paise)) / Number(m.target_paise);
                    return (
                      <td key={r.category}>
                        <em className={p >= 100 ? "positive" : "negative"}>
                          {p.toFixed(1)}%
                        </em>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </section>
  );
}
