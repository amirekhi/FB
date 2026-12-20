import {
  hasAxisAndGraphColumnMappingConflict,
  isAxisColumnMapping,
  isGraphColumnMapping,
  type DashboardChartComponentType,
  type DashboardColumnMapping,
  type DashboardColumnMappingEntry,
} from '@/gradian-ui/data-display/types/dashboard-schema';

/** Keys that can appear in {@link DashboardColumnMapping} for chart/KPI authoring. */
export type ChartColumnRoleKey =
  | 'category'
  | 'value'
  | 'series'
  | 'secondary'
  | 'size'
  | 'label'
  | 'min'
  | 'q1'
  | 'median'
  | 'q3'
  | 'max'
  | 'currentValue'
  | 'previousValue'
  | 'target'
  | 'timeSeries'
  | 'linkSource'
  | 'linkTarget'
  | 'linkValue'
  | 'nodeLabel'
  | 'nodeCategory'
  | 'nodeValue'
  | 'nodeSize'
  | 'specLower'
  | 'specUpper'
  | 'subgroup'
  | 'coordinate'
  | 'city'
  | 'country';

export type ChartColumnRoleSpec = {
  key: ChartColumnRoleKey;
  required: boolean;
  /** When false, at most one column id in the slot. */
  multiple: boolean;
  supportsAggregation?: boolean;
};

const AXIS_CHART_ROLES: ChartColumnRoleSpec[] = [
  { key: 'category', required: true, multiple: true },
  { key: 'value', required: true, multiple: true, supportsAggregation: true },
  { key: 'series', required: false, multiple: true },
  { key: 'secondary', required: false, multiple: true, supportsAggregation: true },
  { key: 'specLower', required: false, multiple: false, supportsAggregation: true },
  { key: 'specUpper', required: false, multiple: false, supportsAggregation: true },
];

const CONTROL_CHART_ROLES: ChartColumnRoleSpec[] = [
  ...AXIS_CHART_ROLES,
  { key: 'subgroup', required: false, multiple: false },
];

const SCATTER_ROLES: ChartColumnRoleSpec[] = [
  { key: 'category', required: true, multiple: false },
  { key: 'value', required: true, multiple: false },
  { key: 'series', required: false, multiple: true },
  { key: 'size', required: false, multiple: false },
  { key: 'label', required: false, multiple: false },
];

const SCATTER3D_ROLES: ChartColumnRoleSpec[] = [
  { key: 'category', required: true, multiple: false },
  { key: 'value', required: true, multiple: false },
  { key: 'secondary', required: true, multiple: false },
  { key: 'size', required: false, multiple: false },
  { key: 'label', required: false, multiple: false },
];

const BOX_PLOT_ROLES: ChartColumnRoleSpec[] = [
  { key: 'category', required: true, multiple: true },
  { key: 'value', required: true, multiple: true, supportsAggregation: true },
  { key: 'series', required: false, multiple: true },
];

const KPI_ROLES: ChartColumnRoleSpec[] = [
  { key: 'currentValue', required: true, multiple: false },
  { key: 'previousValue', required: false, multiple: false },
  { key: 'target', required: false, multiple: false },
  { key: 'timeSeries', required: false, multiple: true },
];

const AXIS_CHART_TYPES = new Set<DashboardChartComponentType>([
  'line',
  'controlChart',
  'distributionChart',
  'ranking',
  'area',
  'bar',
  'horizontalBar',
  'barRace',
  'pareto',
  'pie',
  'donut',
  'funnel',
  'heatmap',
  '3dHeatmap',
  'radar',
  'parallel',
  'waterfall',
  'candlestick',
  'calendar',
]);

/** Nodes + directed links (`extractSankeyLike`); sankey / chord / network / graph / covariance matrix share this shape. */
export const GRAPH_LINK_CHART_TYPES = new Set<DashboardChartComponentType>([
  'sankey',
  'chord',
  'network',
  'graph',
  'flowGraph',
  'covarianceMatrix',
  'tree',
  'treemap',
  /** Accepts `{ nodes, links|edges }` from APIs / semantic graph merge; also authoring YAML. */
  'planningGantt',
]);

const GRAPH_LINK_COLUMN_ROLES: ChartColumnRoleSpec[] = [
  { key: 'linkSource', required: true, multiple: false },
  { key: 'linkTarget', required: true, multiple: false },
  { key: 'linkValue', required: false, multiple: false, supportsAggregation: false },
  { key: 'nodeLabel', required: false, multiple: false },
  { key: 'nodeCategory', required: false, multiple: false },
  { key: 'nodeValue', required: false, multiple: false },
  { key: 'nodeSize', required: false, multiple: false },
];

/**
 * Treemap accepts either axis category/value (flat measure rows) or graph-link edges.
 * Requiredness is enforced in {@link validateColumnMappingAgainstRoles} via `dualAxisOrGraph`.
 */
const TREEMAP_COLUMN_ROLES: ChartColumnRoleSpec[] = [
  { key: 'category', required: false, multiple: true },
  { key: 'value', required: false, multiple: true, supportsAggregation: true },
  { key: 'linkSource', required: false, multiple: false },
  { key: 'linkTarget', required: false, multiple: false },
  { key: 'linkValue', required: false, multiple: false, supportsAggregation: false },
  { key: 'nodeLabel', required: false, multiple: false },
  { key: 'nodeCategory', required: false, multiple: false },
  { key: 'nodeValue', required: false, multiple: false },
  { key: 'nodeSize', required: false, multiple: false },
];

const HEATMAP_COLUMN_ROLES: ChartColumnRoleSpec[] = [
  { key: 'category', required: true, multiple: true },
  { key: 'value', required: true, multiple: false, supportsAggregation: true },
  // Heatmap needs a single y-axis semantic dimension derived from `series`.
  { key: 'series', required: true, multiple: false, supportsAggregation: true },
  { key: 'secondary', required: false, multiple: true, supportsAggregation: true },
];

const GLOBE_MAP_ROLES: ChartColumnRoleSpec[] = [
  { key: 'coordinate', required: false, multiple: false },
  { key: 'city', required: false, multiple: false },
  { key: 'country', required: false, multiple: false },
  { key: 'value', required: true, multiple: false, supportsAggregation: true },
  { key: 'secondary', required: false, multiple: true, supportsAggregation: true },
];

/**
 * Column mapping roles for a dashboard chart component type.
 * Returns `undefined` when the type has no configurable semantic column mapping in v1.
 */
export function getColumnRolesForChartType(
  componentType: DashboardChartComponentType
): ChartColumnRoleSpec[] | undefined {
  if (componentType === 'heatmap' || componentType === '3dHeatmap') return HEATMAP_COLUMN_ROLES;
  if (componentType === 'globeMap') return GLOBE_MAP_ROLES;
  if (componentType === 'controlChart') return CONTROL_CHART_ROLES;
  if (componentType === 'treemap') return TREEMAP_COLUMN_ROLES;
  if (AXIS_CHART_TYPES.has(componentType)) return AXIS_CHART_ROLES;
  if (componentType === '3dScatter') return SCATTER3D_ROLES;
  if (componentType === 'scatter' || componentType === 'quadrant') return SCATTER_ROLES;
  if (componentType === 'boxPlot') return BOX_PLOT_ROLES;
  if (GRAPH_LINK_CHART_TYPES.has(componentType)) return GRAPH_LINK_COLUMN_ROLES;
  return undefined;
}

/** Treemap (and similar) may use axis category/value or graph-link edges. */
export function chartTypeUsesDualAxisOrGraphMapping(
  componentType: DashboardChartComponentType
): boolean {
  return componentType === 'treemap';
}

export function getColumnRolesForKpi(): ChartColumnRoleSpec[] {
  return KPI_ROLES;
}

export function toColumnId(entry: DashboardColumnMappingEntry): string {
  if (typeof entry === 'string') return entry.trim();
  return entry.columnId.trim();
}

function kpiSlotNonEmpty(mapping: DashboardColumnMapping, key: ChartColumnRoleKey): boolean {
  const arr = mapping[key as keyof DashboardColumnMapping];
  if (!Array.isArray(arr)) return false;
  return arr.some((s) => typeof s === 'string' && s.trim().length > 0);
}

function chartSlotNonEmpty(mapping: DashboardColumnMapping, key: ChartColumnRoleKey): boolean {
  const arr = mapping[key] as DashboardColumnMappingEntry[] | undefined;
  if (!Array.isArray(arr) || arr.length === 0) return false;
  return arr.some((e) => {
    if (typeof e === 'string') return e.trim().length > 0;
    return typeof e.columnId === 'string' && e.columnId.trim().length > 0;
  });
}

/**
 * Graph-link slots marked `multiple: false` must have at most one column.
 */
export function validateGraphLinkSlotCardinality(
  mapping: DashboardColumnMapping | undefined | null,
  roles: ChartColumnRoleSpec[]
): { ok: boolean; overflowRoles: ChartColumnRoleKey[] } {
  const overflow: ChartColumnRoleKey[] = [];
  const m = mapping ?? {};
  for (const spec of roles) {
    if (spec.multiple) continue;
    const arr = m[spec.key] as DashboardColumnMappingEntry[] | undefined;
    if (Array.isArray(arr) && arr.length > 1) overflow.push(spec.key);
  }
  return { ok: overflow.length === 0, overflowRoles: overflow };
}

/**
 * Validates that all `required` roles have at least one mapped column.
 * KPI roles use `string[]`; chart roles use `DashboardColumnMappingEntry[]`.
 * When `dualAxisOrGraph` is set (treemap), either a full axis or graph-link mapping is enough.
 */
export function validateColumnMappingAgainstRoles(
  mapping: DashboardColumnMapping | undefined | null,
  roles: ChartColumnRoleSpec[],
  mode: 'chart' | 'kpi',
  options?: { dualAxisOrGraph?: boolean }
): {
  ok: boolean;
  missing: ChartColumnRoleKey[];
  axisGraphConflict?: boolean;
  linkSourceEqualsTarget?: boolean;
  slotCardinalityOverflow?: ChartColumnRoleKey[];
} {
  const m = mapping ?? {};
  if (mode === 'chart' && hasAxisAndGraphColumnMappingConflict(m)) {
    return { ok: false, missing: [], axisGraphConflict: true };
  }

  if (mode === 'chart' && options?.dualAxisOrGraph) {
    const axisOk = isAxisColumnMapping(m);
    const graphOk = isGraphColumnMapping(m);
    if (axisOk || graphOk) {
      if (graphOk) {
        const src = m.linkSource?.[0] != null ? toColumnId(m.linkSource[0]) : '';
        const tgt = m.linkTarget?.[0] != null ? toColumnId(m.linkTarget[0]) : '';
        if (src && tgt && src === tgt) {
          return { ok: false, missing: [], linkSourceEqualsTarget: true };
        }
      }
      const card = validateGraphLinkSlotCardinality(m, roles);
      if (!card.ok) {
        return { ok: false, missing: [], slotCardinalityOverflow: card.overflowRoles };
      }
      return { ok: true, missing: [] };
    }
    const startedAxis = chartSlotNonEmpty(m, 'category') || chartSlotNonEmpty(m, 'value');
    if (startedAxis) {
      const missing: ChartColumnRoleKey[] = [];
      if (!chartSlotNonEmpty(m, 'category')) missing.push('category');
      if (!chartSlotNonEmpty(m, 'value')) missing.push('value');
      return { ok: false, missing };
    }
    return { ok: false, missing: ['linkSource', 'linkTarget'] };
  }

  const missing: ChartColumnRoleKey[] = [];
  for (const spec of roles) {
    if (!spec.required) continue;
    const ok =
      mode === 'kpi'
        ? kpiSlotNonEmpty(m, spec.key)
        : chartSlotNonEmpty(m, spec.key);
    if (!ok) missing.push(spec.key);
  }
  if (mode === 'chart' && missing.length === 0) {
    const src = m.linkSource?.[0] != null ? toColumnId(m.linkSource[0]) : '';
    const tgt = m.linkTarget?.[0] != null ? toColumnId(m.linkTarget[0]) : '';
    if (src && tgt && src === tgt) {
      return { ok: false, missing: [], linkSourceEqualsTarget: true };
    }
  }
  const card = validateGraphLinkSlotCardinality(m, roles);
  if (!card.ok) {
    return { ok: false, missing, slotCardinalityOverflow: card.overflowRoles };
  }
  return { ok: missing.length === 0, missing };
}

/** All column ids currently assigned in mapping (chart + kpi fields), for exclusivity checks. */
export function collectMappedColumnIds(
  mapping: DashboardColumnMapping | undefined | null,
  roles: ChartColumnRoleSpec[],
  mode: 'chart' | 'kpi'
): Set<string> {
  const out = new Set<string>();
  const m = mapping ?? {};
  for (const spec of roles) {
    if (mode === 'kpi') {
      const arr = m[spec.key];
      if (!Array.isArray(arr)) continue;
      for (const s of arr) {
        if (typeof s === 'string' && s.trim()) out.add(s.trim());
      }
    } else {
      const arr = m[spec.key] as DashboardColumnMappingEntry[] | undefined;
      if (!Array.isArray(arr)) continue;
      for (const e of arr) {
        const id = toColumnId(e);
        if (id) out.add(id);
      }
    }
  }
  return out;
}

/**
 * Column-mapping "families" group types that can share the same dashboard mapping / dataset shape
 * when switching chart type in the UI (axis + heatmap: category/value/series/secondary; graph-link: nodes+links
 * and covariance/tree/treemap from the same graph-shaped payload; scatter; box plot).
 */
export type ChartColumnMappingFamilyId =
  | 'axis'
  | 'graphLink'
  | 'scatter'
  | 'geo'
  | 'none';

export function getChartColumnMappingFamilyId(
  componentType: DashboardChartComponentType
): ChartColumnMappingFamilyId {
  if (componentType === 'globeMap') return 'geo';
  if (GRAPH_LINK_CHART_TYPES.has(componentType)) return 'graphLink';
  if (componentType === 'scatter' || componentType === 'quadrant' || componentType === '3dScatter') {
    return 'scatter';
  }
  if (componentType === 'boxPlot') return 'axis';
  if (AXIS_CHART_TYPES.has(componentType)) return 'axis';
  return 'none';
}

/**
 * Chart types the user may switch to without changing the column-mapping model.
 * `optionsList` is typically {@link DASHBOARD_CHART_COMPONENT_TYPE_OPTIONS} from the dashboard manager.
 */
export function getCompatibleChartTypesForColumnMappingFamily(
  componentType: DashboardChartComponentType,
  optionsList: ReadonlyArray<{ id: DashboardChartComponentType }>
): DashboardChartComponentType[] {
  const family = getChartColumnMappingFamilyId(componentType);
  const ids = optionsList.map((o) => o.id);
  if (family === 'none') {
    return ids.filter((id) => id === componentType);
  }
  return ids.filter((id) => getChartColumnMappingFamilyId(id) === family);
}

/** Axis chart types that assume a date/datetime category (time axis / calendar cells). */
export const CHART_TYPES_REQUIRING_DATE_LIKE_CATEGORY: readonly DashboardChartComponentType[] = [
  'calendar',
  'candlestick',
];

export type CategoryDateAxisSupport = 'yes' | 'no' | 'unknown';

/**
 * Removes {@link CHART_TYPES_REQUIRING_DATE_LIKE_CATEGORY} when the primary category is known not to be date/datetime.
 * `unknown` keeps those types (e.g. category not mapped yet or semantic type missing).
 */
export function filterChartTypesByCategoryDateAxisSupport(
  types: DashboardChartComponentType[],
  primaryCategoryDateAxisSupport: CategoryDateAxisSupport
): DashboardChartComponentType[] {
  if (primaryCategoryDateAxisSupport !== 'no') return types;
  const drop = new Set(CHART_TYPES_REQUIRING_DATE_LIKE_CATEGORY);
  return types.filter((t) => !drop.has(t));
}
