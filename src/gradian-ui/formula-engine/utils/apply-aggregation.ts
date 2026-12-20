import {
  applyColumnAggregation,
  applyCommaSeparatedAggregation,
  normalizeDashboardAggregation,
  toFiniteNumber,
} from '@/gradian-ui/analytics/semantic-model/aggregation/column-aggregation-utils';

export function coerceToNumericValues(values: unknown[]): number[] {
  const out: number[] = [];
  for (const v of values) {
    const n = toFiniteNumber(v);
    if (n !== null) out.push(n);
  }
  return out;
}

/**
 * Apply a named aggregation from aggregation-types registry to raw values.
 */
export function applyAggregation(name: string, values: unknown[]): number | string | null {
  const normalized = normalizeDashboardAggregation(name);
  if (!normalized) {
    const lower = String(name ?? '').trim().toLowerCase();
    if (lower === 'countdistinct') {
      const nums = coerceToNumericValues(values);
      return new Set(nums).size;
    }
    return null;
  }

  if (normalized === 'commaSeparated') {
    return applyCommaSeparatedAggregation(values);
  }

  const numeric = coerceToNumericValues(values);
  if (numeric.length === 0) {
    if (normalized === 'count' || normalized === 'distinctCount') return 0;
    return null;
  }

  return applyColumnAggregation(
    numeric.length > 0 ? numeric : values,
    normalized,
  ) as number | null;
}

export function applyAggregationToNumbers(name: string, numericValues: number[]): number {
  const result = applyAggregation(name, numericValues);
  if (typeof result === 'number' && Number.isFinite(result)) return result;
  if (typeof result === 'string') {
    const parsed = Number(result);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}
