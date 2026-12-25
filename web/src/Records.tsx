import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Download,
  Database,
} from "lucide-react";
import { Dataset } from "./importer";
import { format, csv } from "./data";
export function Records({ source }: { source: Dataset }) {
  const [filter, setFilter] = useState(""),
    [page, setPage] = useState(0);
  const visible = source.entries.filter(([d, c]) =>
    (d + " " + c).toLowerCase().includes(filter.toLowerCase()),
  );
  const count = Math.max(1, Math.ceil(visible.length / 12));
  return (
    <section>
      <div className="lab-heading">
        <div>
          <h1>Data explorer</h1>
          <p>
            {source.name} · {source.first} – {source.last} · All source rows
            before dashboard filters
          </p>
        </div>
        <button
          disabled={!visible.length}
          className="outline"
          onClick={() =>
            csv(
              [
                [
                  "order_date",
                  "state",
                  "units",
                  "gross_paise",
                  ...(source.sample ? ["profit_paise"] : []),
                ],
                ...visible.map((r) => (source.sample ? r : r.slice(0, 4))),
              ],
              "luma-orders",
            )
          }
        >
          <Download />
          Export visible orders
        </button>
      </div>
      <article className="panel records">
        <div className="row">
          <h2>
            <Database />
            {visible.length.toLocaleString()} orders
          </h2>
          <label className="search">
            <Search />
            <input
              type="search"
              placeholder="Find a market or date"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setPage(0);
              }}
            />
          </label>
        </div>
        <p className="muted">
          {source.sample
            ? "India · 1,500 line items aggregated into 500 orders for FY 2018–19."
            : source.changed +
              " normalized rows · " +
              source.rejected +
              " rejected rows · each row is one order."}{" "}
          Export includes all matches and records amounts in paise.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Order date</th>
                <th>State</th>
                <th>Units</th>
                <th>Gross sales</th>
                {source.sample && <th>Profit</th>}
              </tr>
            </thead>
            <tbody>
              {visible
                .slice(page * 12, page * 12 + 12)
                .map(([d, c, q, p, profit], i) => (
                  <tr key={i}>
                    <td>{d}</td>
                    <td>{c}</td>
                    <td>{q.toLocaleString()}</td>
                    <td>{format("sales", p / 100)}</td>
                    {profit !== null && (
                      <td>{format("profit", profit / 100)}</td>
                    )}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {!visible.length && <p>No matching orders.</p>}
        <div className="pager">
          <button
            aria-label="Previous page"
            disabled={!page}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft />
          </button>
          Page {page + 1} of {count}
          <button
            aria-label="Next page"
            disabled={page >= count - 1}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      </article>
    </section>
  );
}
