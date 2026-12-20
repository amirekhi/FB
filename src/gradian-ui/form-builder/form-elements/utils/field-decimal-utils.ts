type FieldWithDecimalPoints = {
  validation?: Record<string, unknown>;
  decimalPoints?: number;
  formulaConfig?: { precision?: number };
};

export type DecimalFormatConfig = {
  decimalPoints?: number;
  decimalPointIsMandatory: boolean;
};

function parseDecimalPoints(value: unknown): number | null {
  if (typeof value === 'number' && !Number.isNaN(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (!Number.isNaN(parsed)) {
      return parsed;
    }
  }
  return null;
}

/** Resolve display decimal places from field validation (default: 2). */
export function resolveFieldDecimalPoints(
  field: FieldWithDecimalPoints | undefined | null,
  defaultValue = 2,
): number {
  const fromValidation = parseDecimalPoints(field?.validation?.decimalPoints);
  if (fromValidation !== null) {
    return fromValidation;
  }

  const fromConfig = parseDecimalPoints(field?.decimalPoints);
  if (fromConfig !== null) {
    return fromConfig;
  }

  // Legacy formula schemas may still store decimal places on formulaConfig.precision.
  const fromLegacyFormulaPrecision = parseDecimalPoints(field?.formulaConfig?.precision);
  if (fromLegacyFormulaPrecision !== null) {
    return fromLegacyFormulaPrecision;
  }

  return defaultValue;
}

/** When true, always pad/round to exactly `decimalPoints` (e.g. 12.50000). */
export function resolveFieldDecimalPointIsMandatory(
  field: FieldWithDecimalPoints | undefined | null,
): boolean {
  return field?.validation?.decimalPointIsMandatory === true;
}

/** Default true; reads `showThousandSeparator` or legacy `useThousandSeparator` from config or validation. */
export function resolveShowThousandSeparator(
  config: Record<string, unknown> | undefined | null,
): boolean {
  const validation =
    config?.validation && typeof config.validation === 'object'
      ? (config.validation as Record<string, unknown>)
      : undefined;

  const fromShow = config?.showThousandSeparator ?? validation?.showThousandSeparator;
  const fromLegacy = config?.useThousandSeparator ?? validation?.useThousandSeparator;
  const resolved = fromShow ?? fromLegacy;

  if (resolved === undefined) {
    return true;
  }
  return resolved !== false;
}

export function resolveNumberInputDecimalConfig(
  config: FieldWithDecimalPoints | undefined | null,
): DecimalFormatConfig {
  const decimalPointsRaw = config?.validation?.decimalPoints ?? config?.decimalPoints;
  const decimalPoints = parseDecimalPoints(decimalPointsRaw);
  return {
    decimalPoints: decimalPoints ?? undefined,
    decimalPointIsMandatory: resolveFieldDecimalPointIsMandatory(config),
  };
}

export type FormulaDisplayFormatOptions = {
  decimalPoints: number;
  decimalPointIsMandatory: boolean;
  showThousandSeparator: boolean;
};

/** Resolve formula result display formatting from field validation (mirrors number input). */
export function resolveFormulaDisplayFormatOptions(
  field: FieldWithDecimalPoints | undefined | null,
  defaultDecimalPoints = 2,
): FormulaDisplayFormatOptions {
  const validation =
    field?.validation && typeof field.validation === 'object'
      ? (field.validation as Record<string, unknown>)
      : undefined;

  return {
    decimalPoints: resolveFieldDecimalPoints(field, defaultDecimalPoints),
    decimalPointIsMandatory: resolveFieldDecimalPointIsMandatory(field),
    showThousandSeparator: resolveShowThousandSeparator({
      ...(field as Record<string, unknown> | undefined),
      validation,
    }),
  };
}

export function trimDecimalTrailingZeros(formatted: string): string {
  if (!formatted.includes('.')) return formatted;
  return formatted.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
}

export function roundToDecimalPoints(num: number, decimalPoints: number): number {
  const factor = 10 ** decimalPoints;
  return Math.round(num * factor) / factor;
}

/** Truncate toward zero — keeps user-entered digits without rounding up. */
export function truncateToDecimalPoints(num: number, decimalPoints: number): number {
  const factor = 10 ** decimalPoints;
  return Math.trunc(num * factor) / factor;
}

export function formatDecimalString(
  num: number,
  decimalPoints: number,
  mandatory: boolean,
): string {
  const normalized = mandatory
    ? roundToDecimalPoints(num, decimalPoints)
    : truncateToDecimalPoints(num, decimalPoints);
  const fixed = normalized.toFixed(decimalPoints);
  return mandatory ? fixed : trimDecimalTrailingZeros(fixed);
}
