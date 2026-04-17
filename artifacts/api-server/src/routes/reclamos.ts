import { Router, type IRouter } from "express";

const router: IRouter = Router();

const STOCK_BREAK_URL = process.env.STOCK_BREAK_API_URL ?? "";
const STOCK_BREAK_KEY = process.env.STOCK_BREAK_API_KEY ?? "";

async function fetchReportes(): Promise<unknown[]> {
  if (!STOCK_BREAK_URL || !STOCK_BREAK_KEY) return [];

  const res = await fetch(`${STOCK_BREAK_URL}/api/reportes-greenco`, {
    headers: { "x-api-key": STOCK_BREAK_KEY },
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) throw new Error(`Stock-Break API error: ${res.status}`);

  const data = (await res.json()) as { reports?: unknown[] };
  return data.reports ?? [];
}

// ---------------------------------------------------------------------------
// GET /reclamos/list
// ---------------------------------------------------------------------------

router.get("/reclamos/list", async (req, res): Promise<void> => {
  try {
    const reports = await fetchReportes();
    res.json({ ok: true, total: reports.length, reports });
  } catch (err) {
    req.log.error({ err }, "Error fetching reclamos");
    res.status(500).json({ ok: false, error: "Error al obtener reclamos" });
  }
});

// ---------------------------------------------------------------------------
// GET /reclamos/summary
// ---------------------------------------------------------------------------

router.get("/reclamos/summary", async (req, res): Promise<void> => {
  try {
    const reports = await fetchReportes() as Array<Record<string, unknown>>;

    const total     = reports.length;
    const abiertos  = reports.filter((r) => r.managementStatus === "nuevo"       || r.managementStatus === "abierto").length;
    const enProceso = reports.filter((r) => r.managementStatus === "en_proceso"  || r.managementStatus === "en proceso").length;
    const cerrados  = reports.filter((r) => r.managementStatus === "cerrado"     || r.managementStatus === "resuelto").length;
    const clientesSet = new Set(reports.map((r) => r.clientName).filter(Boolean));

    res.json({
      ok: true,
      total,
      abiertos,
      enProceso,
      cerrados,
      clientesAfectados: clientesSet.size,
    });
  } catch (err) {
    req.log.error({ err }, "Error fetching reclamos summary");
    res.status(500).json({ ok: false, error: "Error al obtener resumen" });
  }
});

export default router;
