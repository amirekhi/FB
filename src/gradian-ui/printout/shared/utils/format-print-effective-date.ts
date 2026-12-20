import { format, parseISO, isValid } from 'date-fns';

export const DEFAULT_PRINT_DOCUMENT_DATE_FORMAT = 'dd.MM.yyyy';

export function formatPrintEffectiveDate(
  isoDate: string | undefined,
  dateFormat: string,
): string {
  if (!isoDate?.trim()) {
    return '';
  }

  try {
    const parsed = parseISO(isoDate.trim());
    if (!isValid(parsed)) {
      return '';
    }
    return format(parsed, dateFormat || DEFAULT_PRINT_DOCUMENT_DATE_FORMAT);
  } catch {
    return '';
  }
}

export function toIsoDateString(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
