import type { RelationCalculationSpec } from '@/gradian-ui/shared/types/relation-calculation-spec';
import { MAX_RELATION_CALCULATION_SPECS } from '@/gradian-ui/shared/types/relation-calculation-spec';

/** `count` / `countdistinct` may run without a field (counts related rows). */
export function isRelationRowCountAggregation(aggregationType: string | undefined | null): boolean {
  const a = String(aggregationType ?? '').trim().toLowerCase();
  return a === 'count' || a === 'countdistinct';
}

function pushSpecFromObject(o: Record<string, unknown>, out: RelationCalculationSpec[]) {
  const otherSchemaId = String(o.otherSchemaId ?? '').trim();
  const relationTypeId = String(o.relationTypeId ?? '').trim();
  const fieldName = String(o.fieldName ?? '').trim();
  const aggregationType = String(o.aggregationType ?? '').trim();
  const keyValueSubField = String(o.keyValueSubField ?? '').trim();
  if (!otherSchemaId || !relationTypeId || !aggregationType) return;
  if (!fieldName && !isRelationRowCountAggregation(aggregationType)) return;
  if (keyValueSubField && !fieldName) return;
  out.push({
    otherSchemaId,
    relationTypeId,
    fieldName,
    aggregationType,
    ...(keyValueSubField ? { keyValueSubField } : {}),
  });
}

export function parseCalculationArrayParam(raw: string | null | undefined): RelationCalculationSpec[] | null {
  if (raw == null || String(raw).trim() === '') return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(String(raw));
  } catch {
    return null;
  }
  if (!Array.isArray(parsed)) return null;
  const out: RelationCalculationSpec[] = [];
  for (const item of parsed.slice(0, MAX_RELATION_CALCULATION_SPECS)) {
    if (!item || typeof item !== 'object') continue;
    pushSpecFromObject(item as Record<string, unknown>, out);
  }
  return out.length > 0 ? out : null;
}

/** URL `calculationArray` wins when non-empty; otherwise use `schema.listRelationCalculations`. */
export function mergeCalculationSpecsFromRequestAndSchema(
  calculationArrayParam: string | null,
  schemaList: unknown,
): RelationCalculationSpec[] | null {
  const fromUrl = parseCalculationArrayParam(calculationArrayParam);
  if (fromUrl && fromUrl.length > 0) return fromUrl;
  if (!Array.isArray(schemaList) || schemaList.length === 0) return null;
  const out: RelationCalculationSpec[] = [];
  for (const item of schemaList.slice(0, MAX_RELATION_CALCULATION_SPECS)) {
    if (!item || typeof item !== 'object') continue;
    pushSpecFromObject(item as Record<string, unknown>, out);
  }
  return out.length > 0 ? out : null;
}

/**
 * Whether relation-calculation enrichment should run. Default **true** when the param is absent.
 * Use `includeRelationCalculations=false` on list/detail requests to skip work for performance.
 */
export function isIncludeRelationCalculationsParam(raw: string | null | undefined): boolean {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'false' || s === '0' || s === 'no' || s === 'off') return false;
  return true;
}

/**
 * Resolves specs for demo enrichment: when `includeRelationCalculations` is false, returns **null**
 * immediately (no `calculationArray` JSON parse). When true, same rules as
 * {@link mergeCalculationSpecsFromRequestAndSchema}.
 */
export function resolveRelationCalculationSpecsForRequest(
  calculationArrayParam: string | null,
  schemaList: unknown,
  includeRelationCalculationsParam: string | null,
): RelationCalculationSpec[] | null {
  if (!isIncludeRelationCalculationsParam(includeRelationCalculationsParam)) {
    return null;
  }
  return mergeCalculationSpecsFromRequestAndSchema(calculationArrayParam, schemaList);
}
