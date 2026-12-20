import { formatCustom } from '@/gradian-ui/shared/utils/date-utils';
import { getSupportedLocaleByCode } from '@/gradian-ui/shared/utils/language-availables';

/** Gregorian datetime for process-flow admin surfaces (task inbox, monitoring). */
export const GREGORIAN_ADMIN_DATETIME = 'yyyy-MM-dd HH:mm';

/** Jalali (Shamsi) datetime for process-flow admin surfaces. */
export const JALALI_ADMIN_DATETIME = 'yyyy/MM/dd HH:mm';

export const GREGORIAN_ADMIN_DATE = 'yyyy-MM-dd';
export const JALALI_ADMIN_DATE = 'yyyy/MM/dd';

function isJalaliLocale(localeCode?: string | null): boolean {
  if (!localeCode) return false;
  return getSupportedLocaleByCode(localeCode)?.calendar === 'jalali';
}

function adminDateTimePattern(
  localeCode: string | null | undefined,
  includeTime: boolean,
): string {
  const jalali = isJalaliLocale(localeCode);
  if (!includeTime) {
    return jalali ? JALALI_ADMIN_DATE : GREGORIAN_ADMIN_DATE;
  }
  return jalali ? JALALI_ADMIN_DATETIME : GREGORIAN_ADMIN_DATETIME;
}

/** ISO string → `yyyy-MM-dd HH:mm` (Gregorian) or `yyyy/MM/dd HH:mm` (Jalali), local timezone. */
export function formatAdminTimestamp(
  iso: string | undefined | null,
  localeCode?: string | null,
): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return formatCustom(d, adminDateTimePattern(localeCode, true), localeCode);
}

/** `Date` → admin datetime/date pattern (cards, tables with datetime fields). */
export function formatAdminDateTime(
  date: Date,
  includeTime: boolean,
  localeCode?: string | null,
): string {
  return formatCustom(date, adminDateTimePattern(localeCode, includeTime), localeCode);
}
