import { formatAdminDateTime } from '@/gradian-ui/process-flow-admin/utils/format-admin-timestamp';
import { formatCustom } from '@/gradian-ui/shared/utils/date-utils';
import { getSupportedLocaleByCode } from '@/gradian-ui/shared/utils/language-availables';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';

export type DisplayDateFormatVariant = 'table' | 'process-flow-admin';

/**
 * Gregorian vs Jalali patterns follow `calendar` in `language-availables` for the active language (store when code omitted).
 * Kept in sync with table cells so cards, subtitles, and concatenated role text match {@link formatFieldValue} dates.
 */
export function formatDisplayDateLikeTable(
  date: Date,
  includeTime: boolean,
  localeCode?: string | null,
  variant: DisplayDateFormatVariant = 'table',
): string {
  const code =
    localeCode ??
    useLanguageStore.getState?.()?.language ??
    getDefaultLanguage();

  if (variant === 'process-flow-admin') {
    return formatAdminDateTime(date, includeTime, code);
  }

  const useJalali = getSupportedLocaleByCode(code)?.calendar === 'jalali';
  /** 24-hour clock (no AM/PM). */
  const time24 = 'HH:mm';
  const pattern = useJalali
    ? includeTime
      ? `yyyy/MM/dd ${time24}`
      : 'yyyy/MM/dd'
    : includeTime
      ? `yyyy-MM-dd ${time24}`
      : 'yyyy-MM-dd';
  return formatCustom(date, pattern, code);
}
