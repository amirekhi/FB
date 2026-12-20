import { formatFormulaResult } from '@/gradian-ui/formula-engine/utils/format-formula-result';
import { resolveFormulaDisplayFormatOptions } from '@/gradian-ui/form-builder/form-elements/utils/field-decimal-utils';
import {
  findMatchingFieldThreshold,
  parseFieldValueAsNumber,
  readFieldThresholds,
  resolveThresholdCaption,
} from '@/gradian-ui/form-builder/form-elements/utils/field-threshold-utils';
import { formatNumber } from '@/gradian-ui/shared/utils';

type FormulaFieldLike = {
  name?: string;
  validation?: Record<string, unknown>;
  formulaConfig?: { format?: 'number' | 'currency' | 'percentage' | 'text'; precision?: number };
  decimalPoints?: number;
};

/**
 * Plain print/PDF label for formula fields — same pattern as sliders:
 * `value · thresholdCaption` (middle dot), no calculator chrome.
 */
export function formatFormulaValuePlainText(
  field: FormulaFieldLike | null | undefined,
  value: unknown,
  opts?: { row?: Record<string, unknown>; schema?: unknown },
): string | null {
  const raw =
    value !== null && value !== undefined && value !== ''
      ? value
      : field?.name && opts?.row
        ? opts.row[field.name]
        : value;

  if (raw === null || raw === undefined || raw === '') {
    return null;
  }

  const displayFormatOptions = resolveFormulaDisplayFormatOptions(field);
  const format = field?.formulaConfig?.format || 'number';

  let valueLabel: string;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    valueLabel = formatFormulaResult(raw, { ...displayFormatOptions, format });
  } else {
    const asNumber = Number(raw);
    if (Number.isFinite(asNumber) && String(raw).trim() !== '') {
      valueLabel = formatFormulaResult(asNumber, { ...displayFormatOptions, format });
    } else {
      valueLabel = String(raw);
    }
  }

  if (!valueLabel) return null;

  const context = {
    formData: opts?.row,
    formSchema: opts?.schema,
  };
  const thresholds = readFieldThresholds(field?.validation);
  const matchValue = parseFieldValueAsNumber(raw) ?? raw;
  const thresholdMatch = findMatchingFieldThreshold(matchValue, thresholds, context);
  const thresholdCaption = thresholdMatch
    ? resolveThresholdCaption(thresholdMatch, context).trim()
    : '';

  return thresholdCaption ? `${valueLabel} · ${thresholdCaption}` : valueLabel;
}

type RatingFieldLike = {
  name?: string;
  validation?: Record<string, unknown>;
};

/**
 * Plain print/PDF label for rating fields — same pattern as sliders/formulas:
 * `value · thresholdCaption` (middle dot), no star chrome.
 */
export function formatRatingValuePlainText(
  field: RatingFieldLike | null | undefined,
  value: unknown,
  opts?: { row?: Record<string, unknown>; schema?: unknown },
): string | null {
  const raw =
    value !== null && value !== undefined && value !== ''
      ? value
      : field?.name && opts?.row
        ? opts.row[field.name]
        : value;

  if (raw === null || raw === undefined || raw === '') {
    return null;
  }

  const numeric = parseFieldValueAsNumber(raw);
  const valueLabel =
    numeric !== null
      ? formatNumber(numeric)
      : typeof raw === 'number' && Number.isFinite(raw)
        ? formatNumber(raw)
        : String(raw).trim();

  if (!valueLabel) return null;

  const context = {
    formData: opts?.row,
    formSchema: opts?.schema,
  };
  const thresholds = readFieldThresholds(field?.validation);
  const matchValue = numeric ?? raw;
  const thresholdMatch = findMatchingFieldThreshold(matchValue, thresholds, context);
  const thresholdCaption = thresholdMatch
    ? resolveThresholdCaption(thresholdMatch, context).trim()
    : '';

  return thresholdCaption ? `${valueLabel} · ${thresholdCaption}` : valueLabel;
}
