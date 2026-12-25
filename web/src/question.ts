import { classify } from "./classify";
import { Plan, Metric, initial, Dimension } from "./data";
import { Dataset } from "./importer";
export type Action = "overview" | "forecast" | "investigate";
export type Choice = { plan: Plan; action: Action; engine: string };
const help =
  "Try “Sales in Karnataka”, “Orders by weekday” or “Forecast sales”. Set dates in the date menu.";
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export function interpret(q: string, source: Dataset): Choice {
  let input = q
    .trim()
    .toLowerCase()
    .replace(/[?,!.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  input = input.replace(/\b(in )?india\b/g, "");
  const markets = new Map(source.states.map((c) => [c.toLowerCase(), c]));
  for (const [key, value] of Object.entries({
    mp: "Madhya Pradesh",
    tn: "Tamil Nadu",
    mh: "Maharashtra",
    wb: "West Bengal",
  }))
    if (source.states.includes(value)) markets.set(key, value);
  let state = null;
  for (const [label, c] of [...markets.entries()].sort(
    (a, b) => b[0].length - a[0].length,
  )) {
    const regex = new RegExp("(?:^|\\s)" + escape(label) + "(?=\\s|$)", "i");
    if (regex.test(input)) {
      if (state)
        throw Error(
          "Please choose a single market, or ask for a state ranking.",
        );
      state = c;
      input = input.replace(regex, " ");
    }
  }
  const top = input.match(/\btop (\d+)\b/);
  let limit = top ? Number(top[1]) : null;
  if (top) input = input.replace(top[0], "top");
  const contains = (re: RegExp) => re.test(input);
  if (
    contains(
      /\d|\b(refunds?|loss|net|earnings|margin|customers?|median|hour|daily|week|yesterday|tomorrow|quarter|tax|inventory|product|category|discount|cost|january|february|march|april|may|june|july|august|september|october|november|december)\b/,
    ) &&
    !contains(/day of (the )?week/)
  )
    throw Error(help);
  const action = contains(
    /\b(predict|project|projection|forecast|expected|next month|what if|scenario)\b/,
  )
    ? "forecast"
    : contains(
          /\b(why|drivers?|explain|abnormal|unusual|anomalies|outliers?|spikes?|investigate|changed|change|growth|drove)\b/,
        )
      ? "investigate"
      : "overview";
  const avg = contains(
    /\b(aov|average (order|basket)|avg (order|basket)|(?:sales|revenue|spend) per order)\b/,
  );
  const count = contains(
    /\b(orders|transactions|invoices|purchases|order count)\b/,
  );
  const units = contains(/\b(items|unit|units|quantity|pieces|volume)\b/);
  const profit = contains(/\b(profit|profits|profitability)\b/);
  if (profit && !source.sample)
    throw Error("Profit is only available for the India sample.");
  const sales = contains(/\b(sales|revenue|turnover|money|income)\b/);
  const predicted = classify(input);
  const metric: Metric = profit
    ? "profit"
    : avg
      ? "aov"
      : action !== "overview" && !units && !count
        ? "sales"
        : (predicted ?? (units ? "units" : count ? "orders" : "sales"));
  if (
    (!profit && !avg && !units && !count && !sales && action === "overview") ||
    ((units || count) && contains(/per order/)) ||
    contains(/\band\b/) ||
    (!avg && contains(/\b(average|avg)\b/))
  )
    throw Error(help);
  const geo = contains(
    /\b(market|state|states|markets|where|nation|nations)\b/,
  );
  const day = contains(/\b(weekday|weekdays|day of (the )?week)\b/);
  const dimension: Dimension = geo ? "state" : day ? "weekday" : "month";
  if (
    (geo && (state || day || contains(/\b(monthly|month)\b/))) ||
    (limit !== null && (limit < 1 || limit > source.states.length || !geo))
  )
    throw Error("Use a top count for states, or name one market for a trend.");

  const neutral = input.replace(/\b(day of (the )?week|what if)\b/g, " ");
  if (nearUnknown(neutral)) throw Error(help);
  if (action === "forecast" && (metric !== "sales" || geo || day))
    throw Error(
      "Forecasts are available for monthly gross sales. Try “Forecast sales”.",
    );
  return {
    plan: { metric, dimension, state, limit },
    action,
    engine: "Local TF-IDF",
  };
}
const known = new Set(
  "a about across all am an are as at average avg aov basket best break breakdown bring brought by can change changed chart compare compared count states state did do does down drove drivers driver each earn earned every explain for forecast from generate generated get give graph gross growth had has have highest how i in income investigate invoices is items largest last leading like list look made make many market markets me money month monthly months more most much my nation nations next of on order orders our out over per please plot predict profit profits profitability project projection purchases quantity rank ranked revenue sales scenario see sell show sold sort spend split tell that the their there this throughout time to top total totals transactions trend trends turnover unit units us value volume was we weekday weekdays were what when where which why with would you your supply anomaly abnormal unusual anomalies outliers outlier spike spikes rose fall rise drop jump increase decrease grew declined up down driving going perform performed expected pieces".split(
    " ",
  ),
);
function nearUnknown(input: string) {
  return input.split(/\s+/).some((s) => s && !known.has(s));
}
type Model = { prompt: (q: string) => Promise<string>; destroy: () => void };
type NativeAI = {
  availability: (opts: object) => Promise<string>;
  create: (opts: object) => Promise<Model>;
};
export const languageOptions = {
  expectedInputs: [{ type: "text", languages: ["en"] }],
  expectedOutputs: [{ type: "text", languages: ["en"] }],
};
export const languageModel = (
  globalThis as typeof globalThis & { LanguageModel?: NativeAI }
).LanguageModel;
export async function ask(
  q: string,
  source: Dataset,
  months: number,
  native: boolean,
): Promise<Choice> {
  // Optional device inference can rewrite a question, never execute SQL or read an invoice.
  if (native && languageModel) {
    const model = await languageModel.create(languageOptions);
    try {
      const clean = await model.prompt(
        "Rewrite the question as a short retail query with one metric (sales, profit, orders, units, average order value) by month, weekday or state. Keep a named market, a top count and forecast or investigation intent. If unsupported, reply unsupported. Return only the query. Question: " +
          q,
      );
      const value = interpret(clean, source);
      return { ...value, engine: "On-device AI" };
    } finally {
      model.destroy();
    }
  }
  if (
    source.sample &&
    import.meta.env.MODE !== "site" &&
    [3, 6, 12].includes(months)
  ) {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: q, months }),
    }).catch(() => null);
    if (
      response?.ok &&
      response.headers.get("content-type")?.includes("application/json")
    ) {
      const result = await response.json();
      if (result.plan)
        return {
          plan: result.plan,
          action: "overview",
          engine: "scikit-learn",
        };
    }
  }
  return interpret(q, source);
}
export const startChoice: Choice = {
  plan: initial,
  action: "overview",
  engine: "Local TF-IDF",
};
