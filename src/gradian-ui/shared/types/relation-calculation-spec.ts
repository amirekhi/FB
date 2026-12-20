/**
 * Shared spec for relation-based list calculations (`listRelationCalculations` on the schema; optional URL `calculationArray` override). Demo list/detail enrichment runs when `includeRelationCalculations` is not `false`.
 */
export interface RelationCalculationSpec {
  otherSchemaId: string;
  relationTypeId: string;
  /** Target field to aggregate; may be empty when `aggregationType` is `count` or `countdistinct` (counts related rows). */
  fieldName: string;
  aggregationType: string;
  /**
   * When `fieldName` is a key-value / checklist field, aggregate this checklist row key
   * (from the referenced checklist group) across all related records and instances.
   */
  keyValueSubField?: string;
}

/** Stable key for a spec; must match `relation-calculation-enrichment.util` summaries. */
export function relationCalculationSummaryKeyFromSpec(spec: RelationCalculationSpec): string {
  const sub = String(spec.keyValueSubField ?? '').trim();
  return `${spec.otherSchemaId}|${spec.relationTypeId}|${spec.fieldName}|${sub}|${spec.aggregationType}`;
}

/** Prefix for `SortConfig.column` / table column ids so list `multiSort` reads `relationCalculationSummaries`. */
export const RELATION_CALC_SORT_COLUMN_PREFIX = '__rc:' as const;

export function relationCalculationSortColumnId(summaryKey: string): string {
  return `${RELATION_CALC_SORT_COLUMN_PREFIX}${summaryKey}`;
}

export function parseRelationCalculationSortColumnId(column: string): string | null {
  if (!column.startsWith(RELATION_CALC_SORT_COLUMN_PREFIX)) return null;
  return column.slice(RELATION_CALC_SORT_COLUMN_PREFIX.length);
}

export interface RelationCalculationSummary {
  key: string;
  otherSchemaId: string;
  relationTypeId: string;
  fieldName: string;
  /** Localized field title from target schema when enrichment has schema (string or [{ en }, { fa }, …]). */
  fieldLabel?: string | Array<Record<string, string>>;
  /**
   * When counting related rows with no field (`count` / `countdistinct`): localized target schema singular name
   * (string or translation rows). Shown as title when `value === 1`.
   */
  relationTargetSingularLabel?: string | Array<Record<string, string>>;
  /**
   * Same as `relationTargetSingularLabel` but plural form; used when `value` is not 1 (including 0).
   */
  relationTargetPluralLabel?: string | Array<Record<string, string>>;
  aggregationType: string;
  /** Numeric aggregates, or comma-separated text when aggregation is `commaseparated`. */
  value: number | string | null;
  relatedCount?: number;
}

export const RELATION_CALCULATION_SUMMARIES_KEY = 'relationCalculationSummaries' as const;

export const MAX_RELATION_CALCULATION_SPECS = 10;
