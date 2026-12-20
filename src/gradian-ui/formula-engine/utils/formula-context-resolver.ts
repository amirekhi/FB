import {
  extractValueFromContext,
  type DynamicContextData,
  type DynamicContextKey,
} from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import { toFiniteNumber } from '@/gradian-ui/analytics/semantic-model/aggregation/column-aggregation-utils';

/**
 * Resolve a dynamic context path to a numeric value for formula evaluation.
 */
export function resolveNumericFromContext(
  contextKey: DynamicContextKey,
  path: string,
  data?: DynamicContextData,
): number {
  const raw = extractValueFromContext(contextKey, path, data);
  if (raw === '') return 0;
  const n = toFiniteNumber(raw);
  return n !== null ? n : 0;
}

export function coerceContextValueToNumber(value: unknown): number {
  const n = toFiniteNumber(value);
  return n !== null ? n : 0;
}
