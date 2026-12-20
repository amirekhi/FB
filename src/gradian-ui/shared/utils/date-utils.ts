import { formatDistanceToNow, format, startOfDay, isPast, differenceInMonths } from 'date-fns';
import type { Locale } from 'date-fns';
import { DATE_FNS_LOCALE_MAP, resolveDateFnsLocale } from './date-fns-locales';
import { faIR } from 'date-fns/locale/fa-IR';
import { isRTL } from './translation-utils';
import { format as formatJalali, formatDistanceToNow as formatDistanceToNowJalali } from 'date-fns-jalali';
import { faIR as faIRJalali } from 'date-fns-jalali/locale/fa-IR';
import { getSupportedLocaleByCode } from './language-availables';

export { SUPPORTED_LOCALES } from './language-availables';

const LOCALE_MAP = DATE_FNS_LOCALE_MAP;

export { resolveDateFnsLocale };

/** True when the app locale (from `language-availables`) uses Jalali/Shamsi for dates. */
function isPersianLocale(localeCode?: string | null): boolean {
  if (!localeCode) return false;
  return getSupportedLocaleByCode(localeCode)?.calendar === 'jalali';
}

/** Long Jalali date without fa-IR ordinal suffix (avoids `26-ام اردیبهشت`). */
const JALALI_LONG_DATE = 'd MMMM yyyy';
const JALALI_LONG_DATETIME = 'd MMMM yyyy، HH:mm:ss';
/** Full month name (e.g. مرداد, not مرد) for tooltips and compact datetime. */
const JALALI_SHORT_DATETIME = 'd MMMM yyyy، HH:mm';

function formatJalaliPlain(date: Date, pattern: string): string {
  return formatJalali(date, pattern, { locale: faIRJalali });
}

/**
 * Removes Persian ordinal "-ام" produced by date-fns localized patterns (PP/PPP/PPpp).
 * @example `26-ام اردیبهشت 1405` → `26 اردیبهشت 1405`
 */
export function stripJalaliOrdinalSuffix(text: string): string {
  return text
    .replace(/(\d)\s*[-–]\s*ام\s+/gu, '$1 ')
    .replace(/(\d)\s*ام\s*[-–]\s*/gu, '$1 ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function formatJalaliWithPattern(date: Date, pattern: string): string {
  if (pattern === 'PPP') return formatJalaliPlain(date, JALALI_LONG_DATE);
  if (pattern === 'PPpp') return formatJalaliPlain(date, JALALI_LONG_DATETIME);
  if (pattern === 'PP' || pattern === 'P') return formatJalaliPlain(date, 'd MMM yyyy');
  return stripJalaliOrdinalSuffix(formatJalaliPlain(date, pattern));
}

/** Resolves a locale code (e.g. "en", "en-US") to a date-fns Locale. */
export function getLocale(localeCode?: string | null): Locale {
  return resolveDateFnsLocale(localeCode);
}

/**
 * Returns whether the given locale is RTL (e.g. Arabic, Persian).
 * Use when rendering date/time tooltips so the tooltip content has dir="rtl".
 */
export function isLocaleRTL(localeCode?: string | null): boolean {
  if (!localeCode) return false;
  const lang = localeCode.split('-')[0];
  return isRTL(lang);
}

/**
 * Formats a date as a relative time (e.g., "11 months ago", "حدود ۴ ساعت پیش" in fa)
 * @param date - The date to format
 * @param options - Optional: addSuffix (default true), localeCode (e.g. 'en', 'fa', 'ar') for translation
 * @returns Formatted relative time string
 */
export function formatRelativeTime(
  date: Date | string,
  options?: { addSuffix?: boolean; localeCode?: string | null }
): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  if (isPersianLocale(options?.localeCode)) {
    return formatDistanceToNowJalali(dateObj, {
      addSuffix: options?.addSuffix ?? true,
      locale: faIRJalali,
    });
  }
  const locale = getLocale(options?.localeCode);
  return formatDistanceToNow(dateObj, {
    addSuffix: options?.addSuffix ?? true,
    locale,
  });
}

/**
 * Formats a date in a readable format (e.g., "December 10, 2024 at 11:00 AM")
 * @param date - The date to format
 * @param localeCode - Optional language code (e.g. 'en', 'fa') for localized output
 */
export function formatFullDate(date: Date | string, localeCode?: string | null): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  if (isPersianLocale(localeCode)) {
    return formatJalaliPlain(dateObj, JALALI_LONG_DATETIME);
  }
  return format(dateObj, 'PPpp', { locale: getLocale(localeCode) });
}

/**
 * Formats a date in a short format (e.g., "Dec 10, 2024 11:00 AM")
 */
export function formatShortDate(date: Date | string, localeCode?: string | null): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  if (isPersianLocale(localeCode)) {
    return formatJalaliPlain(dateObj, JALALI_SHORT_DATETIME);
  }
  return format(dateObj, 'MMMM dd, yyyy HH:mm', { locale: getLocale(localeCode) });
}

/**
 * Formats a date with date and time (e.g., "December 10, 2024 11:00", or Jalali for fa)
 */
export function formatDateTime(date: Date | string, localeCode?: string | null): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  if (isPersianLocale(localeCode)) {
    return formatJalaliPlain(dateObj, JALALI_SHORT_DATETIME);
  }
  return format(dateObj, 'MMMM dd, yyyy HH:mm', { locale: getLocale(localeCode) });
}

/**
 * Returns a filename-safe timestamp for "now" (or the given date), e.g. "2026-03-09_14-30-00".
 * Use for export filenames like Gradian_Label_Export_{timestamp}.png.
 */
export function getExportTimestamp(date?: Date | string): string {
  const d = date ? (typeof date === 'string' ? new Date(date) : date) : new Date();
  return format(d, 'yyyy-MM-dd_HH-mm-ss');
}

/**
 * Local calendar date as `yyyy-MM-dd`.
 * Prefer this over `date.toISOString().slice(0, 10)` — UTC slicing shifts the day
 * west of UTC (and for Iran UTC+3:30, local midnight becomes the previous UTC date).
 */
export function formatLocalDateIso(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

/**
 * Parse a date-only `yyyy-MM-dd` as a stable local calendar day (noon).
 * Full datetime strings keep their original instant via `new Date(value)`.
 * Avoid `new Date('yyyy-MM-dd')` — that is UTC midnight and shifts the day in west-of-UTC zones.
 */
export function parseLocalDateIso(value?: string | null): Date | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const d = new Date(`${trimmed}T12:00:00`);
    return Number.isNaN(d.getTime()) ? undefined : d;
  }
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** Local noon on the same calendar day — safe for date-only pickers vs UTC serialization. */
export function toLocalNoon(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0);
}

/**
 * Formats a date for display (e.g., "December 10, 2024")
 */
export function formatDate(date: Date | string, localeCode?: string | null): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  if (isPersianLocale(localeCode)) {
    return formatJalaliPlain(dateObj, JALALI_LONG_DATE);
  }
  return format(dateObj, 'PPP', { locale: getLocale(localeCode) });
}

/**
 * Formats a date with time only (e.g., "11:00 AM")
 */
export function formatTime(date: Date | string, localeCode?: string | null): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  return format(dateObj, 'p', { locale: getLocale(localeCode) });
}

/**
 * Creates a formatted "Created" label with relative time and full date for tooltip
 * @param date - The date to format
 * @param localeCode - Optional language code (e.g. 'en', 'fa') for localized output
 * @returns Object with display text and tooltip text
 */
export function formatCreatedLabel(date: Date | string, localeCode?: string | null): {
  display: string;
  tooltip: string;
  /** @deprecated Use `tooltip` instead. Kept for backward compatibility. */
  title: string;
} {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  const tooltipText = formatFullDate(dateObj, localeCode);
  return {
    display: formatRelativeTime(dateObj, { addSuffix: true, localeCode }),
    tooltip: tooltipText,
    title: tooltipText,
  };
}

/**
 * Formats a date with custom format string
 */
export function formatCustom(
  date: Date | string,
  formatString: string,
  localeCode?: string | null
): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  if (isPersianLocale(localeCode)) {
    return formatJalaliWithPattern(dateObj, formatString);
  }
  return format(dateObj, formatString, { locale: getLocale(localeCode) });
}

/**
 * Formats a date with date and time, with fallback for null/empty values
 * @param dateString - The date string to format (can be null or empty)
 * @param fallback - Fallback text when date is null/empty (default: 'Never')
 * @returns Formatted date string or fallback
 * 
 * @example
 * formatDateTimeWithFallback('2024-12-10T10:30:00Z') // "Dec 10, 2024 10:30 AM"
 * formatDateTimeWithFallback(null) // "Never"
 * formatDateTimeWithFallback(null, 'Not set') // "Not set"
 */
export function formatDateTimeWithFallback(
  dateString: string | null | undefined,
  fallback: string = 'Never'
): string {
  if (!dateString) return fallback;
  
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return fallback;
    
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).format(date);
  } catch {
    return fallback;
  }
}

/**
 * GS1 Application Identifiers that represent expiry/use-by dates.
 * When the date is in the past, show "expired" in red in GS1 dialogs.
 */
export const GS1_DATE_AI_EXPIRY: readonly string[] = ['17'];

/** Urgency for expiry display: expired (red), soon ≤3 months (amber), ok >3 months (emerald). */
export type GS1ExpiryUrgency = 'expired' | 'soon' | 'ok';

const EXPIRY_SOON_MONTHS = 3;

/**
 * Formats a GS1 date (e.g. AI 17 use-by) with a friendly relative part.
 * @param date - The parsed date (e.g. use-by)
 * @param localeCode - Optional locale for formatDistanceToNow
 * @param labels - Optional translated status words (defaults to English)
 * @returns dateText, relativeText (e.g. "expired (2 days ago)" or "(expires in 11 months)"), expired, and urgency for styling
 */
export function formatGS1DateFriendly(
  date: Date,
  localeCode?: string | null,
  labels?: { expired?: string; expires?: string }
): {
  dateText: string;
  relativeText: string;
  expired: boolean;
  urgency: GS1ExpiryUrgency;
} {
  const dateOnly = startOfDay(date);
  const today = startOfDay(new Date());
  const expired = isPast(dateOnly) && dateOnly.getTime() !== today.getTime();
  const dateText = format(date, 'yyyy-MM-dd');
  const locale = getLocale(localeCode);
  const relative = formatDistanceToNow(date, { addSuffix: true, locale });
  const expiredLabel = labels?.expired?.trim() || 'expired';
  const expiresLabel = labels?.expires?.trim() || 'expires';
  const relativeText = expired
    ? `${expiredLabel} (${relative})`
    : `(${expiresLabel} ${relative})`;
  const monthsUntil = differenceInMonths(dateOnly, today);
  const urgency: GS1ExpiryUrgency = expired
    ? 'expired'
    : monthsUntil <= EXPIRY_SOON_MONTHS
      ? 'soon'
      : 'ok';
  return { dateText, relativeText, expired, urgency };
}

/**
 * Gets the current date and time in format: yyyy-MM-dd HH:mm:ss[.ms]
 * Useful for AI prompts and time-related analytics
 * @param includeMilliseconds - When true (default), append milliseconds; when false, format is yyyy-MM-dd HH:mm:ss
 * @returns Formatted date/time string (e.g., "2025-01-22 14:30:45.123" or "2025-01-22 14:30:45")
 */
export function getCurrentDateTime(includeMilliseconds: boolean = true): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const base = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  if (!includeMilliseconds) return base;
  const ms = String(now.getMilliseconds()).padStart(3, '0');
  return `${base}.${ms}`;
}

/**
 * Current date and time as digits only (no dashes, colons, or spaces).
 * Suitable for barcode encoding (e.g. EAN) where only numeric content is desired.
 * @param date - Optional date to format; defaults to now
 * @returns String like "20250306143025" (yyyyMMddHHmmss)
 */
export function getBarcodeTime(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${year}${month}${day}${hours}${minutes}${seconds}`;
}

/** Re-export chart date parsing used by dashboards and analytics. */
export { parseRowToDate } from '@/gradian-ui/analytics/charts/shared/utils/chart-date-utils';
export type { DashboardDateCalendarType } from '@/gradian-ui/data-display/types/dashboard-schema';

