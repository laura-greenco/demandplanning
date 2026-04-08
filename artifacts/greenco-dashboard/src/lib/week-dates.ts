/**
 * ISO 8601 week utilities.
 * ISO weeks start on Monday. Week 1 is the week containing January 4.
 */

export interface WeekRange {
  start: Date;
  end: Date;
  startLabel: string; // "17/03"
  endLabel: string;   // "23/03"
  rangeLabel: string; // "17/03 al 23/03"
}

function pad(n: number) {
  return n.toString().padStart(2, "0");
}

function formatShort(d: Date): string {
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}

function formatFull(d: Date): string {
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/**
 * Given a string like "2026-W12", returns the Monday start and Sunday end of that ISO week.
 */
export function isoWeekToRange(yearWeek: string): WeekRange | null {
  const match = yearWeek.match(/^(\d{4})-W(\d{1,2})$/);
  if (!match) return null;

  const year = parseInt(match[1], 10);
  const week = parseInt(match[2], 10);

  // Find the Monday of ISO week 1 for this year.
  // Jan 4 is always in week 1.
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const dayOfWeek = jan4.getUTCDay() || 7; // 1=Mon … 7=Sun
  const week1Monday = new Date(jan4);
  week1Monday.setUTCDate(jan4.getUTCDate() - (dayOfWeek - 1));

  // Add (week - 1) * 7 days
  const start = new Date(week1Monday);
  start.setUTCDate(week1Monday.getUTCDate() + (week - 1) * 7);

  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);

  const startLabel = formatShort(start);
  const endLabel = formatShort(end);

  return {
    start,
    end,
    startLabel,
    endLabel,
    rangeLabel: `${startLabel} al ${endLabel}`,
  };
}

/**
 * Format a week string with its date range for display.
 * e.g. "2026-W12" → "2026-W12 (17/03 al 23/03)"
 */
export function weekWithRange(yearWeek: string): string {
  const range = isoWeekToRange(yearWeek);
  if (!range) return yearWeek;
  return `${yearWeek} (${range.rangeLabel})`;
}

/**
 * Short label for axis ticks — just the date range, no year-week code.
 * e.g. "17/03"
 */
export function weekAxisLabel(yearWeek: string): string {
  const range = isoWeekToRange(yearWeek);
  if (!range) return yearWeek;
  return range.startLabel;
}
