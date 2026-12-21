const DAY_MS = 24 * 60 * 60 * 1000;

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parses a YYYY-MM-DD string into a UTC timestamp at midnight. */
export function dayToUtc(date: string): number {
  const match = DATE_PATTERN.exec(date);
  if (!match) return Number.NaN;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const timestamp = Date.UTC(year, month - 1, day);
  const check = new Date(timestamp);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return Number.NaN;
  }
  return timestamp;
}

export function isValidDay(date: string): boolean {
  return !Number.isNaN(dayToUtc(date));
}

export function utcToDay(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

export function addDays(date: string, amount: number): string {
  const timestamp = dayToUtc(date);
  if (Number.isNaN(timestamp)) {
    throw new Error(`Invalid calendar day: ${date}`);
  }
  return utcToDay(timestamp + amount * DAY_MS);
}

/** 0 = Sunday, 6 = Saturday. */
export function dayOfWeek(date: string): number {
  return new Date(dayToUtc(date)).getUTCDay();
}

export function formatNumber(value: number): string {
  return String(Math.trunc(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function formatDay(date: string): string {
  const timestamp = dayToUtc(date);
  const d = new Date(timestamp);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

/**
 * Formats a compact, human-readable range:
 *   Dec 15 – 21, 2026
 *   Dec 15 – Dec 21, 2026
 *   Dec 20, 2025 – Jan 4, 2026
 */
export function formatDateRange(
  start: string | null,
  end: string | null,
): string {
  if (!start || !end) return '';
  if (!isValidDay(start) || !isValidDay(end)) return '';

  if (start === end) return formatDay(start);

  const startDate = new Date(dayToUtc(start));
  const endDate = new Date(dayToUtc(end));
  const sameYear = startDate.getUTCFullYear() === endDate.getUTCFullYear();
  const sameMonth =
    sameYear && startDate.getUTCMonth() === endDate.getUTCMonth();

  if (sameMonth) {
    return `${MONTHS[startDate.getUTCMonth()]} ${startDate.getUTCDate()} – ${endDate.getUTCDate()}, ${endDate.getUTCFullYear()}`;
  }
  if (sameYear) {
    return `${MONTHS[startDate.getUTCMonth()]} ${startDate.getUTCDate()} – ${MONTHS[endDate.getUTCMonth()]} ${endDate.getUTCDate()}, ${endDate.getUTCFullYear()}`;
  }
  return `${formatDay(start)} – ${formatDay(end)}`;
}

/** Sunday on or before the given day. */
export function startOfWeek(date: string): string {
  return addDays(date, -dayOfWeek(date));
}
