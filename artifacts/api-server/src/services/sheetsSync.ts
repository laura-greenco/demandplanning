import { db, dashSemanalProveedorTable, dashMarcaConservaTable, dashSkuTable, dashOcDetalleTable, dashOcCabeceraTable, dashOcPendientesVencidasTable, factPlanAccionTable, factCatalogoTable } from "@workspace/db";
import { eq } from "drizzle-orm";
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

// ---------------------------------------------------------------------------
// OC Detalle sync
// ---------------------------------------------------------------------------

/**
 * Parse a date string to YYYY-MM-DD.
 * Handles both "DD/MM/YYYY" and "YYYY-MM-DD" formats.
 */
function parseDate(val: string | undefined): string {
  if (!val) return "";
  const trimmed = val.trim();
  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  // DD/MM/YYYY
  const parts = trimmed.split("/");
  if (parts.length === 3 && parts[2].length === 4) {
    return `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
  }
  return trimmed;
}

/**
 * Derive ISO week from a YYYY-MM-DD date string.
 */
function dateToSemanaOc(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T00:00:00Z");
  if (isNaN(d.getTime())) return "";

  // ISO week algorithm
  const dayOfWeek = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayOfWeek);
  const jan1 = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - jan1.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${weekNo.toString().padStart(2, "0")}`;
}

function toFloat(val: string | undefined): number {
  if (!val || val.trim() === "") return 0;
  const n = parseFloat(val.replace(/[^\d.-]/g, ""));
  return isNaN(n) ? 0 : n;
}

// ---------------------------------------------------------------------------
// OC number normalizer
// Handles: leading zeros, internal whitespace, case differences, numeric types.
// Example: "  00123  " → "123", "OC-00456" → "OC-456", "oc 789" → "OC789"
// ---------------------------------------------------------------------------

export function normalizeOcNumber(v: unknown): string {
  const s = String(v ?? "").trim().replace(/\s+/g, "");
  if (!s) return "";
  // Purely numeric → strip leading zeros
  if (/^\d+$/.test(s)) return s.replace(/^0+/, "") || "0";
  // Alphanumeric prefix + numeric suffix (e.g. "OC-00123") → normalize suffix
  const match = s.match(/^([A-Za-z][A-Za-z0-9-]*)(\d+)$/);
  if (match) return match[1].toUpperCase() + (match[2].replace(/^0+/, "") || "0");
  // Fallback: uppercase only
  return s.toUpperCase();
}

// ---------------------------------------------------------------------------
// syncOcCabecera — sync header table from OC_CABECERA_CSV_URL
// Expected CSV columns (flexible aliases):
//   numero_oc / nro_oc / oc / n_oc
//   fecha_oc  / fecha
//   proveedor
//   total / total_oc / monto_total / monto_oc
// ---------------------------------------------------------------------------

export async function syncOcCabecera(): Promise<{ inserted: number; skipped: boolean }> {
  const url = DATA_SOURCES.ocCabecera;
  if (!url) return { inserted: 0, skipped: true };

  const text = await fetchCsv(url);
  const rows = parseCsv(text);

  const records = rows
    .filter((r) => r.numero_oc ?? r.nro_oc ?? r.oc ?? r.n_oc)
    .map((r) => {
      const ocRaw = String(r.numero_oc ?? r.nro_oc ?? r.oc ?? r.n_oc ?? "").trim();
      const oc = normalizeOcNumber(ocRaw);
      const rawFecha = r.fecha_oc ?? r.fecha ?? "";
      const fechaOc = parseDate(rawFecha);
      const semanaOc = dateToSemanaOc(fechaOc);
      const { mesOc, anioOc } = semanaToMesAnio(semanaOc) || {
        mesOc: fechaOc.slice(0, 7), anioOc: fechaOc.slice(0, 4),
      };
      const totalCabecera = toFloat(r.total ?? r.total_oc ?? r.monto_total ?? r.monto_oc ?? "");
      return {
        oc,
        ocRaw,
        fechaOc,
        semanaOc,
        mesOc,
        anioOc,
        proveedor: clean(r.proveedor ?? ""),
        totalCabecera,
        lineasMatcheadas: 0,
        estadoMatch: "sin_detalle",
      };
    })
    .filter((r) => r.oc);

  if (records.length === 0) return { inserted: 0, skipped: false };

  await db.delete(dashOcCabeceraTable);
  const BATCH = 200;
  for (let i = 0; i < records.length; i += BATCH) {
    await db.insert(dashOcCabeceraTable).values(records.slice(i, i + BATCH));
  }
  return { inserted: records.length, skipped: false };
}

// ---------------------------------------------------------------------------
// syncOcRecepciones — sync detail table from OC_RECEPCIONES_CSV_URL
// Joins with cabecera on normalized OC number.
// Expected CSV columns (flexible aliases):
//   numero_oc / nro_oc / oc / n_oc
//   cod_modelo / codModelo / sku / codigo
//   descripcion
//   cantidad_pedida / cantidadPedida / cantidad
//   cantidad_recibida / cantidadRecibida / recibido
//   precio_unitario / precioUnitario / precio
//   marca, conservacion
// ---------------------------------------------------------------------------

export async function syncOcRecepciones(): Promise<{ inserted: number; skipped: boolean; matchStats: { matched: number; sinCabecera: number } }> {
  const url = DATA_SOURCES.ocRecepciones;
  if (!url) return { inserted: 0, skipped: true, matchStats: { matched: 0, sinCabecera: 0 } };

  const text = await fetchCsv(url);
  const rows = parseCsv(text);

  // Load current cabecera to do in-memory join
  const cabeceraRows = await db.select().from(dashOcCabeceraTable);
  const cabeceraMap = new Map(cabeceraRows.map((c) => [c.oc ?? "", c]));

  // Track how many lines match each cabecera OC
  const matchCount = new Map<string, number>();

  const records = rows
    .filter((r) => r.numero_oc ?? r.nro_oc ?? r.oc ?? r.n_oc ?? r.cod_modelo ?? r.codModelo ?? r.sku)
    .map((r) => {
      const ocRaw = String(r.numero_oc ?? r.nro_oc ?? r.oc ?? r.n_oc ?? "").trim();
      const oc = normalizeOcNumber(ocRaw);
      const cabecera = cabeceraMap.get(oc);
      const estadoMatch = cabecera ? "matched" : "sin_cabecera";

      if (cabecera) matchCount.set(oc, (matchCount.get(oc) ?? 0) + 1);

      // Inherit date/proveedor from cabecera when available; fall back to reception columns
      const fechaOc = cabecera?.fechaOc ?? parseDate(r.fecha_oc ?? r.fecha ?? "");
      const semanaOc = cabecera?.semanaOc ?? dateToSemanaOc(fechaOc);
      const { mesOc, anioOc } = semanaToMesAnio(semanaOc) || {
        mesOc: fechaOc.slice(0, 7), anioOc: fechaOc.slice(0, 4),
      };
      const proveedor = cabecera?.proveedor
        || clean(r.proveedor ?? "");

      const marca = clean(r.marca ?? "");
      const conservacion = clean(r.conservacion ?? "");
      const codModelo = clean(r.cod_modelo ?? r.codModelo ?? r.sku ?? r.codigo ?? "");
      const codModeloBase = codModelo.split(".")[0] || codModelo;
      const cantidadPedida = toInt(r.cantidad_pedida ?? r.cantidadPedida ?? r.cantidad ?? "");
      const cantidadRecibida = r.cantidad_recibida ?? r.cantidadRecibida ?? r.recibido
        ? toInt(r.cantidad_recibida ?? r.cantidadRecibida ?? r.recibido ?? "") : null;
      const precioUnitario = toFloat(r.precio_unitario ?? r.precioUnitario ?? r.precio ?? "");
      const montoEstimadoDetalle = cantidadPedida * precioUnitario;

      return {
        fechaOc,
        semanaOc,
        mesOc,
        anioOc,
        oc,
        ocRaw,
        proveedor,
        marcaNormalizada: normalizarEtiqueta(marca),
        conservacionNormalizada: normalizarEtiqueta(conservacion),
        descripcion: clean(r.descripcion ?? ""),
        codModelo,
        codModeloBase,
        cantidadPedida,
        cantidadRecibida,
        precioUnitario,
        montoEstimadoDetalle,
        montoOcCabecera: cabecera?.totalCabecera ?? null,
        estadoMatch,
      };
    });

  const matched = records.filter((r) => r.estadoMatch === "matched").length;
  const sinCabecera = records.filter((r) => r.estadoMatch === "sin_cabecera").length;

  if (records.length === 0) return { inserted: 0, skipped: false, matchStats: { matched, sinCabecera } };

  await db.delete(dashOcDetalleTable);
  const BATCH = 200;
  for (let i = 0; i < records.length; i += BATCH) {
    await db.insert(dashOcDetalleTable).values(records.slice(i, i + BATCH));
  }

  // Update lineasMatcheadas + estadoMatch in cabecera
  for (const [oc, count] of matchCount.entries()) {
    await db
      .update(dashOcCabeceraTable)
      .set({ lineasMatcheadas: count, estadoMatch: "matched" })
      .where(eq(dashOcCabeceraTable.oc, oc));
  }

  return { inserted: records.length, skipped: false, matchStats: { matched, sinCabecera } };
}

// ---------------------------------------------------------------------------
// syncOcSeguimiento — consolidated single-source sync from fact_seguimiento_oc
// Pre-joined by Apps Script. Columns are already computed.
// Expected columns:
//   fecha_oc, semana_oc, anio_oc, mes_oc, proveedor, marca_normalizada,
//   conservacion, oc, cod_modelo, descripcion, cantidad_pedida, precio_unitario,
//   monto_estimado_detalle, monto_total_cabecera, cantidad_recibida,
//   estado_match, gap_monto, flag_diferencia_monto
// ---------------------------------------------------------------------------

export async function syncOcSeguimiento(): Promise<{ inserted: number; skipped: boolean }> {
  const url = DATA_SOURCES.ocSeguimiento;
  if (!url) return { inserted: 0, skipped: true };

  const rawText = await fetchCsv(url);
  const rows = parseCsv(rawText);

  if (rows.length === 0) return { inserted: 0, skipped: false };

  // ---------------------------------------------------------------------------
  // Build detalle records — columns come pre-computed from Apps Script
  // ---------------------------------------------------------------------------

  const detalleRecords = rows
    .filter((r) => r.oc || r.cod_modelo || r.proveedor)
    .map((r) => {
      const codModelo     = clean(r.cod_modelo     ?? "");
      const codModeloBase = codModelo.split(".")[0] || codModelo;

      // Dates come pre-computed; fall back to derivation if blank
      const fechaOcRaw  = r.fecha_oc  ?? r.fecha ?? "";
      const fechaOc     = fechaOcRaw.match(/^\d{4}-\d{2}-\d{2}$/) ? fechaOcRaw : parseDate(fechaOcRaw);
      const semanaOc    = r.semana_oc && r.semana_oc.trim() ? r.semana_oc.trim()  : dateToSemanaOc(fechaOc);
      const mesOc       = r.mes_oc    && r.mes_oc.trim()    ? r.mes_oc.trim()     : fechaOc.slice(0, 7);
      const anioOc      = r.anio_oc   && r.anio_oc.trim()   ? r.anio_oc.trim()    : fechaOc.slice(0, 4);

      // marca_normalizada comes from Apps Script — no second normalization
      const marcaNormalizada         = clean(r.marca_normalizada ?? r.marca ?? "");
      const conservacionNormalizada  = clean(r.conservacion      ?? "");

      const cantidadPedida       = toInt(r.cantidad_pedida           ?? "");
      const cantidadRecibida     = r.cantidad_recibida && r.cantidad_recibida.trim()
                                    ? toInt(r.cantidad_recibida)
                                    : null;
      const precioUnitario       = toFloat(r.precio_unitario         ?? "");

      // Use pre-computed values from Apps Script; derive only as fallback
      const montoEstimadoDetalle = r.monto_estimado_detalle && r.monto_estimado_detalle.trim()
                                    ? toFloat(r.monto_estimado_detalle)
                                    : cantidadPedida * precioUnitario;
      const montoOcCabecera      = r.monto_total_cabecera && r.monto_total_cabecera.trim()
                                    ? toFloat(r.monto_total_cabecera)
                                    : null;

      const estadoMatch = clean(r.estado_match ?? "matched");
      const oc          = normalizeOcNumber(r.oc ?? "");
      const ocRaw       = clean(r.oc ?? "");

      return {
        fechaOc,
        semanaOc,
        mesOc,
        anioOc,
        oc,
        ocRaw,
        proveedor:             clean(r.proveedor ?? ""),
        marcaNormalizada,
        conservacionNormalizada,
        descripcion:           clean(r.descripcion ?? ""),
        codModelo,
        codModeloBase,
        cantidadPedida,
        cantidadRecibida,
        precioUnitario,
        montoEstimadoDetalle,
        montoOcCabecera,
        estadoMatch,
      };
    });

  // ---------------------------------------------------------------------------
  // Derive cabecera records — one row per distinct normalized OC
  // ---------------------------------------------------------------------------

  const cabeceraMap = new Map<string, {
    oc: string; ocRaw: string; fechaOc: string; semanaOc: string;
    mesOc: string; anioOc: string; proveedor: string;
    totalCabecera: number; lineas: number; estadoMatch: string;
  }>();

  for (const r of detalleRecords) {
    if (!r.oc) continue;
    if (!cabeceraMap.has(r.oc)) {
      cabeceraMap.set(r.oc, {
        oc: r.oc,
        ocRaw: r.ocRaw,
        fechaOc: r.fechaOc,
        semanaOc: r.semanaOc,
        mesOc: r.mesOc,
        anioOc: r.anioOc,
        proveedor: r.proveedor,
        totalCabecera: r.montoOcCabecera ?? 0,
        lineas: 0,
        estadoMatch: r.estadoMatch === "matched" ? "matched" : "sin_detalle",
      });
    }
    cabeceraMap.get(r.oc)!.lineas += 1;
  }

  const cabeceraRecords = [...cabeceraMap.values()].map((c) => ({
    oc: c.oc,
    ocRaw: c.ocRaw,
    fechaOc: c.fechaOc,
    semanaOc: c.semanaOc,
    mesOc: c.mesOc,
    anioOc: c.anioOc,
    proveedor: c.proveedor,
    totalCabecera: c.totalCabecera,
    lineasMatcheadas: c.lineas,
    estadoMatch: c.estadoMatch,
  }));

  // ---------------------------------------------------------------------------
  // Persist: clear and re-insert both tables
  // ---------------------------------------------------------------------------

  await Promise.all([
    db.delete(dashOcDetalleTable),
    db.delete(dashOcCabeceraTable),
  ]);

  const BATCH = 200;

  for (let i = 0; i < detalleRecords.length; i += BATCH) {
    await db.insert(dashOcDetalleTable).values(detalleRecords.slice(i, i + BATCH));
  }
  for (let i = 0; i < cabeceraRecords.length; i += BATCH) {
    await db.insert(dashOcCabeceraTable).values(cabeceraRecords.slice(i, i + BATCH));
  }

  return { inserted: detalleRecords.length, skipped: false };
}

// ---------------------------------------------------------------------------
// Sync: OCs pendientes vencidas (pre-modeled by Apps Script)
// ---------------------------------------------------------------------------

export async function syncOcPendientesVencidas(): Promise<{ inserted: number; skipped: boolean }> {
  const url = DATA_SOURCES.ocPendientesVencidas;
  if (!url) return { inserted: 0, skipped: true };

  const text  = await fetchCsv(url);
  const rows  = parseCsv(text);
  if (rows.length === 0) return { inserted: 0, skipped: false };

  const toNum = (val: string | undefined): number => {
    if (!val || val.trim() === "") return 0;
    const n = parseFloat(val.replace(/[^\d.-]/g, ""));
    return isNaN(n) ? 0 : n;
  };

  const toInt = (val: string | undefined): number => {
    if (!val || val.trim() === "") return 0;
    const n = parseInt(val.replace(/[^\d.-]/g, ""), 10);
    return isNaN(n) ? 0 : n;
  };

  const records = rows.map((r) => ({
    oc:                   clean(r["oc"]),
    proveedor:            clean(r["proveedor"]),
    marca:                clean(r["marca"]),
    fechaOc:              clean(r["fecha_oc"]),
    fechaEntrega:         clean(r["fecha_entrega"]),
    diasVencida:          toInt(r["dias_vencida"]),
    cantidadPedidaTotal:  toNum(r["cantidad_pedida_total"]),
    cantidadRecibidaTotal:toNum(r["cantidad_recibida_total"]),
    pendienteUnidades:    toNum(r["pendiente_unidades"]),
    estadoPendiente:      clean(r["estado_pendiente"]),
    flagVencida:          clean(r["flag_vencida"]),
    montoTotalCabecera:   toNum(r["monto_total_cabecera"]),
  }));

  await db.delete(dashOcPendientesVencidasTable);

  const BATCH = 200;
  for (let i = 0; i < records.length; i += BATCH) {
    await db.insert(dashOcPendientesVencidasTable).values(records.slice(i, i + BATCH));
  }

  return { inserted: records.length, skipped: false };
}

export async function syncFactPlanAccion(): Promise<{ inserted: number; skipped: boolean }> {
  const url = DATA_SOURCES.factPlanAccion;
  if (!url) return { inserted: 0, skipped: true };

  const text = await fetchCsv(url);
  const rows = parseCsv(text);
  if (rows.length === 0) return { inserted: 0, skipped: false };

  const toNum = (val: string | undefined): number => {
    if (!val || val.trim() === "") return 0;
    const n = parseFloat(val.replace(/[^\d.-]/g, ""));
    return isNaN(n) ? 0 : n;
  };

  const toIntVal = (val: string | undefined): number => {
    if (!val || val.trim() === "") return 0;
    const n = parseInt(val.replace(/[^\d.-]/g, ""), 10);
    return isNaN(n) ? 0 : n;
  };

  const records = rows.map((r) => ({
    proveedor:           clean(r["proveedor"]),
    codModelo:           clean(r["cod_modelo"]),
    descripcion:         clean(r["descripcion"]),
    categoria:           clean(r["categoria"]),
    ventaSemanal:        toNum(r["venta_semanal"]),
    leadTimeDias:        toIntVal(r["lead_time_dias"]),
    stockSeguridad:      toNum(r["stock_seguridad"]),
    stockMaximo:         toNum(r["stock_maximo"]),
    cantidadPendienteOc: toNum(r["cantidad_pendiente_oc"]),
    cantidadAPedir:      toNum(r["cantidad_a_pedir"]),
    accionSugerida:      clean(r["accion_sugerida"]),
    diasDemora:          r["dias_demora"] !== undefined && r["dias_demora"].trim() !== "" ? toIntVal(r["dias_demora"]) : null,
  }));

  await db.delete(factPlanAccionTable);

  const BATCH = 200;
  for (let i = 0; i < records.length; i += BATCH) {
    await db.insert(factPlanAccionTable).values(records.slice(i, i + BATCH));
  }

  return { inserted: records.length, skipped: false };
}

// ---------------------------------------------------------------------------
// Sync: Catálogo activo (optional) — proveedor, articulos_activos
// CSV columns: proveedor (optional), articulos_activos
// ---------------------------------------------------------------------------

export async function syncFactCatalogo(): Promise<{ inserted: number; skipped: boolean }> {
  const url = DATA_SOURCES.factCatalogo;
  if (!url) return { inserted: 0, skipped: true };

  const text = await fetchCsv(url);
  const rows = parseCsv(text);
  if (rows.length === 0) return { inserted: 0, skipped: false };

  const toIntVal = (val: string | undefined): number => {
    if (!val || val.trim() === "") return 0;
    const n = parseInt(val.replace(/[^\d.-]/g, ""), 10);
    return isNaN(n) ? 0 : n;
  };

  const records = rows
    .filter((r) => r["articulos_activos"] !== undefined)
    .map((r) => ({
      proveedor: clean(r["proveedor"] ?? ""),
      categoria: clean(r["categoria"] ?? ""),
      articulosActivos: toIntVal(r["articulos_activos"]),
    }));

  if (records.length === 0) return { inserted: 0, skipped: false };

  await db.delete(factCatalogoTable);
  const BATCH = 200;
  for (let i = 0; i < records.length; i += BATCH) {
    await db.insert(factCatalogoTable).values(records.slice(i, i + BATCH));
  }
  return { inserted: records.length, skipped: false };
}

export let lastSyncAt: string | null = null;

export async function syncAll(): Promise<{
  semanalProveedor: { inserted: number };
  marcaConserva: { inserted: number };
  sku: { inserted: number };
  ocSeguimiento: { inserted: number; skipped: boolean };
  ocPendientesVencidas: { inserted: number; skipped: boolean };
  factPlanAccion: { inserted: number; skipped: boolean };
  factCatalogo: { inserted: number; skipped: boolean };
  syncedAt: string;
}> {
  const [semanalProveedor, marcaConserva, sku, ocSeguimiento, ocPendientesVencidas, factPlanAccion, factCatalogo] = await Promise.all([
    syncSemanalProveedor(),
    syncMarcaConserva(),
    syncSku(),
    // Consolidated source takes priority; falls back to two-source if not configured
    DATA_SOURCES.ocSeguimiento ? syncOcSeguimiento() : syncOcCabecera().then(async () => {
      const r = await syncOcRecepciones();
      return { inserted: r.inserted, skipped: r.skipped };
    }),
    syncOcPendientesVencidas(),
    syncFactPlanAccion(),
    syncFactCatalogo(),
  ]);

  const syncedAt = new Date().toISOString();
  lastSyncAt = syncedAt;

  return {
    semanalProveedor,
    marcaConserva,
    sku,
    ocSeguimiento,
    ocPendientesVencidas,
    factPlanAccion,
    factCatalogo,
    syncedAt,
  };
}
