import type { DashboardColumnMapping } from '@/gradian-ui/data-display/types/dashboard-schema';

/** Role keys accepted on a chart/KPI `DashboardColumnMapping`. */
const COLUMN_MAPPING_ROLE_KEYS = [
  'category',
  'value',
  'series',
  'secondary',
  'size',
  'label',
  'min',
  'q1',
  'median',
  'q3',
  'max',
  'specLower',
  'specUpper',
  'subgroup',
  'currentValue',
  'previousValue',
  'target',
  'timeSeries',
  'sortArray',
  'linkSource',
  'linkTarget',
  'linkValue',
  'nodeLabel',
  'nodeCategory',
  'nodeValue',
  'nodeSize',
  'coordinate',
  'city',
  'country',
] as const satisfies ReadonlyArray<keyof DashboardColumnMapping>;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * True when `value` looks like a usable column mapping (at least one role array).
 */
export function isDashboardColumnMappingLike(value: unknown): value is DashboardColumnMapping {
  if (!isPlainObject(value)) return false;
  for (const key of COLUMN_MAPPING_ROLE_KEYS) {
    const role = value[key];
    if (Array.isArray(role) && role.length > 0) return true;
  }
  return false;
}

/**
 * Read optional mapping from a unified-payload chart slice.
 * Accepts `map` (analytics-fence style) or `columnMapping` (schema style).
 */
export function extractColumnMappingFromChartDataset(
  dataset: unknown
): DashboardColumnMapping | undefined {
  if (!isPlainObject(dataset)) return undefined;
  const fromMap = dataset.map;
  if (isDashboardColumnMappingLike(fromMap)) return { ...fromMap };
  const fromColumnMapping = dataset.columnMapping;
  if (isDashboardColumnMappingLike(fromColumnMapping)) return { ...fromColumnMapping };
  return undefined;
}

/**
 * Schema mapping as base; API slice mapping overrides role keys it provides.
 * Returns `undefined` when both sides are empty.
 */
export function mergeSchemaAndDatasetColumnMapping(
  schemaMapping: DashboardColumnMapping | undefined,
  dataset: unknown
): DashboardColumnMapping | undefined {
  const fromDataset = extractColumnMappingFromChartDataset(dataset);
  if (!fromDataset && !schemaMapping) return undefined;
  if (!fromDataset) return schemaMapping;
  if (!schemaMapping) return fromDataset;
  return { ...schemaMapping, ...fromDataset };
}
