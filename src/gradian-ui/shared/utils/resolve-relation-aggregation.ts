import { applyAggregation } from '@/gradian-ui/formula-engine/utils/apply-aggregation';
import { collectKeyValueSubFieldValues } from '@/gradian-ui/form-builder/form-elements/utils/key-value-aggregation.utils';
import { isRelationRowCountAggregation } from '@/gradian-ui/shared/utils/relation-calculation-merge.util';
import { normalizeDashboardAggregation } from '@/gradian-ui/analytics/semantic-model/aggregation/column-aggregation-utils';
import type { RelationCalculationSpec } from '@/gradian-ui/shared/types/relation-calculation-spec';

export interface ResolveRelationAggregationInput {
  spec: Pick<
    RelationCalculationSpec,
    'fieldName' | 'keyValueSubField' | 'aggregationType'
  >;
  /** Raw field values from related target rows (one entry per row, or expanded key-value sub-values). */
  fieldValues: unknown[];
  /** When true, `fieldValues` are already flattened sub-field values. */
  valuesAreExpanded?: boolean;
  relatedCount?: number;
}

/**
 * Isomorphic relation aggregation compute used by formula runtime and relation enrichment.
 * Does not load relations or schemas — callers supply collected values.
 */
export function resolveRelationAggregationValue(
  input: ResolveRelationAggregationInput,
): number | string | null {
  const fieldKey = String(input.spec.fieldName ?? '').trim();
  const semanticAgg = normalizeDashboardAggregation(input.spec.aggregationType);
  const isRowCountMode =
    !fieldKey &&
    isRelationRowCountAggregation(input.spec.aggregationType) &&
    (semanticAgg === 'count' || semanticAgg === 'distinctCount');

  if (isRowCountMode) {
    const count = input.relatedCount ?? input.fieldValues.length;
    return semanticAgg === 'distinctCount'
      ? new Set(input.fieldValues.map((v) => String(v))).size
      : count;
  }

  let values = input.fieldValues;
  if (!input.valuesAreExpanded) {
    const subFieldKey = String(input.spec.keyValueSubField ?? '').trim();
    if (subFieldKey) {
      values = input.fieldValues.flatMap((raw) =>
        collectKeyValueSubFieldValues(raw, subFieldKey),
      );
    }
  }

  return applyAggregation(input.spec.aggregationType, values);
}
