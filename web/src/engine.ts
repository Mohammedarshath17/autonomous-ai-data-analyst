import initSqlJs, { Database } from "sql.js";
import wasm from "sql.js/dist/sql-wasm.wasm?url";
import { Analysis, Dimension, Plan, Row } from "./data";
import { Dataset, keyDate, stamp, monthName } from "./importer";
const sqlite = initSqlJs({ locateFile: () => wasm });
export async function loadDB(data: Dataset) {
  const SQL = await sqlite;
  const db = new SQL.Database();
  db.run(
    "CREATE TABLE orders(order_date TEXT,state TEXT,units INTEGER,gross_paise INTEGER,profit_paise INTEGER); BEGIN",
  );
  const stmt = db.prepare("INSERT INTO orders VALUES(?,?,?,?,?)");
  try {
    for (const entry of data.entries) stmt.run(entry);
  } finally {
    stmt.free();
  }
  db.run("COMMIT; PRAGMA query_only=ON");
  return db;
}
const aggregate = `coalesce(sum(gross_paise),0) / 100.0 AS sales,
       count(gross_paise) AS orders,
       coalesce(sum(units),0) AS units,
       round(avg(gross_paise) / 100,2) AS aov,
       sum(profit_paise) / 100.0 AS profit`;
const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
export function query(
  db: Database,
  source: Dataset,
  plan: Plan,
  months: number,
): Analysis {
  if (
    !["sales", "profit", "aov", "units", "orders"].includes(plan.metric) ||
    !["state", "month", "weekday"].includes(plan.dimension) ||
    !Number.isSafeInteger(months) ||
    months < 1 ||
    months > source.span ||
    (plan.limit !== null &&
      (!Number.isSafeInteger(plan.limit) || plan.limit < 1 || plan.limit > 500))
  )
    throw Error("Invalid query settings.");
  const end = stamp(source.last);
  const first = end - months + 1;
  const parameters: (string | number)[] = [keyDate(first)];
  if (plan.state) parameters.push(plan.state);
  const where = "order_date >= $1" + (plan.state ? " AND state = $2" : "");
  const prefix =
    "WITH filtered AS (\n  SELECT * FROM orders\n  WHERE " + where + "\n)";
  const build = (dim: Dimension) => {
    if (dim === "state") {
      return (
        prefix +
        "\nSELECT state AS label, " +
        aggregate +
        "\nFROM filtered\nGROUP BY state ORDER BY " +
        plan.metric +
        " DESC, state" +
        (plan.limit ? " LIMIT " + plan.limit : "")
      );
    }
    const month = dim === "month";
    const values = month
      ? Array.from(
          { length: months },
          (_, i) => "('" + keyDate(first + i).slice(0, 7) + "')",
        )
      : ["('1')", "('2')", "('3')", "('4')", "('5')", "('6')", "('0')"];
    return (
      prefix +
      ",\ncalendar(label) AS (VALUES " +
      values.join(", ") +
      ")\nSELECT label, " +
      aggregate +
      "\nFROM calendar LEFT JOIN filtered\n  ON strftime('" +
      (month ? "%Y-%m" : "%w") +
      "', order_date) = label\nGROUP BY label ORDER BY " +
      (month ? "label" : "(CAST(label AS INTEGER) + 6) % 7")
    );
  };
  function run(sql: string) {
    const stmt = db.prepare(sql);
    const rows: Row[] = [];
    try {
      stmt.bind(parameters);
      while (stmt.step()) rows.push(stmt.getAsObject() as unknown as Row);
    } finally {
      stmt.free();
    }
    return rows;
  }
  const totals = run(prefix + " SELECT " + aggregate + " FROM filtered")[0];
  if (!totals.orders)
    throw Error(
      "No orders in this selection. Try a longer range or another market.",
    );
  const monthly = run(build("month")).map((r, i) => ({
    ...r,
    label: monthName(first + i),
  }));
  const markets = run(build("state"));
  const days = run(build("weekday")).map((r) => ({
    ...r,
    label: weekdays[Number(r.label)],
  }));
  const rows = { month: monthly, state: markets, weekday: days }[
    plan.dimension
  ];
  return {
    plan,
    months,
    totals,
    rows,
    monthly,
    markets,
    weekdays: days,
    range:
      months === 1 ? monthName(end) : monthName(first) + " – " + monthName(end),
    sql: build(plan.dimension),
    parameters,
  };
}
