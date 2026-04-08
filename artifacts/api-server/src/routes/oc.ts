import { Router, type IRouter } from "express";
import { db, dashOcDetalleTable } from "@workspace/db";
import {
  GetOcSummaryQueryParams,
  GetOcSummaryResponse,
  GetOcTrendQueryParams,
  GetOcTrendResponse,
  GetOcTableQueryParams,
  GetOcTableResponse,
  GetOcFiltersResponse,
} from "@workspace/api-zod";
import { and, eq, gte, lte } from "drizzle-orm";

const router: IRouter = Router();

// ---------------------------------------------------------------------------
// Date/period helpers
// ---------------------------------------------------------------------------

function diffDays(from: string, to: string): number {
  return Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86400000);
}

function addDays(date: string, days: number): string {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function addYears(date: string, delta: number): string {
  const d = new Date(date);
  d.setUTCFullYear(d.getUTCFullYear() + delta);
  return d.toISOString().slice(0, 10);
}

function buildComparisonPeriod(from: string, to: string, mode: string): { from: string; to: string } | null {
  if (mode === "none" || !from || !to) return null;
  if (mode === "same_period_last_year") {
    return { from: addYears(from, -1), to: addYears(to, -1) };
  }
  // previous_period: shift back by the same number of days
  const span = diffDays(from, to) + 1;
  return { from: addDays(from, -span), to: addDays(to, -span) };
}

// ---------------------------------------------------------------------------
// Aggregation helpers
// ---------------------------------------------------------------------------

type OcRow = typeof dashOcDetalleTable.$inferSelect;

function applyFilters(
  rows: OcRow[],
  { dateFrom, dateTo, proveedor, marca, conservacion, codModelo }: {
    dateFrom?: string; dateTo?: string; proveedor?: string;
    marca?: string; conservacion?: string; codModelo?: string;
  }
): OcRow[] {
  return rows.filter((r) => {
    if (dateFrom && r.fechaOc && r.fechaOc < dateFrom) return false;
    if (dateTo && r.fechaOc && r.fechaOc > dateTo) return false;
    if (proveedor && r.proveedor !== proveedor) return false;
    if (marca && r.marcaNormalizada !== marca) return false;
    if (conservacion && r.conservacionNormalizada !== conservacion) return false;
    if (codModelo && r.codModelo !== codModelo) return false;
    return true;
  });
}

function aggregateRows(rows: OcRow[]) {
  return {
    unidadesPedidas: rows.reduce((s, r) => s + (r.cantidadPedida ?? 0), 0),
    montoPedido: rows.reduce((s, r) => s + (r.montoPedido ?? 0), 0),
    proveedores: new Set(rows.map((r) => r.proveedor).filter(Boolean)),
    ocs: new Set(rows.map((r) => r.oc).filter(Boolean)),
    codModelos: new Set(rows.map((r) => r.codModeloBase ?? r.codModelo).filter(Boolean)),
  };
}

function periodKey(row: OcRow, granularity: string): string {
  if (granularity === "day") return row.fechaOc ?? "";
  if (granularity === "week") return row.semanaOc ?? "";
  if (granularity === "month") return row.mesOc ?? "";
  return row.anioOc ?? "";
}

function dimensionKey(row: OcRow, groupBy: string): string {
  if (groupBy === "marca") return row.marcaNormalizada ?? "";
  if (groupBy === "oc") return row.oc ?? "";
  if (groupBy === "cod_modelo") return row.codModeloBase ?? row.codModelo ?? "";
  return row.proveedor ?? "";
}

// ---------------------------------------------------------------------------
// GET /oc/summary
// ---------------------------------------------------------------------------

router.get("/oc/summary", async (req, res): Promise<void> => {
  const parsed = GetOcSummaryQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { date_from, date_to, comparison_mode, proveedor, marca, conservacion, cod_modelo } = parsed.data;
  const filterArgs = { dateFrom: date_from, dateTo: date_to, proveedor, marca, conservacion, codModelo: cod_modelo };

  const allRows = await db.select().from(dashOcDetalleTable);

  if (allRows.length === 0) {
    res.json(GetOcSummaryResponse.parse({
      unidadesPedidas: 0, montoPedido: 0,
      unidadesPedidasComp: null, montoPedidoComp: null,
      deltaUnidades: null, deltaMonto: null,
      deltaUnidadesPct: null, deltaMontoPct: null,
      proveedoresConOc: 0, ocsEmitidas: 0, codigosModeloPedidos: 0,
      periodoFrom: date_from ?? "", periodoTo: date_to ?? "",
      comparisonMode: comparison_mode ?? "none", hasData: false,
    }));
    return;
  }

  const currentRows = applyFilters(allRows, filterArgs);
  const curr = aggregateRows(currentRows);

  let unidadesPedidasComp: number | null = null;
  let montoPedidoComp: number | null = null;
  let deltaUnidades: number | null = null;
  let deltaMonto: number | null = null;
  let deltaUnidadesPct: number | null = null;
  let deltaMontoPct: number | null = null;

  const compPeriod = buildComparisonPeriod(date_from ?? "", date_to ?? "", comparison_mode ?? "none");
  if (compPeriod) {
    const compRows = applyFilters(allRows, { ...filterArgs, dateFrom: compPeriod.from, dateTo: compPeriod.to });
    const comp = aggregateRows(compRows);
    if (comp.unidadesPedidas > 0 || comp.montoPedido > 0) {
      unidadesPedidasComp = comp.unidadesPedidas;
      montoPedidoComp = comp.montoPedido;
      deltaUnidades = curr.unidadesPedidas - comp.unidadesPedidas;
      deltaMonto = curr.montoPedido - comp.montoPedido;
      deltaUnidadesPct = comp.unidadesPedidas > 0 ? deltaUnidades / comp.unidadesPedidas : null;
      deltaMontoPct = comp.montoPedido > 0 ? deltaMonto / comp.montoPedido : null;
    }
  }

  // Determine effective period
  const allDates = allRows.map((r) => r.fechaOc).filter(Boolean).sort() as string[];
  const periodoFrom = date_from || allDates[0] || "";
  const periodoTo = date_to || allDates[allDates.length - 1] || "";

  res.json(GetOcSummaryResponse.parse({
    unidadesPedidas: curr.unidadesPedidas,
    montoPedido: curr.montoPedido,
    unidadesPedidasComp,
    montoPedidoComp,
    deltaUnidades,
    deltaMonto,
    deltaUnidadesPct,
    deltaMontoPct,
    proveedoresConOc: curr.proveedores.size,
    ocsEmitidas: curr.ocs.size,
    codigosModeloPedidos: curr.codModelos.size,
    periodoFrom,
    periodoTo,
    comparisonMode: comparison_mode ?? "none",
    hasData: true,
  }));
});

// ---------------------------------------------------------------------------
// GET /oc/trend
// ---------------------------------------------------------------------------

router.get("/oc/trend", async (req, res): Promise<void> => {
  const parsed = GetOcTrendQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { date_from, date_to, granularity = "week", comparison_mode, proveedor, marca, conservacion, cod_modelo } = parsed.data;
  const filterArgs = { dateFrom: date_from, dateTo: date_to, proveedor, marca, conservacion, codModelo: cod_modelo };

  const allRows = await db.select().from(dashOcDetalleTable);
  const currentRows = applyFilters(allRows, filterArgs);

  // Build comparison rows if needed
  const compPeriod = buildComparisonPeriod(date_from ?? "", date_to ?? "", comparison_mode ?? "none");
  let compMap: Map<string, { unidadesPedidas: number; montoPedido: number }> = new Map();

  if (compPeriod) {
    const compRows = applyFilters(allRows, { ...filterArgs, dateFrom: compPeriod.from, dateTo: compPeriod.to });
    const compGrouped: Record<string, { u: number; m: number }> = {};
    for (const r of compRows) {
      const key = periodKey(r, granularity ?? "week");
      if (!compGrouped[key]) compGrouped[key] = { u: 0, m: 0 };
      compGrouped[key].u += r.cantidadPedida ?? 0;
      compGrouped[key].m += r.montoPedido ?? 0;
    }
    compMap = new Map(Object.entries(compGrouped).map(([k, v]) => [k, { unidadesPedidas: v.u, montoPedido: v.m }]));
  }

  const grouped: Record<string, { unidadesPedidas: number; montoPedido: number }> = {};
  for (const r of currentRows) {
    const key = periodKey(r, granularity ?? "week");
    if (!key) continue;
    if (!grouped[key]) grouped[key] = { unidadesPedidas: 0, montoPedido: 0 };
    grouped[key].unidadesPedidas += r.cantidadPedida ?? 0;
    grouped[key].montoPedido += r.montoPedido ?? 0;
  }

  const result = Object.entries(grouped)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([periodo, v]) => ({
      periodo,
      unidadesPedidas: v.unidadesPedidas,
      montoPedido: v.montoPedido,
      unidadesPedidasComp: compMap.get(periodo)?.unidadesPedidas ?? null,
      montoPedidoComp: compMap.get(periodo)?.montoPedido ?? null,
    }));

  res.json(GetOcTrendResponse.parse(result));
});

// ---------------------------------------------------------------------------
// GET /oc/table
// ---------------------------------------------------------------------------

router.get("/oc/table", async (req, res): Promise<void> => {
  const parsed = GetOcTableQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { date_from, date_to, group_by = "proveedor", comparison_mode, proveedor, marca, conservacion, cod_modelo } = parsed.data;
  const filterArgs = { dateFrom: date_from, dateTo: date_to, proveedor, marca, conservacion, codModelo: cod_modelo };

  const allRows = await db.select().from(dashOcDetalleTable);
  const currentRows = applyFilters(allRows, filterArgs);

  const compPeriod = buildComparisonPeriod(date_from ?? "", date_to ?? "", comparison_mode ?? "none");
  let compGrouped: Record<string, { u: number; m: number }> = {};

  if (compPeriod) {
    const compRows = applyFilters(allRows, { ...filterArgs, dateFrom: compPeriod.from, dateTo: compPeriod.to });
    for (const r of compRows) {
      const key = dimensionKey(r, group_by ?? "proveedor");
      if (!key) continue;
      if (!compGrouped[key]) compGrouped[key] = { u: 0, m: 0 };
      compGrouped[key].u += r.cantidadPedida ?? 0;
      compGrouped[key].m += r.montoPedido ?? 0;
    }
  }

  const grouped: Record<string, { unidadesPedidas: number; montoPedido: number }> = {};
  for (const r of currentRows) {
    const key = dimensionKey(r, group_by ?? "proveedor");
    if (!key) continue;
    if (!grouped[key]) grouped[key] = { unidadesPedidas: 0, montoPedido: 0 };
    grouped[key].unidadesPedidas += r.cantidadPedida ?? 0;
    grouped[key].montoPedido += r.montoPedido ?? 0;
  }

  const totalUnidades = Object.values(grouped).reduce((s, v) => s + v.unidadesPedidas, 0);

  const result = Object.entries(grouped)
    .sort(([, a], [, b]) => b.unidadesPedidas - a.unidadesPedidas)
    .map(([dimension, v]) => {
      const comp = compGrouped[dimension];
      const deltaUnidades = comp != null ? v.unidadesPedidas - comp.u : null;
      const deltaMonto = comp != null ? v.montoPedido - comp.m : null;
      return {
        dimension,
        unidadesPedidas: v.unidadesPedidas,
        montoPedido: v.montoPedido,
        unidadesPedidasComp: comp?.u ?? null,
        montoPedidoComp: comp?.m ?? null,
        deltaUnidades,
        deltaMonto,
        deltaUnidadesPct: comp && comp.u > 0 ? deltaUnidades! / comp.u : null,
        deltaMontoPct: comp && comp.m > 0 ? deltaMonto! / comp.m : null,
        participacion: totalUnidades > 0 ? v.unidadesPedidas / totalUnidades : 0,
      };
    });

  res.json(GetOcTableResponse.parse(result));
});

// ---------------------------------------------------------------------------
// GET /oc/filters
// ---------------------------------------------------------------------------

router.get("/oc/filters", async (req, res): Promise<void> => {
  const rows = await db.select().from(dashOcDetalleTable);
  const proveedores = [...new Set(rows.map((r) => r.proveedor).filter(Boolean))].sort() as string[];
  const marcas = [...new Set(rows.map((r) => r.marcaNormalizada).filter(Boolean))].sort() as string[];
  const ocs = [...new Set(rows.map((r) => r.oc).filter(Boolean))].sort() as string[];
  const fechas = [...new Set(rows.map((r) => r.fechaOc).filter(Boolean))].sort() as string[];

  res.json(GetOcFiltersResponse.parse({ proveedores, marcas, ocs, fechas }));
});

export default router;
