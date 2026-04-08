import { db, dashSemanalProveedorTable, dashMarcaConservaTable, dashSkuTable } from "@workspace/db";
import { DATA_SOURCES } from "../config/dataSources";

// ---------------------------------------------------------------------------
// CSV parsing
// ---------------------------------------------------------------------------

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

function parseCsv(text: string): Record<string, string>[] {
  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim().split("\n");
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.trim().replace(/^\uFEFF/, ""));
  return lines
    .slice(1)
    .filter((l) => l.trim().length > 0)
    .map((line) => {
      const values = parseCsvLine(line);
      const obj: Record<string, string> = {};
      headers.forEach((h, i) => { obj[h] = (values[i] ?? "").trim(); });
      return obj;
    });
}

async function fetchCsv(url: string): Promise<string> {
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok) throw new Error(`CSV fetch failed: ${res.status} ${res.statusText}`);
  return res.text();
}

// ---------------------------------------------------------------------------
// Value normalizers
// ---------------------------------------------------------------------------

function toInt(val: string | undefined): number {
  if (!val || val.trim() === "") return 0;
  const n = parseInt(val.replace(/[^\d.-]/g, ""), 10);
  return isNaN(n) ? 0 : n;
}

function toFillRate(val: string | undefined): number {
  if (!val || val.trim() === "") return 0;
  const n = parseFloat(val.replace(/[^\d.-]/g, ""));
  if (isNaN(n)) return 0;
  // Could come as "93.69%" (>1 after stripping %) or "0.9369" decimal
  return n > 1 ? n / 100 : n;
}

function clean(val: string | undefined): string {
  return (val ?? "").trim();
}

/**
 * Normalize "MARCA - MARCA" → "MARCA"
 * Handles single labels, multi-word labels and edge cases.
 */
export function normalizarEtiqueta(val: string): string {
  if (!val) return "";
  const trimmed = val.trim();
  const separatorIdx = trimmed.indexOf(" - ");
  if (separatorIdx === -1) return trimmed;
  return trimmed.slice(0, separatorIdx).trim();
}

/**
 * Derive YYYY-MM and YYYY from an ISO week string "YYYY-WXX".
 * Uses the Monday of the ISO week to determine month and year.
 */
export function semanaToMesAnio(semana: string): { mesOc: string; anioOc: string } {
  const match = semana.match(/^(\d{4})-W(\d{2})$/);
  if (!match) return { mesOc: "", anioOc: semana.slice(0, 4) || "" };

  const isoYear = parseInt(match[1]);
  const isoWeek = parseInt(match[2]);

  // Find the Monday of the given ISO week.
  // Jan 4th is always in ISO week 1 of its year.
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const dayOfWeek = jan4.getUTCDay() || 7; // 1=Mon…7=Sun
  const weekMonday = new Date(jan4);
  weekMonday.setUTCDate(jan4.getUTCDate() - (dayOfWeek - 1) + (isoWeek - 1) * 7);

  const month = (weekMonday.getUTCMonth() + 1).toString().padStart(2, "0");
  const year = weekMonday.getUTCFullYear().toString();
  return { mesOc: `${year}-${month}`, anioOc: year };
}

// ---------------------------------------------------------------------------
// Sync functions
// ---------------------------------------------------------------------------

export async function syncSemanalProveedor(): Promise<{ inserted: number }> {
  const text = await fetchCsv(DATA_SOURCES.semanalProveedor);
  const rows = parseCsv(text);

  const records = rows
    .filter((r) => r.proveedor && r.semana)
    .map((r) => {
      const semana = clean(r.semana);
      const { mesOc, anioOc } = semanaToMesAnio(semana);
      return {
        semana,
        mesOc,
        anioOc,
        proveedor: clean(r.proveedor),
        unidadesPedidas: toInt(r.unidades_pedidas),
        unidadesRecibidas: toInt(r.unidades_recibidas),
        unidadesRechazadas: toInt(r.unidades_rechazadas),
        fillRate: toFillRate(r.fill_rate),
      };
    });

  if (records.length === 0) return { inserted: 0 };

  await db.delete(dashSemanalProveedorTable);

  const BATCH = 200;
  for (let i = 0; i < records.length; i += BATCH) {
    await db.insert(dashSemanalProveedorTable).values(records.slice(i, i + BATCH));
  }

  return { inserted: records.length };
}

export async function syncMarcaConserva(): Promise<{ inserted: number }> {
  const text = await fetchCsv(DATA_SOURCES.marcaConserva);
  const rows = parseCsv(text);

  const records = rows
    .filter((r) => r.proveedor)
    .map((r) => {
      const marca = clean(r.marca);
      const conservacion = clean(r.conservacion);
      return {
        proveedor: clean(r.proveedor),
        marca,
        marcaNormalizada: normalizarEtiqueta(marca),
        conservacion,
        conservacionNormalizada: normalizarEtiqueta(conservacion),
        unidadesPedidas: toInt(r.unidades_pedidas),
        unidadesRecibidas: toInt(r.unidades_recibidas),
        fillRate: toFillRate(r.fill_rate),
      };
    });

  if (records.length === 0) return { inserted: 0 };

  await db.delete(dashMarcaConservaTable);

  const BATCH = 200;
  for (let i = 0; i < records.length; i += BATCH) {
    await db.insert(dashMarcaConservaTable).values(records.slice(i, i + BATCH));
  }

  return { inserted: records.length };
}

export async function syncSku(): Promise<{ inserted: number }> {
  const text = await fetchCsv(DATA_SOURCES.sku);
  const rows = parseCsv(text);

  const records = rows
    .filter((r) => r.proveedor && r.sku)
    .map((r) => {
      const marca = clean(r.marca);
      const conservacion = clean(r.conservacion);
      return {
        proveedor: clean(r.proveedor),
        sku: clean(r.sku),
        descripcion: clean(r.descripcion),
        marca,
        marcaNormalizada: normalizarEtiqueta(marca),
        conservacion,
        conservacionNormalizada: normalizarEtiqueta(conservacion),
        unidadesPedidas: toInt(r.unidades_pedidas),
        unidadesRecibidas: toInt(r.unidades_recibidas),
        fillRate: toFillRate(r.fill_rate),
      };
    });

  if (records.length === 0) return { inserted: 0 };

  await db.delete(dashSkuTable);

  const BATCH = 200;
  for (let i = 0; i < records.length; i += BATCH) {
    await db.insert(dashSkuTable).values(records.slice(i, i + BATCH));
  }

  return { inserted: records.length };
}

export async function syncAll(): Promise<{
  semanalProveedor: { inserted: number };
  marcaConserva: { inserted: number };
  sku: { inserted: number };
  syncedAt: string;
}> {
  const [semanalProveedor, marcaConserva, sku] = await Promise.all([
    syncSemanalProveedor(),
    syncMarcaConserva(),
    syncSku(),
  ]);

  return {
    semanalProveedor,
    marcaConserva,
    sku,
    syncedAt: new Date().toISOString(),
  };
}
