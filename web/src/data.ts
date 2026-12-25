export const metrics = {
  sales: "Gross sales",
  orders: "Orders",
  units: "Units sold",
  aov: "Avg. order value",
};
export const dimensions = {
  month: "Month",
  country: "Country",
  weekday: "Weekday",
};
export const colors = {
  sales: "#5751ed",
  orders: "#129883",
  units: "#e98829",
  aov: "#bf55bd",
};
export const ranges: Record<number, string> = {
  12: "Dec 2010 – Nov 2011",
  6: "Jun – Nov 2011",
  3: "Sep – Nov 2011",
};
export type Metric = keyof typeof metrics;
export type Dimension = keyof typeof dimensions;
export type Row = { label: string } & Record<Metric, number | null>;
export type Analysis = {
  plan: {
    metric: Metric;
    dimension: Dimension;
    country: string | null;
    limit: number | null;
  };
  months: number;
  rows: Row[];
  totals: Omit<Row, "label">;
  monthly: Row[];
  insights: { title: string; text: string }[];
  sql: string;
  parameters: (string | number)[];
};
export const keys = Object.keys(metrics) as Metric[];

export function format(
  metric: Metric,
  num: number | null,
  compact = false,
  card = false,
) {
  if (num === null) return "—";
  const money = metric === "sales" || metric === "aov";
  const decimals = money && !(card && metric === "sales") ? 2 : 0;
  return new Intl.NumberFormat("en-GB", {
    style: money ? "currency" : "decimal",
    currency: "GBP",
    notation: compact ? "compact" : "standard",
    minimumFractionDigits: compact ? 0 : decimals,
    maximumFractionDigits: compact ? 1 : decimals,
  }).format(num);
}

export function exportCSV(data: Analysis) {
  const { dimension, country } = data.plan;
  const lines = [
    [
      dimensions[dimension],
      "Gross sales (GBP)",
      "Orders",
      "Units sold",
      "Average order value (GBP)",
      "Country filter",
      "Period",
    ],
    ...data.rows.map((r) => [
      r.label,
      ...keys.map((k) => r[k]),
      country || "All",
      ranges[data.months],
    ]),
  ];
  const csv = lines
    .map((fields) =>
      fields
        .map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"')
        .join(","),
    )
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "online-retail-by-" + dimension + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
