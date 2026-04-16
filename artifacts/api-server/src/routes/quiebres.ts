import { Router, type IRouter } from "express";
import { db, factPlanAccionTable, factCatalogoTable } from "@workspace/db";
import {
  GetQuiebresSummaryQueryParams,
  GetQuiebresSummaryResponse,
  GetQuiebresTableQueryParams,
  GetQuiebresTableResponse,
  GetQuiebresFiltersResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

type Row = typeof factPlanAccionTable.$inferSelect;

function filterRows(
  rows: Row[],
  { proveedor, categoria }: { proveedor?: string; categoria?: string },
): Row[] {
  return rows.filter((r) => {
    if (proveedor && r.proveedor !== proveedor) return false;
    if (categoria && r.categoria !== categoria) return false;
    return true;
  });
}

// ---------------------------------------------------------------------------
// GET /quiebres/summary
// ---------------------------------------------------------------------------

router.get("/quiebres/summary", async (req, res): Promise<void> => {
  const parsed = GetQuiebresSummaryQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { proveedor, categoria } = parsed.data;

  const [all, catalogoRows] = await Promise.all([
    db.select().from(factPlanAccionTable),
    db.select().from(factCatalogoTable),
  ]);

  // Build catalogo map: proveedor → articulosActivos (empty key = global total)
  const catalogoMap = new Map<string, number>();
  let globalActivosFromRows = 0;
  for (const c of catalogoRows) {
    const key = (c.proveedor ?? "").trim();
    catalogoMap.set(key, c.articulosActivos ?? 0);
    globalActivosFromRows += c.articulosActivos ?? 0;
  }
  // If there's an explicit global row (proveedor = "" or "todos"), use that; else sum providers
  const articulosActivos = catalogoRows.length > 0 ? globalActivosFromRows : null;

  if (all.length === 0) {
    res.json(GetQuiebresSummaryResponse.parse({
      emitirOc: 0,
      reclamarEntrega: 0,
      actualizarLt: 0,
      ajustarSs: 0,
      bloquearCatalogo: 0,
      totalArticulos: 0,
      totalUnidades: 0,
      proveedoresAfectados: 0,
      articuloMasUrgenteCod: null,
      articuloMasUrgenteDesc: null,
      hasData: false,
      articulosActivos,
      pctQuiebres: articulosActivos && articulosActivos > 0 ? 0 : null,
    }));
    return;
  }

  const rows = filterRows(all, { proveedor, categoria });

  const emitirOc          = rows.filter((r) => r.accionSugerida === "EMITIR_OC").length;
  const reclamarEntrega   = rows.filter((r) => r.accionSugerida === "RECLAMAR_ENTREGA").length;
  const bloquearCatalogo  = rows.filter((r) => r.accionSugerida === "BLOQUEAR_CATALOGO").length;
  const totalUnidades   = rows.reduce((s, r) => s + (r.cantidadAPedir ?? 0), 0);
  const proveedores     = new Set(rows.map((r) => r.proveedor).filter(Boolean));

  const urgente = rows
    .slice()
    .sort((a, b) => {
      const aR = a.accionSugerida === "RECLAMAR_ENTREGA" ? 0 : 1;
      const bR = b.accionSugerida === "RECLAMAR_ENTREGA" ? 0 : 1;
      if (aR !== bR) return aR - bR;
      return (b.cantidadAPedir ?? 0) - (a.cantidadAPedir ?? 0);
    })[0] ?? null;

  const broken = rows.length;
  const pctQuiebres = articulosActivos && articulosActivos > 0
    ? (broken / articulosActivos) * 100
    : null;

  res.json(GetQuiebresSummaryResponse.parse({
    emitirOc,
    reclamarEntrega,
    actualizarLt:           0,
    ajustarSs:              0,
    bloquearCatalogo,
    totalArticulos:         broken,
    totalUnidades,
    proveedoresAfectados:   proveedores.size,
    articuloMasUrgenteCod:  urgente?.codModelo ?? null,
    articuloMasUrgenteDesc: urgente?.descripcion ?? null,
    hasData:                all.length > 0,
    articulosActivos,
    pctQuiebres,
  }));
});

// ---------------------------------------------------------------------------
// GET /quiebres/table
// ---------------------------------------------------------------------------

router.get("/quiebres/table", async (req, res): Promise<void> => {
  const parsed = GetQuiebresTableQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { proveedor, categoria } = parsed.data;

  const [all, catalogoRows] = await Promise.all([
    db.select().from(factPlanAccionTable),
    db.select().from(factCatalogoTable),
  ]);

  // Build catalogo map: proveedor → articulosActivos
  const catalogoMap = new Map<string, number>();
  for (const c of catalogoRows) {
    const key = (c.proveedor ?? "").trim();
    if (key) catalogoMap.set(key, c.articulosActivos ?? 0);
  }

  const rows = filterRows(all, { proveedor, categoria });

  const sorted = rows.slice().sort((a, b) => {
    if (a.proveedor !== b.proveedor) return (a.proveedor ?? "").localeCompare(b.proveedor ?? "");
    const aR = a.accionSugerida === "RECLAMAR_ENTREGA" ? 0 : 1;
    const bR = b.accionSugerida === "RECLAMAR_ENTREGA" ? 0 : 1;
    if (aR !== bR) return aR - bR;
    return (b.cantidadAPedir ?? 0) - (a.cantidadAPedir ?? 0);
  });

  res.json(GetQuiebresTableResponse.parse(
    sorted.map((r) => ({
      proveedor:                 r.proveedor ?? "",
      codModelo:                 r.codModelo ?? "",
      descripcion:               r.descripcion ?? "",
      categoria:                 r.categoria ?? "",
      ventaSemanal:              r.ventaSemanal ?? 0,
      leadTimeDias:              r.leadTimeDias ?? 0,
      stockSeguridad:            r.stockSeguridad ?? 0,
      stockMaximo:               r.stockMaximo ?? 0,
      cantidadPendienteOc:       r.cantidadPendienteOc ?? 0,
      cantidadAPedir:            r.cantidadAPedir ?? 0,
      accionSugerida:            r.accionSugerida ?? "",
      diasDemora:                r.diasDemora ?? null,
      articulosActivosProveedor: catalogoMap.get((r.proveedor ?? "").trim()) ?? null,
    }))
  ));
});

// ---------------------------------------------------------------------------
// GET /quiebres/filters
// ---------------------------------------------------------------------------

router.get("/quiebres/filters", async (_req, res): Promise<void> => {
  const all = await db.select().from(factPlanAccionTable);

  const proveedores = [...new Set(all.map((r) => r.proveedor).filter(Boolean) as string[])].sort();
  const categorias  = [...new Set(all.map((r) => r.categoria).filter(Boolean) as string[])].sort();

  res.json(GetQuiebresFiltersResponse.parse({ proveedores, categorias }));
});

export default router;
