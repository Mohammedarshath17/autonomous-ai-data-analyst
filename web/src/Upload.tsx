import { useState } from "react";
import {
  FileSpreadsheet,
  HardDriveDownload,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import { parseFile, clean, Sheet, suggest, Mapping, Dataset } from "./importer";
import { csv } from "./data";

export function Upload({ load }: { load: (value: Dataset) => void }) {
  const [sheet, setSheet] = useState<Sheet>();
  const [mapping, setMapping] = useState<Mapping>();
  const [prepared, setReady] = useState<Dataset>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function process(file?: File) {
    if (!file) return;
    setError("");
    setBusy(true);
    setReady(undefined);
    setSheet(undefined);
    try {
      const result = await parseFile(file);
      setSheet(result);
      setMapping(suggest(result.headers));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open the file.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p className="muted">
        One order per row, with a date, state, quantity and gross sales in INR.
        We read the first worksheet.
      </p>
      <label
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          process(e.dataTransfer.files[0]);
        }}
      >
        <UploadCloud />
        <strong>
          {busy
            ? "Reading file…"
            : sheet
              ? sheet.name
              : "Choose or drop a spreadsheet"}
        </strong>
        <span>CSV or XLSX · 5 MB · 50,000 rows</span>
        <input
          type="file"
          accept=".csv,.xlsx"
          aria-label="Order file"
          disabled={busy}
          onChange={(e) => {
            process(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {!sheet && (
        <button
          className="link"
          onClick={() =>
            csv(
              [
                ["date", "state", "quantity", "sales"],
                ["2025-01-03", "Karnataka", 4, 130],
                ["2025-02-10", "Rajasthan", 3, 210],
                ["2025-02-12", "Maharashtra", 2, 110],
              ],
              "luma-template",
            )
          }
        >
          <HardDriveDownload />
          Download CSV template
        </button>
      )}
      {sheet && mapping && (
        <>
          <div className="mapping">
            {(["date", "state", "units", "amount"] as const).map((k, i) => (
              <label key={k}>
                {["Order date", "State", "Units sold", "Sales"][i]}
                <select
                  value={mapping[k]}
                  onChange={(e) => {
                    setMapping({ ...mapping, [k]: Number(e.target.value) });
                    setReady(undefined);
                  }}
                >
                  <option value={-1}>Choose column</option>
                  {sheet.headers.map((h, j) => (
                    <option key={j} value={j}>
                      {h || "Column " + (j + 1)}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={mapping.paise}
              onChange={(e) => {
                setMapping({ ...mapping, paise: e.target.checked });
                setReady(undefined);
              }}
            />
            Amounts are in paise
          </label>
          <p className="muted">
            Use YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY or Excel dates. Invalid
            dates, missing states and nonpositive values are excluded. Repeated
            orders are retained.
          </p>
          {prepared ? (
            <div className="review">
              <h3>
                <FileSpreadsheet /> {prepared.entries.length.toLocaleString()}{" "}
                valid orders
              </h3>
              <p>
                {prepared.changed} rows normalized · {prepared.rejected}{" "}
                excluded
              </p>
              <p>
                {prepared.first} – {prepared.last}
              </p>
              <button className="solid" onClick={() => load(prepared)}>
                Analyze orders
              </button>
            </div>
          ) : (
            <button
              className="solid full"
              onClick={() => {
                setError("");
                try {
                  setReady(clean(sheet, mapping));
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              Review data
            </button>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="privacy">
        <ShieldCheck /> Files stay in this tab and clear on reload.
      </div>
    </>
  );
}
