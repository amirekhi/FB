import { getDate as getJalaliDayOfMonth } from 'date-fns-jalali';

export type DynamicDateDirection = 'plus' | 'minus';

export type DynamicDateCalendar = 'jalali' | 'gregorian';

/** Offset unit for `today±N` expressions. Bare `today+N` means days (legacy). */
export type DynamicDateOffsetUnit = 'days' | 'months';

const DYNAMIC_DATE_REGEX = /^today(?:(\+|-)(\d+)([dm])?)?$/i;
/** e.g. dom:jalali:1:5 — day-of-month band in the chosen calendar (inclusive). */
const DAY_OF_MONTH_REGEX = /^dom:(jalali|gregorian|shamsi):(\d{1,2}):(\d{1,2})$/i;

export type ParsedDynamicDate =
  | {
      kind: 'offset';
      isDynamic: true;
      offset: number;
      direction: DynamicDateDirection;
      unit: DynamicDateOffsetUnit;
    }
  | {
      kind: 'dayOfMonth';
      isDynamic: true;
      calendar: DynamicDateCalendar;
      minDay: number;
      maxDay: number;
    }
  | {
      kind: 'none';
      isDynamic: false;
      offset: number;
      direction: DynamicDateDirection;
      unit: DynamicDateOffsetUnit;
    };

function normalizeCalendarToken(raw: string): DynamicDateCalendar | null {
  const t = raw.trim().toLowerCase();
  if (t === 'jalali' || t === 'shamsi') return 'jalali';
  if (t === 'gregorian') return 'gregorian';
  return null;
}

function normalizeOffsetUnitToken(raw: string | undefined): DynamicDateOffsetUnit {
  const t = String(raw || '').trim().toLowerCase();
  if (t === 'm') return 'months';
  return 'days';
}

function clampDay(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.min(31, Math.max(1, Math.floor(n)));
}

export function parseDynamicDateExpression(value: unknown): ParsedDynamicDate {
  if (typeof value !== 'string') {
    return { kind: 'none', isDynamic: false, offset: 0, direction: 'plus', unit: 'days' };
  }

  const trimmed = value.trim();
  const domMatch = trimmed.match(DAY_OF_MONTH_REGEX);
  if (domMatch) {
    const calendar = normalizeCalendarToken(domMatch[1]);
    const minDay = clampDay(Number(domMatch[2]));
    const maxDay = clampDay(Number(domMatch[3]));
    if (!calendar) {
      return { kind: 'none', isDynamic: false, offset: 0, direction: 'plus', unit: 'days' };
    }
    const lo = Math.min(minDay, maxDay);
    const hi = Math.max(minDay, maxDay);
    return { kind: 'dayOfMonth', isDynamic: true, calendar, minDay: lo, maxDay: hi };
  }

  const normalized = trimmed.toLowerCase();
  const match = normalized.match(DYNAMIC_DATE_REGEX);
  if (!match) {
    return { kind: 'none', isDynamic: false, offset: 0, direction: 'plus', unit: 'days' };
  }

  const sign = match[1];
  const offset = match[2] ? Number(match[2]) : 0;
  return {
    kind: 'offset',
    isDynamic: true,
    offset: Number.isFinite(offset) ? offset : 0,
    direction: sign === '-' ? 'minus' : 'plus',
    unit: normalizeOffsetUnitToken(match[3]),
  };
}

export function buildDynamicDateExpression(
  offset: number,
  direction: DynamicDateDirection,
  unit: DynamicDateOffsetUnit = 'days',
): string {
  const safeOffset = Number.isFinite(offset) && offset > 0 ? Math.floor(offset) : 0;
  if (safeOffset === 0) {
    return 'today';
  }
  const sign = direction === 'minus' ? '-' : '+';
  // Keep legacy `today+N` for days; months use an explicit `m` suffix (`today+2m`).
  const unitSuffix = unit === 'months' ? 'm' : '';
  return `today${sign}${safeOffset}${unitSuffix}`;
}

export function buildDayOfMonthExpression(
  calendar: DynamicDateCalendar,
  minDay: number,
  maxDay: number
): string {
  const lo = clampDay(minDay);
  const hi = clampDay(maxDay);
  const a = Math.min(lo, hi);
  const b = Math.max(lo, hi);
  return `dom:${calendar}:${a}:${b}`;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function resolveDynamicDateExpression(value: unknown, baseDate: Date = new Date()): string | null {
  const parsed = parseDynamicDateExpression(value);
  if (!parsed.isDynamic || parsed.kind !== 'offset') return null;

  const date = new Date(baseDate);
  const signedOffset = parsed.direction === 'minus' ? -parsed.offset : parsed.offset;
  if (parsed.unit === 'months') {
    date.setMonth(date.getMonth() + signedOffset);
  } else {
    date.setDate(date.getDate() + signedOffset);
  }
  return toIsoDate(date);
}

export function formatDynamicDateExpression(value: unknown): string | null {
  const parsed = parseDynamicDateExpression(value);
  if (!parsed.isDynamic) return null;
  if (parsed.kind === 'dayOfMonth') {
    const calLabel = parsed.calendar === 'jalali' ? 'Shamsi (Jalali)' : 'Gregorian';
    return `Day of month (${calLabel}): ${parsed.minDay}–${parsed.maxDay}`;
  }
  if (parsed.offset === 0) return 'Today';
  const unitLabel = parsed.unit === 'months' ? 'months' : 'days';
  return `Today ${parsed.direction === 'minus' ? '-' : '+'} ${parsed.offset} ${unitLabel}`;
}

function coerceToDate(value: unknown): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'string') {
    const s = value.trim();
    if (!s) return null;
    const t = Date.parse(s);
    if (!Number.isNaN(t)) return new Date(t);
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

/**
 * Calendar day-of-month (1–31) for a stored form date, in Jalali (Shamsi) or Gregorian wall calendar.
 */
export function extractCalendarDayOfMonth(
  value: unknown,
  calendar: DynamicDateCalendar
): number | null {
  const d = coerceToDate(value);
  if (!d) return null;
  if (calendar === 'gregorian') {
    return d.getDate();
  }
  return getJalaliDayOfMonth(d);
}
