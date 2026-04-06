import { db, dashSemanalProveedorTable, dashMarcaConservaTable, dashSkuTable } from "@workspace/db";
import { DATA_SOURCES } from "../config/dataSources";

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
    .filter((line) => line.trim().length > 0)
    .map((line) => {
      const values = parseCsvLine(line);
      const obj: Record<string, string> = {};
      headers.forEach((h, i) => {
        obj[h] = (values[i] ?? "").trim();
      });
      return obj;
    });
}

async function fetchCsv(url: string): Promise<string> {
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok) throw new Error(`CSV fetch failed: ${res.status} ${res.statusText}`);
  return res.text();
}

function toInt(val: string | undefined): number {
  if (!val || val.trim() === "") return 0;
  const n = parseInt(val.replace(/[^\d.-]/g, ""), 10);
  return isNaN(n) ? 0 : n;
}

function toFillRate(val: string | undefined): number {
  if (!val || val.trim() === "") return 0;
  const n = parseFloat(val.replace(/[^\d.-]/g, ""));
  if (isNaN(n)) return 0;
  return n > 1 ? n / 100 : n;
}

function clean(val: string | undefined): string {
  return (val ?? "").trim();
}

export async function syncSemanalProveedor(): Promise<{ inserted: number }> {
  const text = await fetchCsv(DATA_SOURCES.semanalProveedor);
  const rows = parseCsv(text);

  const records = rows
    .filter((r) => r.proveedor && r.semana)
    .map((r) => ({
      semana: clean(r.semana),
      proveedor: clean(r.proveedor),
      unidadesPedidas: toInt(r.unidades_pedidas),
      unidadesRecibidas: toInt(r.unidades_recibidas),
      unidadesRechazadas: toInt(r.unidades_rechazadas),
      fillRate: toFillRate(r.fill_rate),
    }));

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
    .map((r) => ({
      proveedor: clean(r.proveedor),
      marca: clean(r.marca),
      conservacion: clean(r.conservacion),
      unidadesPedidas: toInt(r.unidades_pedidas),
      unidadesRecibidas: toInt(r.unidades_recibidas),
      fillRate: toFillRate(r.fill_rate),
    }));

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
    .map((r) => ({
      proveedor: clean(r.proveedor),
      sku: clean(r.sku),
      descripcion: clean(r.descripcion),
      marca: clean(r.marca),
      conservacion: clean(r.conservacion),
      unidadesPedidas: toInt(r.unidades_pedidas),
      unidadesRecibidas: toInt(r.unidades_recibidas),
      fillRate: toFillRate(r.fill_rate),
    }));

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
