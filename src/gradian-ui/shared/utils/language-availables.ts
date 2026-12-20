/**
 * Supported app locales/languages.
 * Use in LanguageSelector, TranslationDialog, and anywhere a locale list is needed.
 * When NEXT_PUBLIC_AVAILABLE_LANGUAGES is set (e.g. "en,fa,ar"), only those codes are shown.
 * When unset or empty, all supported locales are shown.
 */

import { getAvailableLanguageCodes } from '@/gradian-ui/shared/configs/env-config';

/** Weekday keys shared with date pickers / mega calendar (Sun=0 … Sat=6 in date-fns). */
export type CalendarWeekdayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

export type CalendarWeekDefaults = {
  firstWeekDay: CalendarWeekdayKey;
  /** Weekly holidays / weekend days. */
  holidayDays: readonly CalendarWeekdayKey[];
  /** date-fns weekday numbers for EventCalendar `weekendDays` (0=Sun). */
  weekendDays: readonly number[];
};

/** Shamsi/Jalali: week starts Saturday; holidays Thursday + Friday. */
export const JALALI_CALENDAR_WEEK_DEFAULTS: CalendarWeekDefaults = {
  firstWeekDay: 'sat',
  holidayDays: ['thu', 'fri'],
  weekendDays: [4, 5],
};

/** Gregorian: week starts Sunday; holidays Saturday + Sunday. */
export const GREGORIAN_CALENDAR_WEEK_DEFAULTS: CalendarWeekDefaults = {
  firstWeekDay: 'sun',
  holidayDays: ['sat', 'sun'],
  weekendDays: [6, 0],
};

const WEEKDAY_TO_DATE_FNS: Record<CalendarWeekdayKey, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

export type SupportedLocale = {
  code: string;
  label: string;
  isRTL: boolean;
  locale: string;
  /** ISO 3166-1 alpha-2 country code for flag-icons (e.g. 'us', 'ir'). When set, LanguageSelector shows flag instead of icon. */
  flag?: string;
  /** Calendar system for date picker and formatting: gregorian or jalali (e.g. Persian). */
  calendar?: 'gregorian' | 'jalali';
  /** BCP 47 locale for calendar/date formatting (e.g. 'fa-IR' for Jalali). When calendar is jalali, use this for correct date parts (year/month/day) in the picker. */
  calendarLocale?: string;
  /** First day of the week for this locale’s calendar. */
  firstWeekDay?: CalendarWeekdayKey;
  /** Weekly holidays for this locale’s calendar. */
  holidayDays?: readonly CalendarWeekdayKey[];
};

const ALL_SUPPORTED_LOCALES: SupportedLocale[] = [
  {
    code: 'en',
    label: 'English',
    isRTL: false,
    locale: 'en-US',
    flag: 'gb',
    calendar: 'gregorian',
    firstWeekDay: GREGORIAN_CALENDAR_WEEK_DEFAULTS.firstWeekDay,
    holidayDays: GREGORIAN_CALENDAR_WEEK_DEFAULTS.holidayDays,
  },
  {
    code: 'fa',
    label: 'فارسی',
    isRTL: true,
    locale: 'fa-IR',
    flag: 'ir',
    calendar: 'jalali',
    calendarLocale: 'fa-IR',
    firstWeekDay: JALALI_CALENDAR_WEEK_DEFAULTS.firstWeekDay,
    holidayDays: JALALI_CALENDAR_WEEK_DEFAULTS.holidayDays,
  },
  {
    code: 'ar',
    label: 'العربية',
    isRTL: true,
    locale: 'ar',
    flag: 'sa',
    calendar: 'gregorian',
    firstWeekDay: GREGORIAN_CALENDAR_WEEK_DEFAULTS.firstWeekDay,
    holidayDays: GREGORIAN_CALENDAR_WEEK_DEFAULTS.holidayDays,
  },
  {
    code: 'tr',
    label: 'Türkçe',
    isRTL: false,
    locale: 'tr',
    flag: 'tr',
    calendar: 'gregorian',
    firstWeekDay: GREGORIAN_CALENDAR_WEEK_DEFAULTS.firstWeekDay,
    holidayDays: GREGORIAN_CALENDAR_WEEK_DEFAULTS.holidayDays,
  },
  {
    code: 'de',
    label: 'Deutsch',
    isRTL: false,
    locale: 'de',
    flag: 'de',
    calendar: 'gregorian',
    firstWeekDay: GREGORIAN_CALENDAR_WEEK_DEFAULTS.firstWeekDay,
    holidayDays: GREGORIAN_CALENDAR_WEEK_DEFAULTS.holidayDays,
  },
  {
    code: 'fr',
    label: 'Français',
    isRTL: false,
    locale: 'fr',
    flag: 'fr',
    calendar: 'gregorian',
    firstWeekDay: GREGORIAN_CALENDAR_WEEK_DEFAULTS.firstWeekDay,
    holidayDays: GREGORIAN_CALENDAR_WEEK_DEFAULTS.holidayDays,
  },
  {
    code: 'es',
    label: 'Español',
    isRTL: false,
    locale: 'es',
    flag: 'es',
    calendar: 'gregorian',
    firstWeekDay: GREGORIAN_CALENDAR_WEEK_DEFAULTS.firstWeekDay,
    holidayDays: GREGORIAN_CALENDAR_WEEK_DEFAULTS.holidayDays,
  },
  {
    code: 'it',
    label: 'Italiano',
    isRTL: false,
    locale: 'it',
    flag: 'it',
    calendar: 'gregorian',
    firstWeekDay: GREGORIAN_CALENDAR_WEEK_DEFAULTS.firstWeekDay,
    holidayDays: GREGORIAN_CALENDAR_WEEK_DEFAULTS.holidayDays,
  },
  {
    code: 'ru',
    label: 'Русский',
    isRTL: false,
    locale: 'ru',
    flag: 'ru',
    calendar: 'gregorian',
    firstWeekDay: GREGORIAN_CALENDAR_WEEK_DEFAULTS.firstWeekDay,
    holidayDays: GREGORIAN_CALENDAR_WEEK_DEFAULTS.holidayDays,
  },
];

const availableCodes = getAvailableLanguageCodes();
const filterByEnv = availableCodes.length > 0;

/** Locales available in the app. All when AVAILABLE_LANGUAGES is unset; otherwise only env-listed codes. */
export const SUPPORTED_LOCALES: SupportedLocale[] = filterByEnv
  ? ALL_SUPPORTED_LOCALES.filter((item) => availableCodes.includes(item.code))
  : [...ALL_SUPPORTED_LOCALES];

/** Get supported locale by language code (from env-filtered list first, then full list). */
export function getSupportedLocaleByCode(code: string): SupportedLocale | undefined {
  const normalized = code?.split('-')[0]?.toLowerCase() ?? '';
  return SUPPORTED_LOCALES.find((s) => s.code === normalized || s.code === code) ??
    ALL_SUPPORTED_LOCALES.find((s) => s.code === normalized || s.code === code);
}

/** True when the language store locale uses Jalali/Shamsi dates (e.g. `fa`). */
export function isJalaliAppLanguage(localeCode?: string | null): boolean {
  if (!localeCode) return false;
  return getSupportedLocaleByCode(localeCode)?.calendar === 'jalali';
}

/** Chart/dashboard calendar id derived from the selected UI language. */
export function dashboardCalendarFromLanguage(
  localeCode?: string | null,
): 'gregorian' | 'shamsi' {
  return isJalaliAppLanguage(localeCode) ? 'shamsi' : 'gregorian';
}

type CalendarSystemId = 'gregorian' | 'jalali' | 'shamsi' | 'persian';

/** Week-start + weekend defaults for a calendar system (Shamsi vs Gregorian). */
export function getCalendarWeekDefaults(
  calendar?: CalendarSystemId | null,
): CalendarWeekDefaults {
  if (calendar === 'jalali' || calendar === 'shamsi' || calendar === 'persian') {
    return JALALI_CALENDAR_WEEK_DEFAULTS;
  }
  return GREGORIAN_CALENDAR_WEEK_DEFAULTS;
}

/** Week-start + weekend defaults for a UI language (uses locale calendar, then overrides). */
export function getCalendarWeekDefaultsForLanguage(
  localeCode?: string | null,
): CalendarWeekDefaults {
  const supported = getSupportedLocaleByCode(localeCode ?? '');
  const base = getCalendarWeekDefaults(supported?.calendar);
  if (!supported) return base;

  const firstWeekDay = supported.firstWeekDay ?? base.firstWeekDay;
  const holidayDays = supported.holidayDays?.length
    ? supported.holidayDays
    : base.holidayDays;
  const weekendDays = holidayDays.map((d) => WEEKDAY_TO_DATE_FNS[d]);

  return { firstWeekDay, holidayDays, weekendDays };
}

function normalizeLanguageCode(code: string | null | undefined): string {
  return (code ?? '').split('-')[0]?.toLowerCase() ?? '';
}

/**
 * Resolve a language code against SUPPORTED_LOCALES (env-filtered when set).
 * Falls back to `fallback`, then the first supported locale, then `en`.
 */
export function resolveAppLanguageCode(
  code: string | null | undefined,
  fallback: string,
): string {
  const normalized = normalizeLanguageCode(code);
  if (normalized && getSupportedLocaleByCode(normalized)) return normalized;

  const fb = normalizeLanguageCode(fallback);
  if (fb && getSupportedLocaleByCode(fb)) return fb;

  return SUPPORTED_LOCALES[0]?.code ?? ALL_SUPPORTED_LOCALES[0]?.code ?? 'en';
}

/**
 * Extract language codes from a tenant `availableLanguages` picker value
 * (`[{ id, label }, ...]` or plain code strings).
 */
export function extractLanguageCodesFromTenantField(value: unknown): string[] {
  if (!Array.isArray(value) || value.length === 0) return [];

  const codes: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    let raw = '';
    if (typeof item === 'string') {
      raw = item;
    } else if (item && typeof item === 'object' && 'id' in item) {
      raw = String((item as { id?: unknown }).id ?? '');
    }
    const code = normalizeLanguageCode(raw);
    if (!code || seen.has(code)) continue;
    seen.add(code);
    codes.push(code);
  }
  return codes;
}

/**
 * Map language codes to SupportedLocale rows (order preserved).
 * Unknown codes are skipped. Empty input → env-filtered SUPPORTED_LOCALES.
 */
export function getSupportedLocalesForLanguageCodes(
  codes: readonly string[],
): SupportedLocale[] {
  if (!codes.length) return [...SUPPORTED_LOCALES];

  const locales: SupportedLocale[] = [];
  const seen = new Set<string>();
  for (const raw of codes) {
    const locale = getSupportedLocaleByCode(raw);
    if (!locale || seen.has(locale.code)) continue;
    seen.add(locale.code);
    locales.push(locale);
  }
  return locales.length > 0 ? locales : [...SUPPORTED_LOCALES];
}

/**
 * Locales for TranslationDialog / language pickers for a tenant record.
 * Uses `availableLanguages` when present; otherwise falls back to SUPPORTED_LOCALES.
 */
export function resolveSupportedLocalesForTenant(
  tenant: { availableLanguages?: unknown } | null | undefined,
): SupportedLocale[] {
  const codes = extractLanguageCodesFromTenantField(tenant?.availableLanguages);
  return getSupportedLocalesForLanguageCodes(codes);
}
