/**
 * Helpers for 5-field cron (minute hour day month weekday) used by bulk schedules.
 * Matches gradian-ai bulk_schedule_cron support: star, N, star/N, lists, ranges.
 *
 * Also provides a high-level ScheduleBuilderState ("every N units on …") that maps
 * to/from cron, with optional Jalali (Shamsi) calendar for annual month/day picks.
 */

import {
  getDate as getJalaliDate,
  getMonth as getJalaliMonth,
  getYear as getJalaliYear,
  newDate as newJalaliDate,
} from 'date-fns-jalali';
import {
  buildCronExpression,
  isValidCronExpression,
  isValidCronField,
  parseCronExpression,
  type CronFields,
} from '@/gradian-ui/shared/utils/cron-utils';

export type { CronFields };
export {
  buildCronExpression,
  isValidCronExpression,
  isValidCronField,
  parseCronExpression,
};
export { validateCronExpression } from '@/gradian-ui/shared/utils/cron-utils';
export type { CronValidationResult } from '@/gradian-ui/shared/utils/cron-utils';

export type ScheduleFrequencyUnit = 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year';
export type ScheduleCalendarKind = 'gregorian' | 'jalali';

/** Default IANA timezone for schedules when none is set. */
export const DEFAULT_SCHEDULE_TIMEZONE = 'UTC';

/**
 * Curated timezones for the schedule picker (cron wall-clock evaluation).
 * Prefer IANA ids so the ticker can use ZoneInfo / Intl.
 */
export const SCHEDULE_TIMEZONE_OPTIONS: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'UTC', label: 'UTC' },
  { id: 'Asia/Tehran', label: 'Asia/Tehran' },
  { id: 'Asia/Dubai', label: 'Asia/Dubai' },
  { id: 'Asia/Kolkata', label: 'Asia/Kolkata' },
  { id: 'Asia/Singapore', label: 'Asia/Singapore' },
  { id: 'Asia/Shanghai', label: 'Asia/Shanghai' },
  { id: 'Asia/Tokyo', label: 'Asia/Tokyo' },
  { id: 'Europe/Istanbul', label: 'Europe/Istanbul' },
  { id: 'Europe/London', label: 'Europe/London' },
  { id: 'Europe/Berlin', label: 'Europe/Berlin' },
  { id: 'Europe/Paris', label: 'Europe/Paris' },
  { id: 'America/New_York', label: 'America/New_York' },
  { id: 'America/Chicago', label: 'America/Chicago' },
  { id: 'America/Denver', label: 'America/Denver' },
  { id: 'America/Los_Angeles', label: 'America/Los_Angeles' },
  { id: 'Australia/Sydney', label: 'Australia/Sydney' },
];

export function normalizeScheduleTimezone(value: unknown): string {
  if (typeof value !== 'string') return DEFAULT_SCHEDULE_TIMEZONE;
  const trimmed = value.trim();
  if (!trimmed) return DEFAULT_SCHEDULE_TIMEZONE;
  return trimmed;
}

/** High-level recurrence editor state (Google Calendar–style). */
export type ScheduleBuilderState = {
  interval: number;
  unit: ScheduleFrequencyUnit;
  /** 0–59 — used when unit is hour+, or as the step base for minute schedules. */
  minute: number;
  /** 0–23 — used when unit is day+. */
  hour: number;
  /** Cron weekday numbers 0–6 (Sun=0 … Sat=6). Empty / all = every day. */
  weekdays: number[];
  /** Day of month 1–31 in the selected calendar. */
  dayOfMonth: number;
  /** Month of year 1–12 in the selected calendar (year unit). */
  monthOfYear: number;
  calendar: ScheduleCalendarKind;
};

export type CronPresetId =
  | 'every_15_min'
  | 'every_hour'
  | 'every_6_hours'
  | 'daily_midnight'
  | 'daily_9am'
  | 'weekdays_9am'
  | 'weekly_monday_9am'
  | 'monthly_1st'
  | 'every_3_months'
  | 'every_6_months'
  | 'annually'
  | 'custom';

export type CronPreset = {
  id: CronPresetId;
  /** English fallback label — prefer AI_SCHEDULE_PRESET_* translations in UI. */
  label: string;
  description: string;
  cron: string;
};

export const CRON_PRESETS: CronPreset[] = [
  {
    id: 'every_15_min',
    label: 'Every 15 minutes',
    description: 'Runs around the clock every quarter hour',
    cron: '*/15 * * * *',
  },
  {
    id: 'every_hour',
    label: 'Every hour',
    description: 'At minute 0 of every hour',
    cron: '0 * * * *',
  },
  {
    id: 'every_6_hours',
    label: 'Every 6 hours',
    description: 'At 00:00, 06:00, 12:00, and 18:00',
    cron: '0 */6 * * *',
  },
  {
    id: 'daily_midnight',
    label: 'Daily at midnight',
    description: 'Once per day at 00:00',
    cron: '0 0 * * *',
  },
  {
    id: 'daily_9am',
    label: 'Daily at 09:00',
    description: 'Once per day at 09:00',
    cron: '0 9 * * *',
  },
  {
    id: 'weekdays_9am',
    label: 'Weekdays at 09:00',
    description: 'Monday–Friday at 09:00',
    cron: '0 9 * * 1-5',
  },
  {
    id: 'weekly_monday_9am',
    label: 'Weekly on Monday',
    description: 'Mondays at 09:00',
    cron: '0 9 * * 1',
  },
  {
    id: 'monthly_1st',
    label: 'Monthly',
    description: 'On day 1 of every month at 09:00',
    cron: '0 9 1 * *',
  },
  {
    id: 'every_3_months',
    label: 'Every 3 months',
    description: 'On day 1 every quarter at 09:00',
    cron: '0 9 1 */3 *',
  },
  {
    id: 'every_6_months',
    label: 'Every 6 months',
    description: 'On day 1 every half-year at 09:00',
    cron: '0 9 1 */6 *',
  },
  {
    id: 'annually',
    label: 'Annually',
    description: 'Once a year on January 1 at 09:00',
    cron: '0 9 1 1 *',
  },
];

export const DEFAULT_CRON_FIELDS: CronFields = {
  minute: '0',
  hour: '*/6',
  dayOfMonth: '*',
  month: '*',
  dayOfWeek: '*',
};

export const CRON_FIELD_META: Array<{
  key: keyof CronFields;
  label: string;
  range: string;
  example: string;
  colorClass: string;
}> = [
  {
    key: 'minute',
    label: 'Minute',
    range: '0 - 59',
    example: '*/15 = every 15 minutes',
    colorClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  },
  {
    key: 'hour',
    label: 'Hour',
    range: '0 - 23',
    example: '9 = 09:00',
    colorClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  },
  {
    key: 'dayOfMonth',
    label: 'Day of month',
    range: '1 - 31',
    example: '* = every day',
    colorClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  },
  {
    key: 'month',
    label: 'Month',
    range: '1 - 12',
    example: '* = every month',
    colorClass: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300',
  },
  {
    key: 'dayOfWeek',
    label: 'Day of week',
    range: '0 - 7 (Sun=0 or 7)',
    example: '1-5 = Mon-Fri',
    colorClass: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  },
];

/** Cron weekday 0–6 (Sun…Sat). */
export const WEEKDAY_CRON_VALUES = [0, 1, 2, 3, 4, 5, 6] as const;

/** Display order: Sunday-first (Gregorian locales). */
export const WEEKDAY_ORDER_SUN_FIRST = [0, 1, 2, 3, 4, 5, 6] as const;

/** Display order: Saturday-first (Persian week). */
export const WEEKDAY_ORDER_SAT_FIRST = [6, 0, 1, 2, 3, 4, 5] as const;

const WEEKDAY_NAMES_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

export const SCHEDULE_FREQUENCY_UNITS: ScheduleFrequencyUnit[] = [
  'minute',
  'hour',
  'day',
  'week',
  'month',
  'year',
];

export function matchCronPreset(cron: string): CronPresetId {
  const normalized = cron.trim().replace(/\s+/g, ' ');
  const preset = CRON_PRESETS.find((p) => p.cron === normalized);
  return preset?.id ?? 'custom';
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

function parseStep(field: string): number | null {
  const raw = field.trim();
  if (raw.startsWith('*/')) {
    const n = Number(raw.slice(2));
    return Number.isInteger(n) && n > 0 ? n : null;
  }
  return null;
}

function parseExactInt(field: string): number | null {
  const raw = field.trim();
  if (!/^\d+$/.test(raw)) return null;
  return Number(raw);
}

/** Expand cron weekday field into unique 0–6 values (7 → 0). */
export function parseWeekdays(field: string): number[] {
  const raw = field.trim();
  if (!raw || raw === '*') return [];
  const out = new Set<number>();
  for (const part of raw.split(',')) {
    const token = part.trim();
    if (!token) continue;
    if (token.includes('-')) {
      const [aS, bS] = token.split('-', 2);
      let a = Number(aS);
      let b = Number(bS);
      if (!Number.isInteger(a) || !Number.isInteger(b)) continue;
      a = a === 7 ? 0 : a;
      b = b === 7 ? 0 : b;
      if (a < 0 || a > 6 || b < 0 || b > 6) continue;
      if (a <= b) {
        for (let i = a; i <= b; i++) out.add(i);
      } else {
        for (let i = a; i <= 6; i++) out.add(i);
        for (let i = 0; i <= b; i++) out.add(i);
      }
      continue;
    }
    let n = Number(token);
    if (!Number.isInteger(n)) continue;
    if (n === 7) n = 0;
    if (n >= 0 && n <= 6) out.add(n);
  }
  return Array.from(out).sort((a, b) => a - b);
}

/** Compact cron weekday list/ranges (e.g. 1-5, 0,6). */
export function formatWeekdays(days: number[]): string {
  const normalized = Array.from(
    new Set(days.map((d) => (d === 7 ? 0 : d)).filter((d) => d >= 0 && d <= 6)),
  ).sort((a, b) => a - b);
  if (normalized.length === 0 || normalized.length === 7) return '*';

  const ranges: string[] = [];
  let start = normalized[0]!;
  let prev = start;
  for (let i = 1; i <= normalized.length; i++) {
    const cur = normalized[i];
    if (cur === prev + 1) {
      prev = cur;
      continue;
    }
    ranges.push(start === prev ? String(start) : `${start}-${prev}`);
    if (cur !== undefined) {
      start = cur;
      prev = cur;
    }
  }
  return ranges.join(',');
}

export function jalaliMonthDayToGregorian(
  jalaliMonth: number,
  jalaliDay: number,
  reference = new Date(),
): { month: number; day: number } {
  const jy = getJalaliYear(reference);
  const jm = clampInt(jalaliMonth, 1, 12);
  const maxDay = jm <= 6 ? 31 : jm <= 11 ? 30 : 29;
  const jd = clampInt(jalaliDay, 1, maxDay);
  const g = newJalaliDate(jy, jm - 1, jd);
  return { month: g.getMonth() + 1, day: g.getDate() };
}

export function gregorianMonthDayToJalali(
  gregorianMonth: number,
  gregorianDay: number,
  reference = new Date(),
): { month: number; day: number } {
  const g = new Date(reference.getFullYear(), clampInt(gregorianMonth, 1, 12) - 1, clampInt(gregorianDay, 1, 31));
  return { month: getJalaliMonth(g) + 1, day: getJalaliDate(g) };
}

export function maxDayOfMonth(month: number, calendar: ScheduleCalendarKind): number {
  const m = clampInt(month, 1, 12);
  if (calendar === 'jalali') {
    if (m <= 6) return 31;
    if (m <= 11) return 30;
    return 29;
  }
  if ([1, 3, 5, 7, 8, 10, 12].includes(m)) return 31;
  if ([4, 6, 9, 11].includes(m)) return 30;
  return 28;
}

export function defaultScheduleBuilder(calendar: ScheduleCalendarKind = 'gregorian'): ScheduleBuilderState {
  return {
    interval: 6,
    unit: 'hour',
    minute: 0,
    hour: 9,
    weekdays: [1, 2, 3, 4, 5],
    dayOfMonth: 1,
    monthOfYear: 1,
    calendar,
  };
}

/**
 * Map builder state → 5-field cron.
 * Jalali is only meaningful for yearly schedules (month+day converted to Gregorian).
 * Monthly always uses Gregorian day-of-month — cron cannot express “Nth Shamsi day every month”.
 */
export function scheduleBuilderToCron(state: ScheduleBuilderState): string {
  const interval = Math.max(1, clampInt(state.interval, 1, 59));
  const minute = clampInt(state.minute, 0, 59);
  const hour = clampInt(state.hour, 0, 23);

  switch (state.unit) {
    case 'minute':
      return interval === 1 ? '* * * * *' : `*/${interval} * * * *`;
    case 'hour':
      return `${minute} ${interval === 1 ? '*' : `*/${interval}`} * * *`;
    case 'day':
      return `${minute} ${hour} ${interval === 1 ? '*' : `*/${interval}`} * *`;
    case 'week': {
      const dow = formatWeekdays(state.weekdays);
      return `${minute} ${hour} * * ${dow}`;
    }
    case 'month': {
      const day = clampInt(state.dayOfMonth, 1, 31);
      const monthField = interval === 1 ? '*' : `*/${interval}`;
      return `${minute} ${hour} ${day} ${monthField} *`;
    }
    case 'year': {
      let month = clampInt(state.monthOfYear, 1, 12);
      let day = clampInt(state.dayOfMonth, 1, maxDayOfMonth(month, state.calendar));
      if (state.calendar === 'jalali') {
        const g = jalaliMonthDayToGregorian(month, day);
        month = g.month;
        day = g.day;
      }
      return `${minute} ${hour} ${day} ${month} *`;
    }
    default:
      return '0 */6 * * *';
  }
}

/** Best-effort reverse mapping from cron → builder (for editing existing schedules). */
export function cronToScheduleBuilder(
  cron: string,
  calendar: ScheduleCalendarKind = 'gregorian',
): ScheduleBuilderState {
  const base = defaultScheduleBuilder(calendar);
  const fields = parseCronExpression(cron);
  if (!fields) return base;

  const minuteExact = parseExactInt(fields.minute);
  const hourExact = parseExactInt(fields.hour);
  const dayExact = parseExactInt(fields.dayOfMonth);
  const monthExact = parseExactInt(fields.month);
  const minuteStep = parseStep(fields.minute);
  const hourStep = parseStep(fields.hour);
  const dayStep = parseStep(fields.dayOfMonth);
  const monthStep = parseStep(fields.month);
  const weekdays = parseWeekdays(fields.dayOfWeek);

  if (minuteStep && fields.hour === '*' && fields.dayOfMonth === '*' && fields.month === '*' && fields.dayOfWeek === '*') {
    return { ...base, unit: 'minute', interval: minuteStep, minute: 0, hour: 0, weekdays: [], calendar };
  }
  if (
    minuteExact !== null &&
    hourStep &&
    fields.dayOfMonth === '*' &&
    fields.month === '*' &&
    fields.dayOfWeek === '*'
  ) {
    return {
      ...base,
      unit: 'hour',
      interval: hourStep,
      minute: minuteExact,
      hour: 0,
      weekdays: [],
      calendar,
    };
  }
  if (
    minuteExact !== null &&
    fields.hour === '*' &&
    fields.dayOfMonth === '*' &&
    fields.month === '*' &&
    fields.dayOfWeek === '*'
  ) {
    return { ...base, unit: 'hour', interval: 1, minute: minuteExact, hour: 0, weekdays: [], calendar };
  }
  if (
    minuteExact !== null &&
    hourExact !== null &&
    dayStep &&
    fields.month === '*' &&
    fields.dayOfWeek === '*'
  ) {
    return {
      ...base,
      unit: 'day',
      interval: dayStep,
      minute: minuteExact,
      hour: hourExact,
      weekdays: [],
      calendar,
    };
  }
  if (
    minuteExact !== null &&
    hourExact !== null &&
    fields.dayOfMonth === '*' &&
    fields.month === '*' &&
    fields.dayOfWeek === '*'
  ) {
    return {
      ...base,
      unit: 'day',
      interval: 1,
      minute: minuteExact,
      hour: hourExact,
      weekdays: [],
      calendar,
    };
  }
  if (
    minuteExact !== null &&
    hourExact !== null &&
    fields.dayOfMonth === '*' &&
    fields.month === '*' &&
    weekdays.length > 0
  ) {
    return {
      ...base,
      unit: 'week',
      interval: 1,
      minute: minuteExact,
      hour: hourExact,
      weekdays,
      calendar,
    };
  }
  if (
    minuteExact !== null &&
    hourExact !== null &&
    dayExact !== null &&
    monthStep &&
    fields.dayOfWeek === '*'
  ) {
    return {
      ...base,
      unit: 'month',
      interval: monthStep,
      minute: minuteExact,
      hour: hourExact,
      dayOfMonth: dayExact,
      weekdays: [],
      calendar,
    };
  }
  if (
    minuteExact !== null &&
    hourExact !== null &&
    dayExact !== null &&
    fields.month === '*' &&
    fields.dayOfWeek === '*'
  ) {
    return {
      ...base,
      unit: 'month',
      interval: 1,
      minute: minuteExact,
      hour: hourExact,
      dayOfMonth: dayExact,
      weekdays: [],
      calendar,
    };
  }
  if (
    minuteExact !== null &&
    hourExact !== null &&
    dayExact !== null &&
    monthExact !== null &&
    fields.dayOfWeek === '*'
  ) {
    let monthOfYear = monthExact;
    let dayOfMonth = dayExact;
    if (calendar === 'jalali') {
      const j = gregorianMonthDayToJalali(monthExact, dayExact);
      monthOfYear = j.month;
      dayOfMonth = j.day;
    }
    return {
      ...base,
      unit: 'year',
      interval: 1,
      minute: minuteExact,
      hour: hourExact,
      monthOfYear,
      dayOfMonth,
      weekdays: [],
      calendar,
    };
  }

  return {
    ...base,
    minute: minuteExact ?? base.minute,
    hour: hourExact ?? base.hour,
    dayOfMonth: dayExact ?? base.dayOfMonth,
    monthOfYear: monthExact ?? base.monthOfYear,
    weekdays,
    calendar,
  };
}

function describeField(field: string, unit: string, names?: readonly string[]): string {
  const raw = field.trim();
  if (raw === '*') {
    return 'every ' + unit;
  }
  if (raw.startsWith('*/')) {
    const step = raw.slice(2);
    const plural = step === '1' ? '' : 's';
    return 'every ' + step + ' ' + unit + plural;
  }
  if (names) {
    const named = describeWeekdayList(raw, names);
    if (named) return named;
  }
  return raw;
}

/** Map cron weekday tokens (lists/ranges) to localized day names. */
function describeWeekdayList(field: string, names: readonly string[]): string | null {
  const days = parseWeekdays(field);
  if (days.length === 0) return null;
  // Mon–Fri compact form
  if (days.length === 5 && days.every((d, i) => d === i + 1)) {
    return `${names[1]}-${names[5]}`;
  }
  return days.map((d) => names[d] ?? String(d)).join(', ');
}

export type CronDescribeLabels = {
  everyMinute: string;
  everyNMinutes: (n: string) => string;
  everyNHours: (n: string) => string;
  everyHour: string;
  everyHourAtMinute: (minute: string) => string;
  everyNHoursAtMinute: (n: string, minute: string) => string;
  everyNDaysAt: (n: string, time: string) => string;
  dailyAt: (time: string) => string;
  atTime: (days: string, time: string) => string;
  everyNMonthsOnDay: (n: string, day: string) => string;
  monthlyOnDay: (day: string) => string;
  annuallyOn: (monthDay: string) => string;
  invalid: string;
  weekdayNames: readonly string[];
};

const DEFAULT_DESCRIBE_LABELS: CronDescribeLabels = {
  everyMinute: 'Every minute',
  everyNMinutes: (n) => `Every ${n} minutes`,
  everyNHours: (n) => `Every ${n} hours`,
  everyHour: 'Every hour',
  everyHourAtMinute: (minute) => `Every hour at :${minute}`,
  everyNHoursAtMinute: (n, minute) => `Every ${n} hours at :${minute}`,
  everyNDaysAt: (n, time) => `Every ${n} days at ${time}`,
  dailyAt: (time) => `Daily at ${time}`,
  atTime: (days, time) => `${days} at ${time}`,
  everyNMonthsOnDay: (n, day) => `Every ${n} months on day ${day}`,
  monthlyOnDay: (day) => `Monthly on day ${day}`,
  annuallyOn: (monthDay) => `Annually on ${monthDay}`,
  invalid: 'Invalid schedule',
  weekdayNames: WEEKDAY_NAMES_EN,
};

function formatClock(hour: string, minute: string): string {
  return hour.padStart(2, '0') + ':' + minute.padStart(2, '0');
}

/** Short human summary for schedule lists and confirmations. */
export function describeCronExpression(cron: string, labels: CronDescribeLabels = DEFAULT_DESCRIBE_LABELS): string {
  const normalized = cron.trim().replace(/\s+/g, ' ');
  const preset = CRON_PRESETS.find((p) => p.cron === normalized);
  if (preset) return preset.label;

  const fields = parseCronExpression(cron);
  if (!fields) return cron.trim() || labels.invalid;

  const minute = fields.minute.trim();
  const hour = fields.hour.trim();
  const day = fields.dayOfMonth.trim();
  const month = fields.month.trim();
  const weekday = fields.dayOfWeek.trim();
  const names = labels.weekdayNames;

  // Every minute: `* * * * *` or `*/1 * * * *`
  if (
    (minute === '*' || minute === '*/1') &&
    hour === '*' &&
    day === '*' &&
    month === '*' &&
    weekday === '*'
  ) {
    return labels.everyMinute;
  }
  if (minute.startsWith('*/') && hour === '*' && day === '*' && month === '*' && weekday === '*') {
    const step = minute.slice(2);
    return step === '1' ? labels.everyMinute : labels.everyNMinutes(step);
  }

  // Every N hours at minute M: `M */N * * *`
  if (
    /^\d+$/.test(minute) &&
    hour.startsWith('*/') &&
    day === '*' &&
    month === '*' &&
    weekday === '*'
  ) {
    const step = hour.slice(2);
    const mm = minute.padStart(2, '0');
    if (step === '1') {
      return minute === '0' ? labels.everyHour : labels.everyHourAtMinute(mm);
    }
    return minute === '0' ? labels.everyNHours(step) : labels.everyNHoursAtMinute(step, mm);
  }

  // Every hour at minute M: `M * * * *`
  if (/^\d+$/.test(minute) && hour === '*' && day === '*' && month === '*' && weekday === '*') {
    return minute === '0' ? labels.everyHour : labels.everyHourAtMinute(minute.padStart(2, '0'));
  }

  // Every N days at H:M: `M H */N * *`
  if (
    /^\d+$/.test(minute) &&
    /^\d+$/.test(hour) &&
    day.startsWith('*/') &&
    month === '*' &&
    weekday === '*'
  ) {
    const step = day.slice(2);
    const time = formatClock(hour, minute);
    return step === '1' ? labels.dailyAt(time) : labels.everyNDaysAt(step, time);
  }

  // Daily at H:M
  if (/^\d+$/.test(minute) && /^\d+$/.test(hour) && day === '*' && month === '*' && weekday === '*') {
    return labels.dailyAt(formatClock(hour, minute));
  }

  // Weekdays / specific weekdays at H:M
  if (/^\d+$/.test(minute) && /^\d+$/.test(hour) && day === '*' && month === '*' && weekday !== '*') {
    const daysLabel = describeWeekdayList(weekday, names) ?? describeField(weekday, 'day', names);
    return labels.atTime(daysLabel, formatClock(hour, minute));
  }

  // Every N months on day D
  if (
    /^\d+$/.test(minute) &&
    /^\d+$/.test(hour) &&
    /^\d+$/.test(day) &&
    month.startsWith('*/') &&
    weekday === '*'
  ) {
    return labels.everyNMonthsOnDay(month.slice(2), day);
  }

  // Monthly on day D
  if (
    /^\d+$/.test(minute) &&
    /^\d+$/.test(hour) &&
    /^\d+$/.test(day) &&
    month === '*' &&
    weekday === '*'
  ) {
    return labels.monthlyOnDay(day);
  }

  // Annually on month/day
  if (
    /^\d+$/.test(minute) &&
    /^\d+$/.test(hour) &&
    /^\d+$/.test(day) &&
    /^\d+$/.test(month) &&
    weekday === '*'
  ) {
    return labels.annuallyOn(`${month}/${day}`);
  }

  // Fallback: only mention fields that are not wildcards
  const parts: string[] = [];
  if (minute !== '*') parts.push(describeField(minute, 'minute'));
  if (hour !== '*') parts.push(describeField(hour, 'hour'));
  if (day !== '*') parts.push(describeField(day, 'day'));
  if (month !== '*') parts.push(describeField(month, 'month'));
  if (weekday !== '*') parts.push(describeField(weekday, 'weekday', names));
  return parts.length > 0 ? parts.join(' · ') : labels.invalid;
}
