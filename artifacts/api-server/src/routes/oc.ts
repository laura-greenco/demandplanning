import { Router, type IRouter } from "express";
import { db, dashOcDetalleTable, dashOcCabeceraTable } from "@workspace/db";
import {
  GetOcSummaryQueryParams,
  GetOcSummaryResponse,
  GetOcTrendQueryParams,
  GetOcTrendResponse,
  GetOcTableQueryParams,
  GetOcTableResponse,
  GetOcFiltersResponse,
} from "@workspace/api-zod";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

// ---------------------------------------------------------------------------
// Period / comparison helpers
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
  const span = diffDays(from, to) + 1;
  return { from: addDays(from, -span), to: addDays(to, -span) };
}

// ---------------------------------------------------------------------------
// Type aliases
// ---------------------------------------------------------------------------

type CabeceraRow = typeof dashOcCabeceraTable.$inferSelect;
type DetalleRow  = typeof dashOcDetalleTable.$inferSelect;

// ---------------------------------------------------------------------------
// Filter helpers — separate for each table
// ---------------------------------------------------------------------------

function filterCabecera(
  rows: CabeceraRow[],
  { dateFrom, dateTo, proveedor }: { dateFrom?: string; dateTo?: string; proveedor?: string },
): CabeceraRow[] {
  return rows.filter((r) => {
    if (dateFrom && r.fechaOc && r.fechaOc < dateFrom) return false;
    if (dateTo   && r.fechaOc && r.fechaOc > dateTo)   return false;
    if (proveedor && r.proveedor !== proveedor)          return false;
    return true;
  });
}

function filterDetalle(
  rows: DetalleRow[],
  { dateFrom, dateTo, proveedor, marca, conservacion, codModelo }: {
    dateFrom?: string; dateTo?: string; proveedor?: string;
    marca?: string; conservacion?: string; codModelo?: string;
  },
): DetalleRow[] {
  return rows.filter((r) => {
    if (dateFrom   && r.fechaOc && r.fechaOc < dateFrom)         return false;
    if (dateTo     && r.fechaOc && r.fechaOc > dateTo)           return false;
    if (proveedor  && r.proveedor !== proveedor)                  return false;
    if (marca      && r.marcaNormalizada !== marca)               return false;
    if (conservacion && r.conservacionNormalizada !== conservacion) return false;
    if (codModelo  && r.codModeloBase !== codModelo
                   && r.codModelo !== codModelo)                  return false;
    return true;
  });
}

// ---------------------------------------------------------------------------
// Aggregation helpers
// ---------------------------------------------------------------------------

function aggregateCabecera(rows: CabeceraRow[]) {
  return {
    montoCabecera:     rows.reduce((s, r) => s + (r.totalCabecera ?? 0), 0),
    proveedores:       new Set(rows.map((r) => r.proveedor).filter(Boolean)),
    ocs:               new Set(rows.map((r) => r.oc).filter(Boolean)),
  };
}

function aggregateDetalle(rows: DetalleRow[]) {
  return {
    unidadesPedidas:   rows.reduce((s, r) => s + (r.cantidadPedida ?? 0), 0),
    montoEstimado:     rows.reduce((s, r) => s + (r.montoEstimadoDetalle ?? 0), 0),
    codModelos:        new Set(rows.map((r) => r.codModeloBase ?? r.codModelo).filter(Boolean)),
  };
}

// Period grouping key
function cabeceraperiodKey(row: CabeceraRow, granularity: string): string {
  if (granularity === "day")   return row.fechaOc  ?? "";
  if (granularity === "week")  return row.semanaOc ?? "";
  if (granularity === "month") return row.mesOc    ?? "";
  return row.anioOc ?? "";
}

function detalleperiodKey(row: DetalleRow, granularity: string): string {
  if (granularity === "day")   return row.fechaOc  ?? "";
  if (granularity === "week")  return row.semanaOc ?? "";
  if (granularity === "month") return row.mesOc    ?? "";
  return row.anioOc ?? "";
}

// Dimension grouping key for the table endpoint
function dimensionKey(row: DetalleRow, groupBy: string): string {
  if (groupBy === "marca")      return row.marcaNormalizada ?? "";
  if (groupBy === "oc")         return row.oc               ?? "";
  if (groupBy === "cod_modelo") return row.codModeloBase    ?? row.codModelo ?? "";
  return row.proveedor ?? "";
}

// ---------------------------------------------------------------------------
// GET /oc/summary
// Monto  → SUM(totalCabecera) from cabecera  [OC-level]
// Units  → SUM(cantidadPedida) from detalle  [line-level]
// ---------------------------------------------------------------------------

router.get("/oc/summary", async (req, res): Promise<void> => {
  const parsed = GetOcSummaryQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { date_from, date_to, comparison_mode, proveedor, marca, conservacion, cod_modelo } = parsed.data;
  const cabeceraFilterArgs = { dateFrom: date_from, dateTo: date_to, proveedor };
  const detalleFilterArgs  = { dateFrom: date_from, dateTo: date_to, proveedor, marca, conservacion, codModelo: cod_modelo };

  const [allCabecera, allDetalle] = await Promise.all([
    db.select().from(dashOcCabeceraTable),
    db.select().from(dashOcDetalleTable),
  ]);

  if (allCabecera.length === 0 && allDetalle.length === 0) {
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

  const currCab = aggregateCabecera(filterCabecera(allCabecera, cabeceraFilterArgs));
  const currDet = aggregateDetalle(filterDetalle(allDetalle, detalleFilterArgs));

  let unidadesPedidasComp: number | null = null;
  let montoPedidoComp: number | null = null;
  let deltaUnidades: number | null = null;
  let deltaMonto: number | null = null;
  let deltaUnidadesPct: number | null = null;
  let deltaMontoPct: number | null = null;

  const compPeriod = buildComparisonPeriod(date_from ?? "", date_to ?? "", comparison_mode ?? "none");
  if (compPeriod) {
    const compCab = aggregateCabecera(filterCabecera(allCabecera, { ...cabeceraFilterArgs, dateFrom: compPeriod.from, dateTo: compPeriod.to }));
    const compDet = aggregateDetalle(filterDetalle(allDetalle, { ...detalleFilterArgs, dateFrom: compPeriod.from, dateTo: compPeriod.to }));
    if (compCab.montoCabecera > 0 || compDet.unidadesPedidas > 0) {
      unidadesPedidasComp = compDet.unidadesPedidas;
      montoPedidoComp     = compCab.montoCabecera;
      deltaUnidades       = currDet.unidadesPedidas - compDet.unidadesPedidas;
      deltaMonto          = currCab.montoCabecera   - compCab.montoCabecera;
      deltaUnidadesPct    = compDet.unidadesPedidas > 0 ? deltaUnidades / compDet.unidadesPedidas : null;
      deltaMontoPct       = compCab.montoCabecera   > 0 ? deltaMonto    / compCab.montoCabecera   : null;
    }
  }

  const allDates = allCabecera.map((r) => r.fechaOc).filter(Boolean).sort() as string[];
  const periodoFrom = date_from || allDates[0]                   || "";
  const periodoTo   = date_to   || allDates[allDates.length - 1] || "";

  res.json(GetOcSummaryResponse.parse({
    unidadesPedidas:       currDet.unidadesPedidas,
    montoPedido:           currCab.montoCabecera,
    unidadesPedidasComp,
    montoPedidoComp,
    deltaUnidades,
    deltaMonto,
    deltaUnidadesPct,
    deltaMontoPct,
    proveedoresConOc:      currCab.proveedores.size,
    ocsEmitidas:           currCab.ocs.size,
    codigosModeloPedidos:  currDet.codModelos.size,
    periodoFrom,
    periodoTo,
    comparisonMode:        comparison_mode ?? "none",
    hasData:               allCabecera.length > 0 || allDetalle.length > 0,
  }));
});

// ---------------------------------------------------------------------------
// GET /oc/trend
// unidadesPedidas → from detalle grouped by period
// montoPedido     → from cabecera grouped by period (SUM totalCabecera)
// ---------------------------------------------------------------------------

router.get("/oc/trend", async (req, res): Promise<void> => {
  const parsed = GetOcTrendQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { date_from, date_to, granularity = "week", comparison_mode, proveedor, marca, conservacion, cod_modelo } = parsed.data;
  const cabeceraFilterArgs = { dateFrom: date_from, dateTo: date_to, proveedor };
  const detalleFilterArgs  = { dateFrom: date_from, dateTo: date_to, proveedor, marca, conservacion, codModelo: cod_modelo };

  const [allCabecera, allDetalle] = await Promise.all([
    db.select().from(dashOcCabeceraTable),
    db.select().from(dashOcDetalleTable),
  ]);

  const gran = granularity ?? "week";

  function groupCabecera(rows: CabeceraRow[]) {
    const g: Record<string, number> = {};
    for (const r of rows) {
      const k = cabeceraperiodKey(r, gran);
      if (!k) continue;
      g[k] = (g[k] ?? 0) + (r.totalCabecera ?? 0);
    }
    return g;
  }

  function groupDetalle(rows: DetalleRow[]) {
    const g: Record<string, number> = {};
    for (const r of rows) {
      const k = detalleperiodKey(r, gran);
      if (!k) continue;
      g[k] = (g[k] ?? 0) + (r.cantidadPedida ?? 0);
    }
    return g;
  }

  const currCabByPeriod = groupCabecera(filterCabecera(allCabecera, cabeceraFilterArgs));
  const currDetByPeriod = groupDetalle(filterDetalle(allDetalle, detalleFilterArgs));

  let compCabByPeriod: Record<string, number> = {};
  let compDetByPeriod: Record<string, number> = {};

  const compPeriod = buildComparisonPeriod(date_from ?? "", date_to ?? "", comparison_mode ?? "none");
  if (compPeriod) {
    compCabByPeriod = groupCabecera(filterCabecera(allCabecera, { ...cabeceraFilterArgs, dateFrom: compPeriod.from, dateTo: compPeriod.to }));
    compDetByPeriod = groupDetalle(filterDetalle(allDetalle, { ...detalleFilterArgs, dateFrom: compPeriod.from, dateTo: compPeriod.to }));
  }

  // Union of all periods seen in current window, sorted chronologically
  const periods = [...new Set([...Object.keys(currCabByPeriod), ...Object.keys(currDetByPeriod)])].sort();

  // Comparison periods also sorted chronologically — aligned by INDEX, not by key,
  // because period labels differ between years (e.g. "2026-W01" vs "2025-W01").
  const compPeriodsSorted = compPeriod
    ? [...new Set([...Object.keys(compCabByPeriod), ...Object.keys(compDetByPeriod)])].sort()
    : [];

  const result = periods.map((periodo, idx) => {
    const compPeriodo = compPeriodsSorted[idx];
    return {
      periodo,
      unidadesPedidas:     currDetByPeriod[periodo] ?? 0,
      montoPedido:         currCabByPeriod[periodo] ?? 0,
      unidadesPedidasComp: compPeriod && compPeriodo != null ? (compDetByPeriod[compPeriodo] ?? null) : null,
      montoPedidoComp:     compPeriod && compPeriodo != null ? (compCabByPeriod[compPeriodo] ?? null) : null,
    };
  });

  res.json(GetOcTrendResponse.parse(result));
});

// ---------------------------------------------------------------------------
// GET /oc/table
// Grouped by dimension from detalle.
// montoPedido → SUM(montoEstimadoDetalle)  [detail-level metric]
// ---------------------------------------------------------------------------

router.get("/oc/table", async (req, res): Promise<void> => {
  const parsed = GetOcTableQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { date_from, date_to, group_by = "proveedor", comparison_mode, proveedor, marca, conservacion, cod_modelo } = parsed.data;
  const detalleFilterArgs = { dateFrom: date_from, dateTo: date_to, proveedor, marca, conservacion, codModelo: cod_modelo };

  const allDetalle = await db.select().from(dashOcDetalleTable);
  const currentRows = filterDetalle(allDetalle, detalleFilterArgs);

  const compPeriod = buildComparisonPeriod(date_from ?? "", date_to ?? "", comparison_mode ?? "none");
  let compGrouped: Record<string, { u: number; m: number }> = {};

  if (compPeriod) {
    const compRows = filterDetalle(allDetalle, { ...detalleFilterArgs, dateFrom: compPeriod.from, dateTo: compPeriod.to });
    for (const r of compRows) {
      const key = dimensionKey(r, group_by ?? "proveedor");
      if (!key) continue;
      if (!compGrouped[key]) compGrouped[key] = { u: 0, m: 0 };
      compGrouped[key].u += r.cantidadPedida        ?? 0;
      compGrouped[key].m += r.montoEstimadoDetalle  ?? 0;
    }
  }

  const grouped: Record<string, { u: number; m: number }> = {};
  for (const r of currentRows) {
    const key = dimensionKey(r, group_by ?? "proveedor");
    if (!key) continue;
    if (!grouped[key]) grouped[key] = { u: 0, m: 0 };
    grouped[key].u += r.cantidadPedida        ?? 0;
    grouped[key].m += r.montoEstimadoDetalle  ?? 0;
  }

  const totalUnidades = Object.values(grouped).reduce((s, v) => s + v.u, 0);

  const result = Object.entries(grouped)
    .sort(([, a], [, b]) => b.u - a.u)
    .map(([dimension, v]) => {
      const comp         = compGrouped[dimension];
      const deltaUnidades = comp != null ? v.u - comp.u : null;
      const deltaMonto    = comp != null ? v.m - comp.m : null;
      return {
        dimension,
        unidadesPedidas:     v.u,
        montoPedido:         v.m,
        unidadesPedidasComp: comp?.u ?? null,
        montoPedidoComp:     comp?.m ?? null,
        deltaUnidades,
        deltaMonto,
        deltaUnidadesPct:    comp && comp.u > 0 ? deltaUnidades! / comp.u : null,
        deltaMontoPct:       comp && comp.m > 0 ? deltaMonto!    / comp.m : null,
        participacion:       totalUnidades > 0 ? v.u / totalUnidades : 0,
      };
    });

  res.json(GetOcTableResponse.parse(result));
});

// ---------------------------------------------------------------------------
// GET /oc/filters
// ---------------------------------------------------------------------------

router.get("/oc/filters", async (req, res): Promise<void> => {
  const [cabeceraRows, detalleRows] = await Promise.all([
    db.select().from(dashOcCabeceraTable),
    db.select().from(dashOcDetalleTable),
  ]);

  const proveedores = [...new Set(cabeceraRows.map((r) => r.proveedor).filter(Boolean))].sort() as string[];
  const marcas      = [...new Set(detalleRows.map((r) => r.marcaNormalizada).filter(Boolean))].sort() as string[];
  const ocs         = [...new Set(cabeceraRows.map((r) => r.oc).filter(Boolean))].sort() as string[];
  const fechas      = [...new Set(cabeceraRows.map((r) => r.fechaOc).filter(Boolean))].sort() as string[];

  res.json(GetOcFiltersResponse.parse({ proveedores, marcas, ocs, fechas }));
});

// ---------------------------------------------------------------------------
// GET /oc/match-report  (diagnostic endpoint — not in OpenAPI spec)
// Returns match quality between cabecera and recepciones.
// ---------------------------------------------------------------------------

router.get("/oc/match-report", async (req, res): Promise<void> => {
  const [cabeceraRows, detalleRows] = await Promise.all([
    db.select().from(dashOcCabeceraTable),
    db.select().from(dashOcDetalleTable),
  ]);

  const ocsSinDetalle   = cabeceraRows.filter((r) => r.estadoMatch === "sin_detalle");
  const lineasSinCab    = detalleRows.filter((r) => r.estadoMatch === "sin_cabecera");

  // Per-OC monto diff: totalCabecera vs SUM(montoEstimadoDetalle) for matched OCs
  const montoSumByOc: Record<string, number> = {};
  for (const r of detalleRows.filter((r) => r.estadoMatch === "matched")) {
    montoSumByOc[r.oc ?? ""] = (montoSumByOc[r.oc ?? ""] ?? 0) + (r.montoEstimadoDetalle ?? 0);
  }

  const diffs = cabeceraRows
    .filter((c) => c.estadoMatch === "matched")
    .map((c) => {
      const estimado = montoSumByOc[c.oc ?? ""] ?? 0;
      const diff = (c.totalCabecera ?? 0) - estimado;
      return { oc: c.oc, totalCabecera: c.totalCabecera, montoEstimado: estimado, diferencia: diff };
    })
    .sort((a, b) => Math.abs(b.diferencia) - Math.abs(a.diferencia));

  res.json({
    totalCabecera:          cabeceraRows.length,
    totalRecepciones:       detalleRows.length,
    ocsCabeceraMatcheadas:  cabeceraRows.filter((r) => r.estadoMatch === "matched").length,
    ocsSinDetalle:          ocsSinDetalle.length,
    lineasSinCabecera:      lineasSinCab.length,
    ejemplosOcsSinDetalle:  ocsSinDetalle.slice(0, 10).map((r) => ({ oc: r.ocRaw, proveedor: r.proveedor, fecha: r.fechaOc })),
    diferenciasMontoTopOcs: diffs.slice(0, 10),
  });
});

export default router;
