import { Router, type IRouter } from "express";

const router: IRouter = Router();

// ---------------------------------------------------------------------------
// CSV parsing helpers (inline — same logic as sheetsSync)
// ---------------------------------------------------------------------------

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsvText(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.trim().replace(/^\uFEFF/, "").toLowerCase());
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => { row[h] = values[idx] ?? ""; });
    rows.push(row);
  }
  return rows;
}

// Parse dd/mm/yyyy or dd-mm-yyyy → YYYY-MM-DD (dayfirst=True)
function parseDateDayFirst(val: string | undefined): string | null {
  if (!val || val.trim() === "") return null;
  const clean = val.trim();
  // Try dd/mm/yyyy or dd-mm-yyyy
  const m = clean.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (!m) return null;
  const day   = m[1].padStart(2, "0");
  const month = m[2].padStart(2, "0");
  const year  = m[3].length === 2 ? `20${m[3]}` : m[3];
  return `${year}-${month}-${day}`;
}

function toInt(val: string | undefined): number {
  if (!val || val.trim() === "") return 0;
  // Strip anything that isn't a digit or minus
  const n = parseInt(val.replace(/[^\d-]/g, ""), 10);
  return isNaN(n) ? 0 : n;
}

function toFloat(val: string | undefined): number {
  if (!val || val.trim() === "") return 0;
  const clean = val.trim();
  // Detect Argentine locale (dot=thousands, comma=decimal): e.g. "1.234,56"
  if (/\d\.\d{3},/.test(clean) || /,\d{1,2}$/.test(clean)) {
    const n = parseFloat(clean.replace(/\./g, "").replace(",", "."));
    return isNaN(n) ? 0 : n;
  }
  // Standard format: dot is decimal separator (e.g. "22093.96")
  const n = parseFloat(clean.replace(/[^\d.-]/g, ""));
  return isNaN(n) ? 0 : n;
}

// ---------------------------------------------------------------------------
// In-memory cache with TTL
// ---------------------------------------------------------------------------

interface CsvRow {
  fecha: string;         // YYYY-MM-DD
  codModelo: string;
  descripcion: string;
  proveedor: string;
  marca: string;
  ocurrencias: number;
  cantTotal: number;
  montoTotal: number;
}

interface Cache {
  rows: CsvRow[];
  fetchedAt: number;
}

const FALTANTES_CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vSrisseTukDexFLg-wYyhgjJU13BOmiU5eQEpi1ZCIQs1rPNp35HUECSTgxcSTBVlsbmXC7wN6BNvc5/pub?gid=741630195&single=true&output=csv";

const TTL_MS = 600_000; // 10 minutes

let cache: Cache | null = null;

async function loadCsv(): Promise<CsvRow[]> {
  if (cache && Date.now() - cache.fetchedAt < TTL_MS) {
    return cache.rows;
  }

  const resp = await fetch(FALTANTES_CSV_URL);
  if (!resp.ok) throw new Error(`CSV fetch failed: ${resp.status}`);
  const text = await resp.text();
  const rawRows = parseCsvText(text);

  const rows: CsvRow[] = [];
  for (const r of rawRows) {
    const fecha = parseDateDayFirst(r["fecha"]);
    if (!fecha) continue; // skip rows without a valid date
    rows.push({
      fecha,
      codModelo:   (r["cod_modelo"] ?? "").trim(),
      descripcion: (r["descripcion"] ?? "").trim(),
      proveedor:   (r["proveedor"] ?? "").trim(),
      marca:       (r["marca"] ?? "").trim(),
      ocurrencias: toInt(r["ocurrencias"]),
      cantTotal:   toFloat(r["cant_total"]),
      montoTotal:  toFloat(r["monto_total"]),
    });
  }

  cache = { rows, fetchedAt: Date.now() };
  return rows;
}

// ---------------------------------------------------------------------------
// GET /api/faltantes/csv
// Returns all rows with metadata (min/max date)
// ---------------------------------------------------------------------------

router.get("/faltantes/csv", async (req, res): Promise<void> => {
  try {
    const rows = await loadCsv();

    // Only use dates in a sensible range for min/max (avoids Excel 0 = 1899-12-30 and junk rows)
    const sensibleFechas = rows
      .map((r) => r.fecha)
      .filter((f) => f >= "2020-01-01" && f <= "2030-12-31")
      .sort();
    const minFecha = sensibleFechas[0] ?? null;
    const maxFecha = sensibleFechas[sensibleFechas.length - 1] ?? null;

    res.json({ ok: true, rows, minFecha, maxFecha, total: rows.length });
  } catch (err: any) {
    req.log.error({ err }, "faltantes csv fetch failed");
    res.status(500).json({ ok: false, error: err?.message ?? "Error al cargar CSV" });
  }
});

export default router;
