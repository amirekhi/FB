import type { DashboardDateCalendarType } from '@/gradian-ui/data-display/types/dashboard-schema';

/** Ordered segments used to build drill category keys (single date column). */
export type DateHierarchyLevelId =
  | 'year'
  | 'quarter'
  | 'month'
  /** Combined year+month bucket (`2026-08` / `1405/05`) for first-axis glance. */
  | 'yearMonth'
  | 'day'
  | 'hour'
  | 'minute'
  | 'datetime';

export type DateHierarchyPreset = {
  id: string;
  /** Translation key in `TRANSLATION_KEYS`. */
  labelKey: string;
  levels: readonly DateHierarchyLevelId[];
};

/**
 * Extensible list: add presets here and matching labels in translations.
 * Default single-day axis is `date` (one level: `day`).
 */
export const DATE_HIERARCHY_PRESETS: readonly DateHierarchyPreset[] = [
  { id: 'date', labelKey: 'DATE_HIERARCHY_DATE', levels: ['day'] as const },
  { id: 'datetime', labelKey: 'DATE_HIERARCHY_DATETIME', levels: ['datetime'] as const },
  /** Single year axis — no drill-down levels. */
  { id: 'year', labelKey: 'DATE_HIERARCHY_YEAR', levels: ['year'] as const },
  { id: 'year-date', labelKey: 'DATE_HIERARCHY_YEAR_DATE', levels: ['year', 'day'] as const },
  {
    id: 'yearmonth-date',
    labelKey: 'DATE_HIERARCHY_YEARMONTH_DATE',
    levels: ['yearMonth', 'day'] as const,
  },
  {
    id: 'date-hour-minute-datetime',
    labelKey: 'DATE_HIERARCHY_DATE_HOUR_MINUTE_DATETIME',
    levels: ['day', 'hour', 'minute', 'datetime'] as const,
  },
  { id: 'year-month-date', labelKey: 'DATE_HIERARCHY_YEAR_MONTH_DATE', levels: ['year', 'month', 'day'] as const },
  {
    id: 'year-month-date-hour',
    labelKey: 'DATE_HIERARCHY_YEAR_MONTH_DATE_HOUR',
    levels: ['year', 'month', 'day', 'hour'] as const,
  },
  { id: 'year-month', labelKey: 'DATE_HIERARCHY_YEAR_MONTH', levels: ['year', 'month'] as const },
  {
    id: 'year-quarter-month-date',
    labelKey: 'DATE_HIERARCHY_YEAR_QUARTER_MONTH_DATE',
    levels: ['year', 'quarter', 'month', 'day'] as const,
  },
] as const;

export const DEFAULT_DATE_HIERARCHY_ID = 'date' as const;

/** English labels (aligned with `translations` default `en`) for AI context and logs. */
const DATE_HIERARCHY_ENGLISH_LABELS: Record<string, string> = {
  date: 'Date',
  datetime: 'Date Time',
  year: 'Year',
  'year-date': 'Year > Date',
  'yearmonth-date': 'Year-Month > Date',
  'date-hour-minute-datetime': 'Date > Hour > Minute > Date Time',
  'year-month-date': 'Year > Month > Date',
  'year-month-date-hour': 'Year > Month > Date > Hour',
  'year-month': 'Year > Month',
  'year-quarter-month-date': 'Year > Quarter > Month > Date',
};

const PRESET_IDS = new Set(DATE_HIERARCHY_PRESETS.map((p) => p.id));

export function parseDateHierarchyId(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_DATE_HIERARCHY_ID;
  const t = raw.trim();
  if (!t || !PRESET_IDS.has(t)) return DEFAULT_DATE_HIERARCHY_ID;
  return t;
}

/** Human-readable English hierarchy name for prompts (e.g. `Date`, `Year > Month > Date`). */
export function getDateHierarchyEnglishLabel(raw: unknown): string {
  const id = parseDateHierarchyId(raw);
  return DATE_HIERARCHY_ENGLISH_LABELS[id] ?? DATE_HIERARCHY_ENGLISH_LABELS.date;
}

export function getDateHierarchyPreset(id: string): DateHierarchyPreset | undefined {
  return DATE_HIERARCHY_PRESETS.find((p) => p.id === id);
}

/** Translation key string for `getT()` — same as `preset.labelKey`. */
export function getDateHierarchyPresetTranslationKey(rawHierarchyId: unknown): string {
  const id = parseDateHierarchyId(rawHierarchyId);
  return getDateHierarchyPreset(id)?.labelKey ?? 'DATE_HIERARCHY_DATE';
}

export function getDateHierarchyLevelCount(id: string): number {
  return getDateHierarchyPreset(id)?.levels.length ?? 1;
}

/** True when a single date category column should use virtual multi-level drill (not default day-only). */
export function isVirtualDateHierarchyDrill(dateHierarchyId: string): boolean {
  return getDateHierarchyLevelCount(dateHierarchyId) > 1;
}

export function parseDashboardDateCalendarType(raw: unknown): DashboardDateCalendarType {
  return raw === 'shamsi' ? 'shamsi' : 'gregorian';
}
