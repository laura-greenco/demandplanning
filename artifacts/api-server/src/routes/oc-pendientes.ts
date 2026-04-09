import { Router, type IRouter } from "express";
import { db, dashOcPendientesVencidasTable } from "@workspace/db";
import {
  GetOcPendientesSummaryQueryParams,
  GetOcPendientesSummaryResponse,
  GetOcPendientesTableQueryParams,
  GetOcPendientesTableResponse,
  GetOcPendientesFiltersResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

type Row = typeof dashOcPendientesVencidasTable.$inferSelect;

// Normalize DD/MM/YYYY or YYYY-MM-DD → YYYY-MM-DD for safe string comparison
function toIso(d: string | null): string | null {
  if (!d) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  const parts = d.split("/");
  if (parts.length === 3) return `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
  return null;
}

function filterRows(
  rows: Row[],
  {
    proveedor, marca, estadoPendiente, fechaEntregaFrom, fechaEntregaTo,
  }: {
    proveedor?: string; marca?: string; estadoPendiente?: string;
    fechaEntregaFrom?: string; fechaEntregaTo?: string;
  },
): Row[] {
  return rows.filter((r) => {
    if (proveedor      && r.proveedor      !== proveedor)      return false;
    if (marca          && r.marca          !== marca)          return false;
    if (estadoPendiente&& r.estadoPendiente!== estadoPendiente)return false;
    const fechaIso = toIso(r.fechaEntrega);
    if (fechaEntregaFrom && fechaIso && fechaIso < fechaEntregaFrom) return false;
    if (fechaEntregaTo   && fechaIso && fechaIso > fechaEntregaTo)   return false;
    return true;
  });
}

// ---------------------------------------------------------------------------
// GET /oc-pendientes/summary
// ---------------------------------------------------------------------------

router.get("/oc-pendientes/summary", async (req, res): Promise<void> => {
  const parsed = GetOcPendientesSummaryQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { proveedor, marca, estado_pendiente, fecha_entrega_from, fecha_entrega_to } = parsed.data;

  const all = await db.select().from(dashOcPendientesVencidasTable);

  if (all.length === 0) {
    res.json(GetOcPendientesSummaryResponse.parse({
      ocsVencidas: 0, ocsSinEntrega: 0, ocsEntregaParcial: 0,
      unidadesPendientes: 0, montoPendiente: 0, hasData: false,
    }));
    return;
  }

  const rows = filterRows(all, {
    proveedor, marca, estadoPendiente: estado_pendiente,
    fechaEntregaFrom: fecha_entrega_from, fechaEntregaTo: fecha_entrega_to,
  });

  const ocsSinEntrega    = rows.filter((r) => r.estadoPendiente === "SIN_ENTREGA").length;
  const ocsEntregaParcial= rows.filter((r) => r.estadoPendiente === "ENTREGA_PARCIAL").length;

  res.json(GetOcPendientesSummaryResponse.parse({
    ocsVencidas:         rows.length,
    ocsSinEntrega,
    ocsEntregaParcial,
    unidadesPendientes:  rows.reduce((s, r) => s + (r.pendienteUnidades ?? 0), 0),
    montoPendiente:      rows.reduce((s, r) => s + (r.montoTotalCabecera ?? 0), 0),
    hasData:             all.length > 0,
  }));
});

// ---------------------------------------------------------------------------
// GET /oc-pendientes/table
// Sorted by criticality: estado SIN_ENTREGA first, then diasVencida desc, pendienteUnidades desc
// ---------------------------------------------------------------------------

router.get("/oc-pendientes/table", async (req, res): Promise<void> => {
  const parsed = GetOcPendientesTableQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { proveedor, marca, estado_pendiente, fecha_entrega_from, fecha_entrega_to } = parsed.data;

  const all = await db.select().from(dashOcPendientesVencidasTable);

  const rows = filterRows(all, {
    proveedor, marca, estadoPendiente: estado_pendiente,
    fechaEntregaFrom: fecha_entrega_from, fechaEntregaTo: fecha_entrega_to,
  });

  // Sort: SIN_ENTREGA before ENTREGA_PARCIAL, then dias_vencida desc, then pendiente_unidades desc
  rows.sort((a, b) => {
    const estadoOrder = (e: string | null) => e === "SIN_ENTREGA" ? 0 : 1;
    const eA = estadoOrder(a.estadoPendiente);
    const eB = estadoOrder(b.estadoPendiente);
    if (eA !== eB) return eA - eB;
    const dA = a.diasVencida ?? 0;
    const dB = b.diasVencida ?? 0;
    if (dB !== dA) return dB - dA;
    return (b.pendienteUnidades ?? 0) - (a.pendienteUnidades ?? 0);
  });

  const result = rows.map((r) => ({
    oc:                    r.oc                   ?? "",
    proveedor:             r.proveedor             ?? "",
    marca:                 r.marca                 ?? "",
    fechaOc:               r.fechaOc               ?? "",
    fechaEntrega:          r.fechaEntrega          ?? "",
    diasVencida:           r.diasVencida           ?? 0,
    cantidadPedidaTotal:   r.cantidadPedidaTotal   ?? 0,
    cantidadRecibidaTotal: r.cantidadRecibidaTotal ?? 0,
    pendienteUnidades:     r.pendienteUnidades     ?? 0,
    estadoPendiente:       r.estadoPendiente       ?? "",
    montoTotalCabecera:    r.montoTotalCabecera    ?? 0,
  }));

  res.json(GetOcPendientesTableResponse.parse(result));
});

// ---------------------------------------------------------------------------
// GET /oc-pendientes/filters
// ---------------------------------------------------------------------------

router.get("/oc-pendientes/filters", async (req, res): Promise<void> => {
  const all = await db.select().from(dashOcPendientesVencidasTable);

  const proveedores = [...new Set(all.map((r) => r.proveedor).filter(Boolean))].sort() as string[];
  const marcas      = [...new Set(all.map((r) => r.marca).filter(Boolean))].sort() as string[];
  const estados     = [...new Set(all.map((r) => r.estadoPendiente).filter(Boolean))].sort() as string[];

  const fechas = [...new Set(all.map((r) => toIso(r.fechaEntrega)).filter(Boolean))].sort() as string[];

  res.json(GetOcPendientesFiltersResponse.parse({ proveedores, marcas, estados, fechas }));
});

export default router;
