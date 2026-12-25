import { Analysis, Row, Metric, format, delta, metrics } from "./data";
const mean = (a: number[]) => a.reduce((sum, v) => sum + v, 0) / a.length;
const median = (x: number[]) => {
  const s = x.slice().sort((a, b) => a - b);
  return (s[Math.floor(s.length / 2)] + s[Math.floor((s.length - 1) / 2)]) / 2;
};
export function diagnostics(rows: Row[], metric: Metric) {
  const known = rows.filter((r) => r[metric] !== null);
  const nums = known.map((r) => r[metric]!);
  const center = median(nums);
  const mad = median(nums.map((v) => Math.abs(v - center)));
  const anomalies = mad
    ? known.filter(
        (r) => Math.abs((0.67449 * (r[metric]! - center)) / mad) > 3.5,
      )
    : [];
  const typical = mean(nums);
  const sd = Math.sqrt(mean(nums.map((v) => (v - typical) ** 2)));
  return { center, sd, typical, anomalies, mad };
}
export function drivers(data: Analysis) {
  const list = data.monthly,
    last = list.at(-1)!,
    prev = list.at(-2);
  if (!prev || prev.aov == null || last.aov == null) return null;
  const a = prev.sales! / prev.orders!,
    b = last.sales! / last.orders!;
  const volume = ((last.orders! - prev.orders!) * (a + b)) / 2;
  const change = last.sales! - prev.sales!;
  return { last, prev, volume, basket: change - volume, change };
}
export function story(data: Analysis) {
  const { plan, rows, monthly } = data,
    metric = plan.metric;
  const best = rows
    .filter((r) => r[metric] !== null)
    .reduce((a, b) => (a[metric]! >= b[metric]! ? a : b));
  const name = metrics[metric];
  const peak =
    best.label +
    " led with " +
    format(metric, best[metric]) +
    (metric === "aov"
      ? " per order."
      : metric === "orders"
        ? " orders."
        : metric === "units"
          ? " units."
          : metric === "profit"
            ? " in profit."
            : " in gross sales.");
  if (plan.dimension !== "month") {
    const share =
      metric === "aov" || metric === "profit"
        ? null
        : (best[metric]! / data.totals[metric]!) * 100;
    return {
      title: peak,
      detail:
        metric === "profit"
          ? "This is recorded profit for the selected period, including losses."
          : share === null
            ? "This average is based on " +
              best.orders?.toLocaleString() +
              " orders. Smaller groups can be more volatile."
            : "That accounts for " +
              share.toFixed(1) +
              "% of " +
              name.toLowerCase() +
              " over the selected period.",
    };
  }
  const last = monthly.at(-1)!,
    prev = monthly.at(-2);
  const diff = prev ? delta(last[metric], prev[metric]) : null;
  if (
    metric === "profit" &&
    prev &&
    prev.profit !== null &&
    last.profit !== null
  )
    return {
      title:
        "Profit reached " +
        format("profit", last.profit) +
        " in " +
        last.label +
        ".",
      detail:
        "Profit changed by " +
        format("profit", last.profit - prev.profit) +
        " from " +
        prev.label +
        ".",
    };
  if (diff === null)
    return {
      title: name + " reached " + format(metric, data.totals[metric]) + ".",
      detail: peak,
    };
  const verb =
    diff === 0
      ? "held steady"
      : (diff > 0 ? "rose " : "fell ") + Math.abs(diff).toFixed(1) + "%";
  const month =
    [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ].find((m) => m.startsWith(last.label.slice(0, 3))) ?? last.label;
  const change = drivers(data);
  let detail = peak;
  if (change && metric === "sales") {
    const d = delta(last.aov, prev!.aov)!;
    const o = delta(last.orders, prev!.orders)!;
    const evidence =
      "Orders " +
      (o === 0
        ? "held steady"
        : (o > 0 ? "grew " : "fell ") + Math.abs(o).toFixed(1) + "%") +
      " while average order value " +
      (d === 0
        ? "held steady"
        : (d > 0 ? "rose " : "dropped ") + Math.abs(d).toFixed(1) + "%") +
      ".";
    detail = evidence;
  }
  return { title: name + " " + verb + " in " + month + ".", detail };
}

const models = {
  "Last month": (x: number[]) => x.at(-1)!,
  "3-month mean": (x: number[]) => mean(x.slice(-3)),
  "Local trend": (x: number[]) => {
    const values = x.slice(-4),
      mid = (values.length - 1) / 2;
    const slope =
      values.reduce((s, y, i) => s + (i - mid) * y, 0) /
      values.reduce((s, _, i) => s + (i - mid) ** 2, 0);
    return Math.max(0, mean(values) + slope * (values.length - mid));
  },
};
export function forecast(rows: Row[]) {
  const series = rows.map((r) => r.sales!);
  if (series.length < 6 || rows.filter((r) => r.orders).length < 4) return null;
  const candidates = Object.entries(models)
    .map(([name, predict]) => {
      const errors = series
        .slice(4)
        .map((v, i) => Math.abs(v - predict(series.slice(0, 4 + i))));
      return { name, value: predict(series), errors, mae: mean(errors) };
    })
    .sort((a, b) => a.mae - b.mae);
  return { best: candidates[0], candidates };
}
