/**
 * Business-day counter for Argentina 2026.
 * Counts Monday–Friday days between startDate (inclusive) and endDate (exclusive),
 * excluding the Argentine public holidays listed below.
 */

const FERIADOS_2026: Set<string> = new Set([
  "2026-01-01",
  "2026-02-16",
  "2026-02-17",
  "2026-03-24",
  "2026-04-02",
  "2026-04-03",
  "2026-05-01",
  "2026-05-25",
  "2026-06-20",
  "2026-07-09",
  "2026-08-17",
  "2026-10-12",
  "2026-11-23",
  "2026-12-08",
  "2026-12-25",
]);

function toYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Count business days from startDate (inclusive) to endDate (exclusive).
 * Excludes weekends and 2026 Argentine public holidays.
 */
export function diasHabiles(startDate: Date, endDate: Date): number {
  let count = 0;
  const cur = new Date(startDate);
  cur.setHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(0, 0, 0, 0);

  while (cur < end) {
    const dow = cur.getDay();
    if (dow !== 0 && dow !== 6 && !FERIADOS_2026.has(toYMD(cur))) {
      count++;
    }
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

/**
 * Parse a date string in YYYY-MM-DD format (or DD/MM/YYYY) into a Date at midnight UTC.
 */
export function parseDate(s: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    const [d, m, y] = s.split("/").map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(s);
}
