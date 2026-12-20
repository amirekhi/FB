import {
  formatDecimalString,
  roundToDecimalPoints,
  truncateToDecimalPoints,
} from '@/gradian-ui/form-builder/form-elements/utils/field-decimal-utils';

export type FormulaResultFormat = 'number' | 'currency' | 'percentage' | 'text';

export interface FormatFormulaResultOptions {
  decimalPoints?: number;
  format?: FormulaResultFormat;
  locale?: string;
  /** Default: true */
  showThousandSeparator?: boolean;
  /** When true, always pad to exactly `decimalPoints` decimal places. */
  decimalPointIsMandatory?: boolean;
}

/** Format a formula evaluation result with optional thousand separators and decimal rules. */
export function formatFormulaResult(
  value: unknown,
  options?: FormatFormulaResultOptions,
): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return String(value);
  }

  const decimalPoints = options?.decimalPoints ?? 2;
  const format = options?.format ?? 'number';
  const locale = options?.locale ?? 'en-US';
  const showThousandSeparator = options?.showThousandSeparator !== false;
  const decimalPointIsMandatory = options?.decimalPointIsMandatory === true;

  const normalized = decimalPointIsMandatory
    ? roundToDecimalPoints(value, decimalPoints)
    : truncateToDecimalPoints(value, decimalPoints);

  let formatted: string;
  if (showThousandSeparator) {
    formatted = new Intl.NumberFormat(locale, {
      useGrouping: true,
      minimumFractionDigits: decimalPointIsMandatory ? decimalPoints : 0,
      maximumFractionDigits: decimalPoints,
    }).format(normalized);
  } else {
    formatted = formatDecimalString(normalized, decimalPoints, decimalPointIsMandatory);
  }

  return format === 'percentage' ? `${formatted}%` : formatted;
}
