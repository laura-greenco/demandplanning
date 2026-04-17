import { Router, type IRouter } from "express";
import { db, factPlanAccionTable, dashSemanalProveedorTable } from "@workspace/db";
import { desc, sql } from "drizzle-orm";

const router: IRouter = Router();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function normCat(raw: string): string {
  const c = (raw ?? "").toUpperCase().trim();
  if (c.startsWith("A")) return "A";
  if (c.startsWith("B")) return "B";
  if (c.startsWith("C")) return "C";
  return "D";
}

function urgenciaFromAccion(accion: string, cantidad: number): "critica" | "moderada" | "baja" {
  if (accion === "RECLAMAR_ENTREGA") return "critica";
  if (accion === "EMITIR_OC" && cantidad >= 50) return "moderada";
  if (accion === "EMITIR_OC") return "moderada";
  return "baja";
}

// ---------------------------------------------------------------------------
// GET /alerta/faltantes
// Returns quiebres mapped as faltante-operativo rows
// ---------------------------------------------------------------------------

router.get("/alerta/faltantes", async (req, res): Promise<void> => {
  try {
    const rows = await db.select().from(factPlanAccionTable);

    const faltantes = rows
      .sort((a, b) => {
        const urgOrder = { RECLAMAR_ENTREGA: 0, EMITIR_OC: 1, BLOQUEAR_CATALOGO: 2 };
        const aU = urgOrder[a.accionSugerida as keyof typeof urgOrder] ?? 3;
        const bU = urgOrder[b.accionSugerida as keyof typeof urgOrder] ?? 3;
        if (aU !== bU) return aU - bU;
        return (b.cantidadAPedir ?? 0) - (a.cantidadAPedir ?? 0);
      })
      .map((r) => ({
        sku:          r.codModelo    ?? "",
        descripcion:  r.descripcion  ?? "",
        proveedor:    r.proveedor    ?? "",
        cat:          normCat(r.categoria ?? ""),
        urgencia:     urgenciaFromAccion(r.accionSugerida ?? "", r.cantidadAPedir ?? 0),
        stockActual:  0,
        diasCobertura: 0,
        vtaSemanal:   Math.round(r.ventaSemanal ?? 0),
        cantidadAPedir: r.cantidadAPedir ?? 0,
        accionSugerida: r.accionSugerida ?? "",
        diasDemora:   r.diasDemora ?? null,
        diasAtras:    0,
      }));

    res.json({ ok: true, total: faltantes.length, faltantes });
  } catch (err) {
    req.log.error({ err }, "Error fetching alerta/faltantes");
    res.status(500).json({ ok: false, error: "Error al obtener faltantes" });
  }
});

// ---------------------------------------------------------------------------
// GET /alerta/fill-rate
// Returns fill-rate by proveedor for last N semanas, filtered < 90%
// Semanas disponibles: computed from DB, last 4
// ---------------------------------------------------------------------------

router.get("/alerta/fill-rate", async (req, res): Promise<void> => {
  try {
    // Get all distinct semanas, take last 8
    const semanasResult = await db
      .selectDistinct({ semana: dashSemanalProveedorTable.semana })
      .from(dashSemanalProveedorTable)
      .orderBy(desc(dashSemanalProveedorTable.semana))
      .limit(8);

    const semanas = semanasResult.map((r) => r.semana);
    if (semanas.length === 0) {
      res.json({ ok: true, total: 0, proveedores: [] });
      return;
    }

    // Get all rows for those semanas
    const allRows = await db
      .select()
      .from(dashSemanalProveedorTable);

    const recent = allRows.filter((r) => semanas.includes(r.semana));
    const half   = semanas.slice(0, Math.ceil(semanas.length / 2));   // newer half
    const older  = semanas.slice(Math.ceil(semanas.length / 2));      // older half

    // Aggregate by proveedor
    const map = new Map<string, {
      sumPedRecent: number; sumRecRecent: number;
      sumPedOlder:  number; sumRecOlder:  number;
    }>();

    for (const r of recent) {
      if (!map.has(r.proveedor)) {
        map.set(r.proveedor, { sumPedRecent: 0, sumRecRecent: 0, sumPedOlder: 0, sumRecOlder: 0 });
      }
      const e = map.get(r.proveedor)!;
      if (half.includes(r.semana)) {
        e.sumPedRecent += r.unidadesPedidas;
        e.sumRecRecent += r.unidadesRecibidas;
      } else {
        e.sumPedOlder  += r.unidadesPedidas;
        e.sumRecOlder  += r.unidadesRecibidas;
      }
    }

    // Get quiebres SKU counts by proveedor
    const quiebres = await db.select().from(factPlanAccionTable);
    const skusByProv = new Map<string, number>();
    for (const q of quiebres) {
      const p = q.proveedor ?? "";
      skusByProv.set(p, (skusByProv.get(p) ?? 0) + 1);
    }

    const proveedores = [...map.entries()]
      .map(([proveedor, agg]) => {
        const totalPed = agg.sumPedRecent + agg.sumPedOlder;
        const totalRec = agg.sumRecRecent + agg.sumRecOlder;
        const fillRate = totalPed > 0 ? (totalRec / totalPed) * 100 : 100;

        const frRecent = agg.sumPedRecent > 0 ? agg.sumRecRecent / agg.sumPedRecent : 1;
        const frOlder  = agg.sumPedOlder  > 0 ? agg.sumRecOlder  / agg.sumPedOlder  : 1;
        const tendencia: "baja" | "estable" | "sube" =
          frRecent < frOlder - 0.03 ? "baja"
          : frRecent > frOlder + 0.03 ? "sube"
          : "estable";

        return {
          proveedor,
          fillRate:        Math.round(fillRate * 10) / 10,
          meta:            90,
          gap:             Math.round((fillRate - 90) * 10) / 10,
          skusAfectados:   skusByProv.get(proveedor) ?? 0,
          tendencia,
        };
      })
      .filter((p) => p.fillRate < 90)
      .sort((a, b) => a.fillRate - b.fillRate);

    res.json({ ok: true, total: proveedores.length, proveedores });
  } catch (err) {
    req.log.error({ err }, "Error fetching alerta/fill-rate");
    res.status(500).json({ ok: false, error: "Error al obtener fill rate" });
  }
});

export default router;
