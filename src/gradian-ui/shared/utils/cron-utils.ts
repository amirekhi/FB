/**
 * 5-field cron helpers (minute hour day-of-month month day-of-week).
 * Shared validation for schedule builders and form save guards.
 */

export type CronFields = {
  minute: string;
  hour: string;
  dayOfMonth: string;
  month: string;
  dayOfWeek: string;
};

export type CronValidationResult =
  | { ok: true; fields: CronFields; normalized: string }
  | { ok: false; error: string };

/** Parse a 5-field cron string; returns null if the shape is wrong. */
export function parseCronExpression(cron: string): CronFields | null {
  const parts = cron.trim().split(/\s+/).filter(Boolean);
  if (parts.length !== 5) return null;
  return {
    minute: parts[0]!,
    hour: parts[1]!,
    dayOfMonth: parts[2]!,
    month: parts[3]!,
    dayOfWeek: parts[4]!,
  };
}

export function buildCronExpression(fields: CronFields): string {
  return [
    fields.minute.trim() || '*',
    fields.hour.trim() || '*',
    fields.dayOfMonth.trim() || '*',
    fields.month.trim() || '*',
    fields.dayOfWeek.trim() || '*',
  ].join(' ');
}

/** Validate a single cron field token (star, N, N-M, star/N, comma lists). */
export function isValidCronField(value: string, minimum: number, maximum: number): boolean {
  const raw = value.trim();
  if (!raw) return false;
  if (raw === '*') return true;
  for (const part of raw.split(',')) {
    const token = part.trim();
    if (!token) return false;
    if (token.startsWith('*/')) {
      const step = Number(token.slice(2));
      if (!Number.isInteger(step) || step <= 0) return false;
      continue;
    }
    if (token.includes('-')) {
      const [startS, endS] = token.split('-', 2);
      const start = Number(startS);
      const end = Number(endS);
      if (!Number.isInteger(start) || !Number.isInteger(end)) return false;
      if (start < minimum || end > maximum || start > end) return false;
      continue;
    }
    const n = Number(token);
    if (!Number.isInteger(n) || n < minimum || n > maximum) return false;
  }
  return true;
}

export function isValidCronExpression(cron: string): boolean {
  return validateCronExpression(cron).ok;
}

/**
 * Validate a 5-field cron before save.
 * Accepts the same tokens as the bulk schedule ticker / CronScheduleBuilder.
 */
export function validateCronExpression(cron: string): CronValidationResult {
  const normalized = cron.trim().replace(/\s+/g, ' ');
  if (!normalized) {
    return { ok: false, error: 'Cron expression is required' };
  }

  const fields = parseCronExpression(normalized);
  if (!fields) {
    return { ok: false, error: 'Cron must have exactly 5 fields (minute hour day month weekday)' };
  }

  if (!isValidCronField(fields.minute, 0, 59)) {
    return { ok: false, error: 'Invalid minute field (0–59, *, */N, lists, ranges)' };
  }
  if (!isValidCronField(fields.hour, 0, 23)) {
    return { ok: false, error: 'Invalid hour field (0–23, *, */N, lists, ranges)' };
  }
  if (!isValidCronField(fields.dayOfMonth, 1, 31)) {
    return { ok: false, error: 'Invalid day-of-month field (1–31, *, */N, lists, ranges)' };
  }
  if (!isValidCronField(fields.month, 1, 12)) {
    return { ok: false, error: 'Invalid month field (1–12, *, */N, lists, ranges)' };
  }
  if (!isValidCronField(fields.dayOfWeek, 0, 7)) {
    return { ok: false, error: 'Invalid day-of-week field (0–7, *, */N, lists, ranges)' };
  }

  return { ok: true, fields, normalized: buildCronExpression(fields) };
}

/** True when `value` is included in a 5-field cron token (star, N, star/N, lists, ranges). */
export function cronFieldMatches(
  field: string,
  value: number,
  minimum: number,
  maximum: number,
): boolean {
  const raw = field.trim();
  if (!raw) return false;
  if (raw === '*') return true;
  for (const part of raw.split(',')) {
    const token = part.trim();
    if (!token) continue;
    if (token.startsWith('*/')) {
      const step = Number(token.slice(2));
      if (!Number.isInteger(step) || step <= 0) continue;
      if ((value - minimum) % step === 0) return true;
      continue;
    }
    if (token.includes('-')) {
      const [startS, endS] = token.split('-', 2);
      const start = Number(startS);
      const end = Number(endS);
      if (!Number.isInteger(start) || !Number.isInteger(end)) continue;
      if (start <= value && value <= end) return true;
      continue;
    }
    const n = Number(token);
    if (Number.isInteger(n) && n === value) return true;
  }
  return false;
}

function parseIsoDateOnly(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Calendar-day match for a 5-field cron (minute/hour ignored).
 * Day-of-month and weekday are ANDed, same as the bulk-schedule ticker.
 */
export function cronMatchesCalendarDate(cron: string, isoDate: string): boolean {
  const parsed = validateCronExpression(cron);
  if (!parsed.ok) return false;
  const date = parseIsoDateOnly(isoDate);
  if (!date) return false;
  const cronWeekday = date.getDay(); // Sun=0 … Sat=6
  const weekdayMatches =
    cronFieldMatches(parsed.fields.dayOfWeek, cronWeekday, 0, 7) ||
    cronFieldMatches(parsed.fields.dayOfWeek, cronWeekday === 0 ? 7 : cronWeekday, 1, 7);
  return (
    cronFieldMatches(parsed.fields.dayOfMonth, date.getDate(), 1, 31) &&
    cronFieldMatches(parsed.fields.month, date.getMonth() + 1, 1, 12) &&
    weekdayMatches
  );
}

function shiftIsoDate(iso: string, days: number): string {
  const date = parseIsoDateOnly(iso);
  if (!date) return iso.slice(0, 10);
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Inclusive Gregorian dates in `[from, to]` that match the cron calendar fields. */
export function listCronCalendarDates(
  cron: string,
  from: string,
  to: string,
  maxDays = 400,
): string[] {
  const start = from.slice(0, 10);
  const end = to.slice(0, 10);
  if (!start || !end || start > end) return [];
  if (!validateCronExpression(cron).ok) return [];
  const dates: string[] = [];
  let cursor = start;
  let guard = 0;
  while (cursor <= end && guard < maxDays) {
    if (cronMatchesCalendarDate(cron, cursor)) dates.push(cursor);
    cursor = shiftIsoDate(cursor, 1);
    guard += 1;
  }
  return dates;
}
