import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  dashSemanalProveedorTable,
  dashMarcaConservaTable,
  dashSkuTable,
  dashOcCabeceraTable,
  dashOcDetalleTable,
} from "@workspace/db";
import {
  GetDashboardSummaryResponse,
  GetDashboardSummaryQueryParams,
  GetTrendDataQueryParams,
  GetTrendDataResponse,
  GetWeeklyDataQueryParams,
  GetWeeklyDataResponse,
  GetMarcaConservaDataQueryParams,
  GetMarcaConservaDataResponse,
  GetSkuDataQueryParams,
  GetSkuDataResponse,
  GetFilterOptionsResponse,
  GetMetadataResponse,
  GetSkuWeeklyDataQueryParams,
  GetSkuWeeklyDataResponse,
} from "@workspace/api-zod";
import { and, eq, gte, lte, inArray, max, sum } from "drizzle-orm";
import { lastSyncAt } from "../services/sheetsSync";

const router: IRouter = Router();

// ---------------------------------------------------------------------------
// Cross-filter helper: given marca/conservacion, return matching proveedor Set
// ---------------------------------------------------------------------------

async function getMarcaProveedorSet(
  marca?: string,
  conservacion?: string
): Promise<Set<string> | null> {
  if (!marca && !conservacion) return null;
  const conds = [];
  if (marca) conds.push(eq(dashMarcaConservaTable.marcaNormalizada, marca));
  if (conservacion) conds.push(eq(dashMarcaConservaTable.conservacionNormalizada, conservacion));
  const rows = await db
    .selectDistinct({ proveedor: dashMarcaConservaTable.proveedor })
    .from(dashMarcaConservaTable)
    .where(and(...conds));
  return new Set(rows.map((r) => r.proveedor).filter(Boolean));
}

// ---------------------------------------------------------------------------
// Period helpers
// ---------------------------------------------------------------------------

function parseIsoWeek(semana: string): { year: number; week: number } {
  const m = semana.match(/^(\d{4})-W(\d{2})$/);
  if (!m) return { year: 0, week: 0 };
  return { year: parseInt(m[1]), week: parseInt(m[2]) };
}

function weekDiff(a: { year: number; week: number }, b: { year: number; week: number }): number {
  return (b.year - a.year) * 52 + (b.week - a.week);
}

function addWeeks(semana: string, delta: number): string {
  const { year, week } = parseIsoWeek(semana);
  if (!year) return semana;
  let totalWeeks = week + delta;
  let y = year;
  while (totalWeeks <= 0) { y--; totalWeeks += 52; }
  while (totalWeeks > 52) { y++; totalWeeks -= 52; }
  return `${y}-W${totalWeeks.toString().padStart(2, "0")}`;
}

function shiftPeriodBack(semanaFrom: string, semanaTo: string) {
  const weeksFrom = parseIsoWeek(semanaFrom);
  const weeksTo = parseIsoWeek(semanaTo);
  const diff = weekDiff(weeksFrom, weeksTo) + 1;
  return { from: addWeeks(semanaFrom, -diff), to: addWeeks(semanaTo, -diff) };
}

function aggregatePeriod(rows: typeof dashSemanalProveedorTable.$inferSelect[]) {
  const pedidas = rows.reduce((s, r) => s + r.unidadesPedidas, 0);
  const recibidas = rows.reduce((s, r) => s + r.unidadesRecibidas, 0);
  const rechazadas = rows.reduce((s, r) => s + r.unidadesRechazadas, 0);
  const fillRate = pedidas > 0 ? recibidas / pedidas : 0;
  const proveedores = new Set(rows.map((r) => r.proveedor));
  const criticos = [...proveedores].filter((p) => {
    const provRows = rows.filter((r) => r.proveedor === p);
    const ped = provRows.reduce((s, r) => s + r.unidadesPedidas, 0);
    const rec = provRows.reduce((s, r) => s + r.unidadesRecibidas, 0);
    return ped > 0 && rec / ped < 0.75;
  });
  return { pedidas, recibidas, rechazadas, fillRate, proveedoresActivos: proveedores.size, criticos: criticos.length };
}

// ---------------------------------------------------------------------------
// GET /dashboard/summary
// ---------------------------------------------------------------------------

router.get("/dashboard/summary", async (req, res): Promise<void> => {
  const parsed = GetDashboardSummaryQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { semana_from, semana_to, comparison_mode, proveedor, marca, conservacion } = parsed.data;

  const allRows = await db.select().from(dashSemanalProveedorTable);
  if (allRows.length === 0) {
    res.json(GetDashboardSummaryResponse.parse({
      fillRateTotal: 0, fillRateComparativo: null, deltaAbsoluto: null, deltaPct: null,
      unidadesPedidas: 0, unidadesRecibidas: 0, unidadesRechazadas: 0,
      proveedoresActivos: 0, codigosModeloActivos: 0, proveedoresCriticos: 0,
      ultimaSemana: "", periodoFrom: "", periodoTo: "", comparisonMode: comparison_mode ?? "none",
    }));
    return;
  }

  const semanas = [...new Set(allRows.map((r) => r.semana))].sort();
  const from = semana_from || semanas[0];
  const to = semana_to || semanas[semanas.length - 1];
  const ultimaSemana = semanas[semanas.length - 1];

  // Cross-filter by marca/conservacion
  const marcaSet = await getMarcaProveedorSet(marca, conservacion);

  let currentRows = allRows.filter((r) => r.semana >= from && r.semana <= to);
  if (proveedor) currentRows = currentRows.filter((r) => r.proveedor === proveedor);
  if (marcaSet) currentRows = currentRows.filter((r) => marcaSet.has(r.proveedor));

  const { pedidas, recibidas, rechazadas, fillRate, proveedoresActivos, criticos } = aggregatePeriod(currentRows);

  const skuRows = await db.selectDistinct({ sku: dashSkuTable.sku }).from(dashSkuTable);
  const codigosModeloActivos = skuRows.length;

  let fillRateComparativo: number | null = null;
  let deltaAbsoluto: number | null = null;
  let deltaPct: number | null = null;

  if (comparison_mode === "previous_period") {
    const prevPeriod = shiftPeriodBack(from, to);
    let prevRows = allRows.filter((r) => r.semana >= prevPeriod.from && r.semana <= prevPeriod.to);
    if (proveedor) prevRows = prevRows.filter((r) => r.proveedor === proveedor);
    if (marcaSet) prevRows = prevRows.filter((r) => marcaSet.has(r.proveedor));
    const prevAgg = aggregatePeriod(prevRows);
    if (prevAgg.pedidas > 0) {
      fillRateComparativo = prevAgg.fillRate;
      deltaAbsoluto = fillRate - fillRateComparativo;
      deltaPct = fillRateComparativo !== 0 ? deltaAbsoluto / fillRateComparativo : null;
    }
  }

  res.json(GetDashboardSummaryResponse.parse({
    fillRateTotal: fillRate, fillRateComparativo, deltaAbsoluto, deltaPct,
    unidadesPedidas: pedidas, unidadesRecibidas: recibidas, unidadesRechazadas: rechazadas,
    proveedoresActivos, codigosModeloActivos, proveedoresCriticos: criticos,
    ultimaSemana, periodoFrom: from, periodoTo: to, comparisonMode: comparison_mode ?? "none",
  }));
});

// ---------------------------------------------------------------------------
// GET /dashboard/trend
// ---------------------------------------------------------------------------

router.get("/dashboard/trend", async (req, res): Promise<void> => {
  const parsed = GetTrendDataQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { semana_from, semana_to, granularity, proveedor, marca, conservacion } = parsed.data;

  // Cross-filter
  const marcaSet = await getMarcaProveedorSet(marca, conservacion);

  const conds = [];
  if (semana_from) conds.push(gte(dashSemanalProveedorTable.semana, semana_from));
  if (semana_to) conds.push(lte(dashSemanalProveedorTable.semana, semana_to));
  if (proveedor) conds.push(eq(dashSemanalProveedorTable.proveedor, proveedor));
  if (marcaSet && marcaSet.size > 0) {
    conds.push(inArray(dashSemanalProveedorTable.proveedor, [...marcaSet]));
  }

  const rows = conds.length > 0
    ? await db.select().from(dashSemanalProveedorTable).where(and(...conds))
    : await db.select().from(dashSemanalProveedorTable);

  // Group by granularity
  const grouped: Record<string, { pedidas: number; recibidas: number }> = {};
  for (const r of rows) {
    let key: string;
    if (granularity === "year") key = r.anioOc || r.semana.slice(0, 4);
    else if (granularity === "month") key = r.mesOc || `${r.semana.slice(0, 4)}-${r.semana.slice(6)}`;
    else key = r.semana;

    if (!grouped[key]) grouped[key] = { pedidas: 0, recibidas: 0 };
    grouped[key].pedidas += r.unidadesPedidas;
    grouped[key].recibidas += r.unidadesRecibidas;
  }

  const trendData = Object.entries(grouped)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([periodo, s]) => ({
      periodo,
      unidadesPedidas: s.pedidas,
      unidadesRecibidas: s.recibidas,
      fillRate: s.pedidas > 0 ? s.recibidas / s.pedidas : 0,
    }));

  res.json(GetTrendDataResponse.parse(trendData));
});

// ---------------------------------------------------------------------------
// GET /dashboard/weekly
// ---------------------------------------------------------------------------

router.get("/dashboard/weekly", async (req, res): Promise<void> => {
  const parsed = GetWeeklyDataQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { proveedor, semana, semana_from, semana_to, marca, conservacion } = parsed.data;

  // Cross-filter
  const marcaSet = await getMarcaProveedorSet(marca, conservacion);

  const conditions = [];
  if (proveedor) conditions.push(eq(dashSemanalProveedorTable.proveedor, proveedor));
  if (semana) conditions.push(eq(dashSemanalProveedorTable.semana, semana));
  if (semana_from) conditions.push(gte(dashSemanalProveedorTable.semana, semana_from));
  if (semana_to) conditions.push(lte(dashSemanalProveedorTable.semana, semana_to));
  if (marcaSet && marcaSet.size > 0) {
    conditions.push(inArray(dashSemanalProveedorTable.proveedor, [...marcaSet]));
  }

  const rows = conditions.length > 0
    ? await db.select().from(dashSemanalProveedorTable).where(and(...conditions)).orderBy(dashSemanalProveedorTable.semana)
    : await db.select().from(dashSemanalProveedorTable).orderBy(dashSemanalProveedorTable.semana);

  res.json(GetWeeklyDataResponse.parse(rows.map((r) => ({
    semana: r.semana, proveedor: r.proveedor,
    unidadesPedidas: r.unidadesPedidas, unidadesRecibidas: r.unidadesRecibidas,
    unidadesRechazadas: r.unidadesRechazadas, fillRate: r.fillRate,
  }))));
});

// ---------------------------------------------------------------------------
// GET /dashboard/marca-conserva
// ---------------------------------------------------------------------------

router.get("/dashboard/marca-conserva", async (req, res): Promise<void> => {
  const parsed = GetMarcaConservaDataQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { proveedor, marca, conservacion } = parsed.data;

  const conditions = [];
  if (proveedor) conditions.push(eq(dashMarcaConservaTable.proveedor, proveedor));
  if (marca) conditions.push(eq(dashMarcaConservaTable.marcaNormalizada, marca));
  if (conservacion) conditions.push(eq(dashMarcaConservaTable.conservacionNormalizada, conservacion));

  const rows = conditions.length > 0
    ? await db.select().from(dashMarcaConservaTable).where(and(...conditions))
    : await db.select().from(dashMarcaConservaTable);

  res.json(GetMarcaConservaDataResponse.parse(rows.map((r) => ({
    proveedor: r.proveedor, marca: r.marca, marcaNormalizada: r.marcaNormalizada,
    conservacion: r.conservacion, conservacionNormalizada: r.conservacionNormalizada,
    unidadesPedidas: r.unidadesPedidas, unidadesRecibidas: r.unidadesRecibidas, fillRate: r.fillRate,
  }))));
});

// ---------------------------------------------------------------------------
// GET /dashboard/sku
// ---------------------------------------------------------------------------

router.get("/dashboard/sku", async (req, res): Promise<void> => {
  const parsed = GetSkuDataQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { proveedor, marca, conservacion } = parsed.data;

  const conditions = [];
  if (proveedor) conditions.push(eq(dashSkuTable.proveedor, proveedor));
  if (marca) conditions.push(eq(dashSkuTable.marcaNormalizada, marca));
  if (conservacion) conditions.push(eq(dashSkuTable.conservacionNormalizada, conservacion));

  const rows = conditions.length > 0
    ? await db.select().from(dashSkuTable).where(and(...conditions)).orderBy(dashSkuTable.fillRate)
    : await db.select().from(dashSkuTable).orderBy(dashSkuTable.fillRate);

  res.json(GetSkuDataResponse.parse(rows.map((r) => ({
    proveedor: r.proveedor, codModelo: r.sku, descripcion: r.descripcion,
    marcaNormalizada: r.marcaNormalizada, conservacionNormalizada: r.conservacionNormalizada,
    unidadesPedidas: r.unidadesPedidas, unidadesRecibidas: r.unidadesRecibidas, fillRate: r.fillRate,
  }))));
});

// ---------------------------------------------------------------------------
// GET /dashboard/filters
// ---------------------------------------------------------------------------

router.get("/dashboard/filters", async (req, res): Promise<void> => {
  const [semanalRows, marcaRows] = await Promise.all([
    db.selectDistinct({
      proveedor: dashSemanalProveedorTable.proveedor,
      semana: dashSemanalProveedorTable.semana,
      mesOc: dashSemanalProveedorTable.mesOc,
      anioOc: dashSemanalProveedorTable.anioOc,
    }).from(dashSemanalProveedorTable),
    db.selectDistinct({
      marcaNormalizada: dashMarcaConservaTable.marcaNormalizada,
      conservacionNormalizada: dashMarcaConservaTable.conservacionNormalizada,
    }).from(dashMarcaConservaTable),
  ]);

  const proveedores = [...new Set(semanalRows.map((r) => r.proveedor).filter(Boolean))].sort();
  const semanas = [...new Set(semanalRows.map((r) => r.semana).filter(Boolean))].sort();
  const meses = [...new Set(semanalRows.map((r) => r.mesOc).filter(Boolean))].sort();
  const anios = [...new Set(semanalRows.map((r) => r.anioOc).filter(Boolean))].sort();
  const marcas = [...new Set(marcaRows.map((r) => r.marcaNormalizada).filter(Boolean))].sort();
  const conservaciones = [...new Set(marcaRows.map((r) => r.conservacionNormalizada).filter(Boolean))].sort();

  res.json(GetFilterOptionsResponse.parse({ proveedores, semanas, meses, anios, marcas, conservaciones }));
});

// ---------------------------------------------------------------------------
// GET /dashboard/sku-weekly  — weekly fill rate for one specific cod_modelo_base
// ---------------------------------------------------------------------------

router.get("/dashboard/sku-weekly", async (req, res): Promise<void> => {
  const parsed = GetSkuWeeklyDataQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { cod_modelo_base, semana_from, semana_to } = parsed.data;

  const conditions = [eq(dashOcDetalleTable.codModeloBase, cod_modelo_base)];
  if (semana_from) conditions.push(gte(dashOcDetalleTable.semanaOc, semana_from));
  if (semana_to) conditions.push(lte(dashOcDetalleTable.semanaOc, semana_to));

  const rows = await db
    .select({
      semana: dashOcDetalleTable.semanaOc,
      unidadesPedidas: sum(dashOcDetalleTable.cantidadPedida),
      unidadesRecibidas: sum(dashOcDetalleTable.cantidadRecibida),
    })
    .from(dashOcDetalleTable)
    .where(and(...conditions))
    .groupBy(dashOcDetalleTable.semanaOc)
    .orderBy(dashOcDetalleTable.semanaOc);

  const result = rows
    .filter((r) => r.semana)
    .map((r) => {
      const pedidas = Number(r.unidadesPedidas ?? 0);
      const recibidas = Number(r.unidadesRecibidas ?? 0);
      return {
        semana: r.semana!,
        unidadesPedidas: pedidas,
        unidadesRecibidas: recibidas,
        fillRate: pedidas > 0 ? recibidas / pedidas : 0,
      };
    });

  res.json(GetSkuWeeklyDataResponse.parse(result));
});

// ---------------------------------------------------------------------------
// GET /dashboard/metadata
// ---------------------------------------------------------------------------

router.get("/dashboard/metadata", async (req, res): Promise<void> => {
  const [detalleRow, ocRow] = await Promise.all([
    db.select({ maxFechaOc: max(dashOcDetalleTable.fechaOc) }).from(dashOcDetalleTable),
    db.select({ maxFechaOc: max(dashOcCabeceraTable.fechaOc) }).from(dashOcCabeceraTable),
  ]);

  const lastFechaRecepcion = detalleRow[0]?.maxFechaOc ?? null;
  const lastFechaOc = ocRow[0]?.maxFechaOc ?? null;

  res.json(GetMetadataResponse.parse({ lastSyncAt, lastFechaRecepcion, lastFechaOc }));
});

// ---------------------------------------------------------------------------
// POST /dashboard/sync
// ---------------------------------------------------------------------------

export default router;
