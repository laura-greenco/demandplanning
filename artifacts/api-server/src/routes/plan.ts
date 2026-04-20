import { Router, type IRouter } from "express";
import { db, dashRecepcionesTable } from "@workspace/db";
import { sql } from "drizzle-orm";

const router: IRouter = Router();

// ---------------------------------------------------------------------------
// Argentine national holidays 2024-2027
// (ISO format YYYY-MM-DD, updated annually in production)
// ---------------------------------------------------------------------------
const AR_HOLIDAYS = new Set([
  // 2024
  "2024-01-01","2024-02-12","2024-02-13","2024-03-24","2024-03-29",
  "2024-04-01","2024-04-02","2024-05-01","2024-05-25","2024-06-17",
  "2024-06-20","2024-06-21","2024-07-09","2024-08-17","2024-10-14",
  "2024-11-18","2024-12-08","2024-12-25",
  // 2025
  "2025-01-01","2025-03-03","2025-03-04","2025-03-24","2025-04-02",
  "2025-04-17","2025-04-18","2025-05-01","2025-05-25","2025-06-16",
  "2025-06-20","2025-07-09","2025-08-17","2025-10-13","2025-11-17",
  "2025-12-08","2025-12-25",
  // 2026
  "2026-01-01","2026-02-16","2026-02-17","2026-03-24","2026-04-02",
  "2026-04-03","2026-04-06","2026-05-01","2026-05-25","2026-06-15",
  "2026-06-20","2026-07-09","2026-08-17","2026-10-12","2026-11-23",
  "2026-12-08","2026-12-25",
  // 2027
  "2027-01-01","2027-02-08","2027-02-09","2027-03-24","2027-04-02",
  "2027-05-01","2027-05-25","2027-06-21","2027-07-09","2027-08-16",
  "2027-10-11","2027-11-22","2027-12-08","2027-12-25",
]);

function isBusinessDay(d: Date): boolean {
  const dow = d.getDay();
  if (dow === 0 || dow === 6) return false;
  const key = d.toISOString().slice(0, 10);
  return !AR_HOLIDAYS.has(key);
}

/**
 * Count business days between two ISO date strings (inclusive of start, exclusive of end).
 * Returns the number of working days a delivery took.
 */
function businessDaysBetween(fechaOcStr: string, fechaRecepcionStr: string): number {
  const start = new Date(fechaOcStr + "T00:00:00Z");
  const end   = new Date(fechaRecepcionStr + "T00:00:00Z");
  if (end <= start) return 0;

  let count = 0;
  const cur = new Date(start);
  cur.setUTCDate(cur.getUTCDate() + 1); // start counting the day after OC
  while (cur <= end) {
    if (isBusinessDay(cur)) count++;
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return count;
}

/**
 * Convert a calendar-day LT to approximate business days.
 * Used to convert ltPactadoCorridos to a comparable hab value.
 * Approximation: 5/7 working days per calendar day.
 */
function calToHab(corridos: number): number {
  return Math.round(corridos * (5 / 7));
}

// ---------------------------------------------------------------------------
// GET /plan/lead-time-alert
// Returns proveedores where ≥ 60% of their last 8 recepciones are late.
// "Late" = lt_real_hab > lt_pactado_hab (converted from corridos).
// ---------------------------------------------------------------------------

router.get("/plan/lead-time-alert", async (req, res): Promise<void> => {
  const all = await db
    .select()
    .from(dashRecepcionesTable)
    .orderBy(sql`fecha_recepcion DESC`);

  if (all.length === 0) {
    res.json({ proveedores: [], hasData: false });
    return;
  }

  // Group by proveedor, keep only last 8 recepciones each
  const byProv = new Map<string, typeof all>();
  for (const r of all) {
    const key = (r.proveedor ?? "").trim();
    if (!key) continue;
    if (!byProv.has(key)) byProv.set(key, []);
    const arr = byProv.get(key)!;
    if (arr.length < 8) arr.push(r);
  }

  const result: {
    proveedor:      string;
    pctTardias:     number;
    ltRealHabAvg:   number;
    ltSugerido:     number;
    ltPactadoHab:   number;
    nRecepciones:   number;
    nTardias:       number;
  }[] = [];

  for (const [proveedor, rows] of byProv) {
    if (rows.length === 0) continue;

    let tardias    = 0;
    let sumLtHab   = 0;
    let validCount = 0;
    let ltPactHab  = 0;

    for (const r of rows) {
      if (!r.fechaOc || !r.fechaRecepcion) continue;

      const ltRealHab = businessDaysBetween(r.fechaOc, r.fechaRecepcion);
      sumLtHab += ltRealHab;
      validCount++;

      const pactado = r.ltPactadoCorridos ?? 0;
      const pactHab = pactado > 0 ? calToHab(pactado) : 0;
      ltPactHab = pactHab; // use last seen value per proveedor (same for all OCs)

      if (pactHab > 0 && ltRealHab > pactHab) tardias++;
      else if (pactHab === 0 && ltRealHab > 0) tardias++; // no pactado: any delivery > 0 days counts
    }

    if (validCount === 0) continue;

    const pctTardias   = tardias / validCount;
    const ltRealHabAvg = sumLtHab / validCount;
    const ltSugerido   = Math.ceil(ltRealHabAvg);

    if (pctTardias >= 0.6) {
      result.push({
        proveedor,
        pctTardias:   Math.round(pctTardias * 100),
        ltRealHabAvg: Math.round(ltRealHabAvg * 10) / 10,
        ltSugerido,
        ltPactadoHab: ltPactHab,
        nRecepciones:  validCount,
        nTardias:      tardias,
      });
    }
  }

  // Sort by pctTardias DESC, then ltSugerido DESC
  result.sort((a, b) =>
    b.pctTardias - a.pctTardias || b.ltSugerido - a.ltSugerido,
  );

  res.json({ proveedores: result, hasData: all.length > 0 });
});

export default router;
