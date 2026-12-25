import Papa from "papaparse";
import example from "../../data/orders.csv?url";
export type Entry = [string, string, number, number, number | null];
export type Sheet = { headers: string[]; body: unknown[][]; name: string };
export type Mapping = {
  date: number;
  state: number;
  units: number;
  amount: number;
  paise: boolean;
};
export type Dataset = {
  name: string;
  entries: Entry[];
  rejected: number;
  changed: number;
  sample: boolean;
  first: string;
  last: string;
  span: number;
  states: string[];
};
const message =
  "Use one row per order, with a date, state, units and gross sales.";
export async function parseFile(file?: File): Promise<Sheet> {
  let lines: unknown[][];
  if (file && file.size > 5 * 1024 * 1024)
    throw Error("Choose a file of 5 MB or less.");
  if (file && /\.xlsx$/i.test(file.name)) {
    const { unzipSync } = await import("fflate");
    const zip = new Uint8Array(await file.arrayBuffer());
    let unpacked = 0;
    unzipSync(zip, {
      filter: (entry) => {
        unpacked += entry.originalSize;
        if (unpacked > 24 * 1024 * 1024)
          throw Error("Workbook is too large. Export the first sheet as CSV.");
        return false;
      },
    });
    const { readSheet } = await import("read-excel-file/browser");
    lines = await readSheet(file, 1);
  } else {
    if (file && !/\.csv$/i.test(file.name))
      throw Error("Select a CSV or XLSX file.");
    const text = file
      ? await file.text()
      : await fetch(example).then((r) => {
          if (!r.ok) throw Error("Could not load sample orders.");
          return r.text();
        });
    const result = Papa.parse<string[]>(text, {
      skipEmptyLines: "greedy",
      preview: 50002,
    });
    if (result.errors.some((e) => e.type === "Quotes"))
      throw Error("CSV contains unclosed or malformed quotation marks.");
    lines = result.data;
  }
  if (lines.length > 50001) throw Error("Please use up to 50,000 invoices.");
  if (lines.length < 2 || lines[0].length > 80)
    throw Error("Use 1–80 columns with a header and at least one data row.");
  const headers = lines[0].map((v) => String(v ?? "").trim());
  return {
    headers,
    body: lines.slice(1),
    name:
      file?.name.replace(/\.(csv|xlsx)$/i, "").slice(0, 55) ?? "India retail",
  };
}
export function suggest(headers: string[]): Mapping {
  const names = headers.map((x) => x.toLowerCase().replace(/[^a-z]/g, ""));
  const col = (words: string[]) => names.findIndex((x) => words.includes(x));
  const amount = col([
    "grosspaise",
    "sales",
    "grosssales",
    "grosssalesinr",
    "revenue",
    "amount",
    "total",
    "totalamount",
    "totalprice",
    "ordervalue",
    "salesinr",
  ]);
  return {
    date: col(["date", "orderdate", "invoicedate", "transactiondate"]),
    state: col([
      "state",
      "stateut",
      "stateunionterritory",
      "market",
      "region",
      "territory",
    ]),
    units: col(["units", "unitssold", "quantity", "qty", "items"]),
    amount,
    paise: names[amount] === "grosspaise",
  };
}
export function stamp(iso: string) {
  return Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1;
}
export function keyDate(stamp: number) {
  return (
    Math.floor(stamp / 12) +
    "-" +
    String((stamp % 12) + 1).padStart(2, "0") +
    "-01"
  );
}
export const monthName = (index: number, long = false) =>
  new Date(keyDate(index) + "T12:00:00Z").toLocaleDateString("en-IN", {
    month: long ? "long" : "short",
    year: "numeric",
    timeZone: "UTC",
  });
function dateValue(v: unknown) {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const s = String(v ?? "").trim();
  const parts =
    /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T]\d{2}:\d{2}.*)?$/.exec(s);
  const uk = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(s);
  if (!parts && !uk) return "";
  const [y, m, d] = parts ? parts.slice(1) : uk!.slice(1).reverse();
  const iso = y + "-" + m.padStart(2, "0") + "-" + d.padStart(2, "0");
  const date = new Date(iso + "T00:00:00Z");
  return +y >= 1900 &&
    +y <= 2200 &&
    Number.isFinite(date.getTime()) &&
    date.toISOString().startsWith(iso)
    ? iso
    : "";
}
function positive(v: unknown) {
  const s = String(v ?? "")
    .trim()
    .replace(/^₹\s*/, "");
  if (
    !/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?$/.test(
      s,
    )
  )
    return 0;
  return Number(s.replaceAll(",", ""));
}
export function clean(sheet: Sheet, m: Mapping, sample = false): Dataset {
  const columns = [m.date, m.state, m.units, m.amount];
  if (
    new Set(columns).size !== 4 ||
    columns.some((n) => n < 0 || n >= sheet.headers.length)
  )
    throw Error(message);
  const entries: Entry[] = [];
  let changed = 0;
  const canonical = new Map<string, string>();
  for (const row of sheet.body) {
    const date = dateValue(row[m.date]),
      raw = String(row[m.state] ?? ""),
      state = raw.trim().replace(/\s+/g, " ");
    const units = positive(row[m.units]),
      amount = positive(row[m.amount]);
    const paise = m.paise ? amount : Math.round(amount * 100);
    if (
      !date ||
      !state ||
      state.length > 60 ||
      !Number.isInteger(units) ||
      units < 1 ||
      units > 1e8 ||
      !Number.isSafeInteger(paise) ||
      paise < 1 ||
      paise > 1e11
    )
      continue;
    const k = state.toLocaleLowerCase("en");
    if (!canonical.has(k)) canonical.set(k, state);
    const norm = canonical.get(k)!;
    if (
      raw !== norm ||
      String(row[m.date]) !== date ||
      String(row[m.units]) !== String(units) ||
      String(row[m.amount]) !== String(amount)
    )
      changed++;
    entries.push([date, norm, units, paise, sample ? Number(row[4]) : null]);
  }
  if (!entries.length)
    throw Error(
      "No valid rows. Check dates, positive amounts and quantities. " + message,
    );
  if (canonical.size > 500)
    throw Error(
      "Choose a state or market field with 500 or fewer distinct values.",
    );
  entries.sort((a, b) => a[0].localeCompare(b[0]));
  const first = entries[0][0],
    last = entries.at(-1)![0],
    span = stamp(last) - stamp(first) + 1;
  if (span > 120)
    throw Error("Date range exceeds 10 years. Check for invalid years.");
  return {
    entries,
    name: sheet.name,
    rejected: sheet.body.length - entries.length,
    changed,
    sample,
    first,
    last,
    span,
    states: [...canonical.values()].sort(),
  };
}
