export const metrics = {
  sales: "Gross sales",
  orders: "Orders",
  units: "Units sold",
  aov: "Avg. order value",
  profit: "Profit",
};
export const dimensions = {
  month: "Month",
  state: "State",
  weekday: "Weekday",
};
export const colors = {
  sales: "#5649ed",
  orders: "#058e78",
  units: "#e67d25",
  aov: "#b74591",
  profit: "#2576c6",
};
export type Metric = keyof typeof metrics;
export type Dimension = keyof typeof dimensions;
export type Row = { label: string } & Record<Metric, number | null>;
export type Plan = {
  metric: Metric;
  dimension: Dimension;
  state: string | null;
  limit: number | null;
};
export type Analysis = {
  plan: Plan;
  months: number;
  range: string;
  totals: Omit<Row, "label">;
  monthly: Row[];
  rows: Row[];
  markets: Row[];
  weekdays: Row[];
  sql: string;
  parameters: (string | number)[];
};
export const keys = Object.keys(metrics) as Metric[];
export const initial: Plan = {
  metric: "sales",
  dimension: "month",
  state: null,
  limit: null,
};
export function format(
  metric: Metric,
  num: number | null,
  compact = false,
  card = false,
) {
  if (num === null || !Number.isFinite(num)) return "—";
  const money = metric === "sales" || metric === "profit" || metric === "aov";
  const decimals = money && !(card && metric !== "aov") ? 2 : 0;
  return new Intl.NumberFormat("en-IN", {
    style: money ? "currency" : "decimal",
    currency: "INR",
    notation: compact ? "compact" : "standard",
    minimumFractionDigits: compact ? 0 : decimals,
    maximumFractionDigits: compact ? 1 : decimals,
  }).format(num);
}
export function save(text: string, mime: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export function csv(rows: unknown[][], name: string) {
  const text = rows
    .map((fields) =>
      fields
        .map((v) => {
          let s = String(v ?? "");
          if (typeof v === "string" && /^[\s]*[=+@-]/.test(s)) s = "'" + s;
          return '"' + s.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
  save("\uFEFF" + text, "text/csv;charset=utf-8", name + ".csv");
}
export function exportCSV(data: Analysis) {
  const { dimension, state } = data.plan;
  const has = data.totals.profit !== null;
  csv(
    [
      [
        dimensions[dimension],
        "Gross sales (INR)",
        "Orders",
        "Units sold",
        "Average order value (INR)",
        ...(has ? ["Profit (INR)"] : []),
        "State filter",
        "Period",
      ],
      ...data.rows.map((r) => [
        r.label,
        ...keys.filter((k) => k !== "profit" || has).map((k) => r[k]),
        state || "All",
        data.range,
      ]),
    ],
    "luma-by-" + dimension,
  );
}
export const delta = (a: number | null, b: number | null) =>
  a == null || b == null || b === 0 ? null : (a / b - 1) * 100;
export function percent(x: number | null) {
  return x == null ? "—" : (x > 0 ? "+" : "") + x.toFixed(1) + "%";
}
