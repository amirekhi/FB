export type LocalizedLabel = Array<Record<string, string>>;

/** Plain string (legacy) or per-locale array used for chart/KPI copy such as units. */
export type DashboardLocalizedText = LocalizedLabel | string;

/**
 * App-standard localized label: one language key per array entry.
 * Example: `[{ en: "Title" }, { fa: "عنوان" }]` — not `[{ en: "Title", fa: "عنوان" }]`.
 */
export type CanonicalLocalizedLabel = LocalizedLabel;

/** Default histogram bin count when `distributionChartBins` is omitted (clamped 4–60 in UI and renderer). */
export const DEFAULT_DISTRIBUTION_CHART_BINS = 8;
/** Default fallback subgroup size for control-chart subgrouping when no explicit subgroup mapping exists. */
export const DEFAULT_CONTROL_CHART_SUBGROUP_SIZE = 5;

/**
 * Default AI agent for per-tile “Analyse” (sparkle) when `aiAgentId` / legacy `agentId` is omitted in schema JSON.
 * Matches typical entries in `data/all-dashboard-schemas.json` (e.g. `data-analysis-expert`).
 */
export const DEFAULT_DASHBOARD_AI_AGENT_ID = 'data-analysis-expert';

/** Map raw API field names to semantic column ids for this visual (e.g. `value` → measure id). */
export type DashboardColumnAlias = { sourceField: string; columnId: string };

/** Calendar for date category columns (single-date hierarchy drill and axis labels). */
export type DashboardDateCalendarType = 'gregorian' | 'shamsi';

export type DashboardColumnAggregationEntry = {
  columnId: string;
  /** Optional semantic dataSource id for cross-source column mappings. */
  dataSourceId?: string;
  /**
   * Optional aggregation override for this mapped column.
   * When omitted or empty, the renderer should use `SemanticColumnDef.defaultAggregation`.
   *
   * Dashboards may use aliases like `average`/`minimum`/`maximum`/`countdistinct` which
   * will be normalized in the semantic-layer aggregation utils.
   */
  aggregation?: string;
  /**
   * When this category column is date/datetime, which calendar to use for bucketing and labels.
   * Omitted (or authored `gregorian`) defers to the UI-language default (Shamsi for `fa`).
   * Authored `shamsi` is a sticky schema override. Users can still change at runtime.
   */
  calendarType?: DashboardDateCalendarType;
  /**
   * Preset id for single-date virtual hierarchy (e.g. `year-month-date`). Omitted means `date` (day only).
   */
  dateHierarchy?: string;
};

export type DashboardColumnMappingEntry = string | DashboardColumnAggregationEntry;

/**
 * Per-tile data filter (authoring + runtime). Stored on component/KPI JSON as `filter`.
 * v1 UI is a single AND group of conditions (no nested OR/NOT); `groups` stays empty.
 */
export type DashboardTileFilterValueType = 'fixed' | 'dynamic';

export interface DashboardTileFilterCondition {
  id: string;
  columnId: string;
  dataSourceId?: string;
  /** BRE logical-operator id (e.g. `equals`, `greater_than`). */
  operatorId: string;
  valueType: DashboardTileFilterValueType;
  fixedValue?: unknown;
  /** Dynamic date token e.g. `today`, `today-7` (BRE format). */
  dynamicValue?: string;
}

export interface DashboardTileFilterGroup {
  id: string;
  /** v1 locked to AND. */
  logicalOperator: 'and';
  conditions: DashboardTileFilterCondition[];
  /** Always empty in v1 authoring UI. */
  groups: DashboardTileFilterGroup[];
}

export interface DashboardTileFilter {
  rootGroup: DashboardTileFilterGroup;
}

export type DashboardSortConfig = {
  column: string;
  isAscending: boolean;
  /**
   * Optional aggregation used when sorting by a numeric measure column.
   * When omitted, chart builders fall back to the semantic column default aggregation.
   */
  aggregation?: string;
};

/** Cell renderer for dashboard `table` chart columns. */
export type DashboardTableColumnCellType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'url'
  | 'rating'
  | 'user'
  | 'deviation';

/** Column definition for `componentType === 'table'` (`config.tableColumns`). */
export type DashboardTableColumnDef = {
  id: string;
  label: LocalizedLabel | string;
  /** Row field key; defaults to `id`. */
  accessor?: string;
  cellType?: DashboardTableColumnCellType;
  /** URL columns: open link in a new tab (default true). */
  openInNewTab?: boolean;
  /**
   * Deviation columns: row field for the actual value (default `Value`).
   * Render reads this from the row; `accessor` is unused for display.
   */
  valueAccessor?: string;
  /** Deviation columns: row field for the target (default `TargetValue`). */
  targetAccessor?: string;
  /** Deviation columns: polarity for tone mapping (default `higher-is-better`). */
  deviationDirection?: 'higher-is-better' | 'lower-is-better';
  /** Deviation columns: percent/delta decimal places (default `1`). */
  deviationPrecision?: number;
  sortable?: boolean;
  align?: 'left' | 'center' | 'right';
  width?: string | number;
  minWidth?: number;
  maxWidth?: number;
  allowWrap?: boolean;
  /**
   * `textarea` columns: character length before ellipsis in the cell preview
   * (full text opens in a drawer). Default 120.
   */
  truncateLength?: number;
  /**
   * `textarea` columns: line clamp for the cell preview (1–6). Default 3.
   */
  clampLines?: 1 | 2 | 3 | 4 | 5 | 6;
};

/**
 * Optional `config` keys for `componentType === 'table'`:
 * - `tableColumns`: {@link DashboardTableColumnDef}[]
 * - `rowDetailEnabled`: when not `false`, row click opens a responsive key-value detail dialog (default on)
 * - `filteringEnabled`, `paginationPageSize`, `sortArray`
 */

export type DashboardChartComponentType =
  | 'indicator'
  | 'kpiGallery'
  | 'leaderboard'
  | 'logger'
  | 'traceFlow'
  | 'traceSpans'
  | 'horizontalTimeline'
  | 'segmentBar'
  | 'trendCard'
  | 'advancedMatrix'
  | 'planningGantt'
  | 'recentErrors'
  | 'table'
  | 'line'
  | 'controlChart'
  | 'distributionChart'
  | 'ranking'
  | 'area'
  | 'bar'
  | 'horizontalBar'
  | 'barRace'
  | 'pareto'
  | 'pie'
  | 'donut'
  | 'radar'
  | 'parallel'
  | 'scatter'
  | '3dScatter'
  | 'quadrant'
  | 'funnel'
  | 'heatmap'
  | '3dHeatmap'
  | 'riskHeatmap'
  | 'waterfall'
  | 'candlestick'
  | 'boxPlot'
  | 'tree'
  | 'treemap'
  | 'sankey'
  | 'gauge'
  | 'chord'
  | 'network'
  | 'calendar'
  | 'calendarModern'
  | 'activityRing'
  | 'metroMap'
  | 'covarianceMatrix'
  | 'graph'
  | 'flowGraph'
  | 'insight'
  | 'globeMap'
  | 'mermaid'
  | 'infographic'
  | 'archifyArchitecture'
  | 'archifyWorkflow'
  | 'archifySequence'
  | 'archifyDataflow'
  | 'archifyLifecycle'
  | 'archifyErd';

/**
 * Canonical list of chart component type strings (dashboard JSON / API). Use with {@link isDashboardChartComponentType}.
 */
export const DASHBOARD_CHART_COMPONENT_TYPE_VALUES = [
  'indicator',
  'kpiGallery',
  'leaderboard',
  'logger',
  'traceFlow',
  'traceSpans',
  'horizontalTimeline',
  'segmentBar',
  'trendCard',
  'advancedMatrix',
  'planningGantt',
  'recentErrors',
  'table',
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
  'radar',
  'parallel',
  'scatter',
  '3dScatter',
  'quadrant',
  'funnel',
  'heatmap',
  '3dHeatmap',
  'riskHeatmap',
  'waterfall',
  'candlestick',
  'boxPlot',
  'tree',
  'treemap',
  'sankey',
  'gauge',
  'chord',
  'network',
  'calendar',
  'calendarModern',
  'activityRing',
  'metroMap',
  'covarianceMatrix',
  'graph',
  'flowGraph',
  'insight',
  'globeMap',
  'mermaid',
  'infographic',
  'archifyArchitecture',
  'archifyWorkflow',
  'archifySequence',
  'archifyDataflow',
  'archifyLifecycle',
  'archifyErd',
] as const satisfies readonly DashboardChartComponentType[];

export function isDashboardChartComponentType(value: unknown): value is DashboardChartComponentType {
  return typeof value === 'string' && (DASHBOARD_CHART_COMPONENT_TYPE_VALUES as readonly string[]).includes(value);
}

export type IndicatorFormat = 'number' | 'currency' | 'percentage' | 'decimal' | 'text';

/** Display scale for KPI / chart values; suffix is appended to the unit label. */
export type DashboardFormatString = 'none' | 'kilo' | 'million' | 'billion' | 'trillion';

/** Continuous color scale for dashboard `heatmap` and `calendar` charts (`visualMap.inRange.color`). */
export type HeatmapColorScale = 'default' | 'redAmberEmerald' | 'emeraldAmberRed';
export type ControlChartType = 'auto' | 'xbar' | 'i' | 'r' | 's' | 'mr' | 'mrPercent';

/** Ordered ids for heatmap `visualMap` presets (Chart Setting UI, column mapping, schema). */
export const HEATMAP_COLOR_SCALE_VALUES: readonly HeatmapColorScale[] = [
  'default',
  'redAmberEmerald',
  'emeraldAmberRed',
] as const;

/** Ordered ids for control chart SPC modes (manual + auto routing). */
export const CONTROL_CHART_TYPE_VALUES: readonly ControlChartType[] = [
  'auto',
  'xbar',
  'i',
  'r',
  's',
  'mr',
  'mrPercent',
] as const;

export function parseHeatmapColorScale(raw: unknown): HeatmapColorScale {
  if (raw === 'redAmberEmerald' || raw === 'emeraldAmberRed' || raw === 'default') return raw;
  return 'default';
}

/** 2D cell heatmap vs 3D bar heatmap (`bar3D`). Default is 2D. */
export type HeatmapViewMode = '2d' | '3d';
export const HEATMAP_VIEW_MODE_VALUES: readonly HeatmapViewMode[] = ['2d', '3d'] as const;
export const DEFAULT_HEATMAP_VIEW_MODE: HeatmapViewMode = '2d';

export function parseHeatmapViewMode(raw: unknown): HeatmapViewMode {
  return raw === '3d' ? '3d' : DEFAULT_HEATMAP_VIEW_MODE;
}

/** Globe map: 2D mercator vs 3D globe projection. */
export type MapType = '2d' | '3d';
export const MAP_TYPE_VALUES: readonly MapType[] = ['2d', '3d'] as const;

export function parseMapType(raw: unknown): MapType {
  return raw === '2d' ? '2d' : '3d';
}

/** Globe map: heatmap intensity vs discrete points vs filled region shapes. */
export type MapValueMode = 'heatmap' | 'point' | 'shape';
export const MAP_VALUE_MODE_VALUES: readonly MapValueMode[] = ['heatmap', 'point', 'shape'] as const;

export function parseMapValueMode(raw: unknown): MapValueMode {
  if (raw === 'point') return 'point';
  if (raw === 'shape') return 'shape';
  return 'heatmap';
}

/** Globe map: city-level regional vs country-level world view. */
export type MapGeoLevel = 'city' | 'country';
export const MAP_GEO_LEVEL_VALUES: readonly MapGeoLevel[] = ['city', 'country'] as const;

export function parseMapGeoLevel(raw: unknown): MapGeoLevel {
  return raw === 'country' ? 'country' : 'city';
}

export type ValueUnitPosition = 'prefix' | 'suffix';
export const VALUE_UNIT_POSITION_VALUES: readonly ValueUnitPosition[] = ['prefix', 'suffix'] as const;

export function parseValueUnitPosition(raw: unknown): ValueUnitPosition {
  return raw === 'suffix' ? 'suffix' : 'prefix';
}

/** Calendar heatmap period highlight (Saturday–Friday week, local today/month). */
export type CalendarHighlightSelect = 'none' | 'today' | 'thisWeek' | 'thisMonth';

export const CALENDAR_HIGHLIGHT_SELECT_VALUES: readonly CalendarHighlightSelect[] = [
  'none',
  'today',
  'thisWeek',
  'thisMonth',
] as const;

/** Default calendar heatmap period highlight when `calendarHighlightSelect` is omitted. */
export const DEFAULT_CALENDAR_HIGHLIGHT_SELECT: CalendarHighlightSelect = 'thisMonth';

/** Calendar component display: classic year grid or plan × date timeline grid. */
export type CalendarViewMode = 'calendar' | 'timeline';

export const CALENDAR_VIEW_MODE_VALUES: readonly CalendarViewMode[] = ['calendar', 'timeline'] as const;

export const DEFAULT_CALENDAR_VIEW_MODE: CalendarViewMode = 'calendar';

export function parseCalendarViewMode(raw: unknown): CalendarViewMode {
  return raw === 'timeline' ? 'timeline' : DEFAULT_CALENDAR_VIEW_MODE;
}

export function parseCalendarHighlightSelect(raw: unknown): CalendarHighlightSelect {
  if (
    raw === 'none' ||
    raw === 'today' ||
    raw === 'thisWeek' ||
    raw === 'thisMonth'
  ) {
    return raw;
  }
  return DEFAULT_CALENDAR_HIGHLIGHT_SELECT;
}

export function parseControlChartType(raw: unknown): ControlChartType {
  if (raw === 'auto' || raw === 'xbar' || raw === 'i' || raw === 'r' || raw === 's' || raw === 'mr' || raw === 'mrPercent')
    return raw;
  return 'auto';
}

export function parseControlChartSubgroupSize(raw: unknown): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return DEFAULT_CONTROL_CHART_SUBGROUP_SIZE;
  return Math.max(1, Math.min(200, Math.round(n)));
}

/**
 * Maps **semantic column ids** (merged row / projected field names) to axis or KPI roles.
 * For Cartesian charts use `category` / `value` (optional `series`); for KPI tiles use `currentValue` / `previousValue` / `target` / `timeSeries`
 * (property names on the unified KPI object, often aligned with `SemanticColumnDef.id`).
 * For graph-link charts (`sankey`, `network`, `graph`, …), use `linkSource` / `linkTarget` to build `{ nodes, links }` from tabular rows (optional `linkValue`, `nodeLabel`, …).
 * First entry in each list wins.
 */
export type DashboardColumnMapping = {
  category?: DashboardColumnMappingEntry[];
  value?: DashboardColumnMappingEntry[];
  series?: DashboardColumnMappingEntry[];
  /**
   * Measure columns that should render on the secondary Y axis (right side).
   * Intended to be mutually exclusive with `value` for a given column id.
   */
  secondary?: DashboardColumnMappingEntry[];
  size?: DashboardColumnMappingEntry[];
  /**
   * Scatter / bubble point label (tooltip title + on-canvas name when data labels are on).
   * For measureAlign scatters, typically the join column (or `label` for composite / date joins).
   * Prefer the same columns as `config.measureAlign.joinColumnIds`.
   */
  label?: DashboardColumnMappingEntry[];
  min?: DashboardColumnMappingEntry[];
  q1?: DashboardColumnMappingEntry[];
  median?: DashboardColumnMappingEntry[];
  q3?: DashboardColumnMappingEntry[];
  max?: DashboardColumnMappingEntry[];
  /**
   * Control / distribution charts: mapped column for lower specification limit (LSL).
   * When set, values are read from this field; otherwise rows may use `lsl` / {@link DashboardComponentConfig.controlChartLSL}.
   */
  specLower?: DashboardColumnMappingEntry[];
  /**
   * Control / distribution charts: mapped column for upper specification limit (USL).
   * When set, values are read from this field; otherwise rows may use `usl` / {@link DashboardComponentConfig.controlChartUSL}.
   */
  specUpper?: DashboardColumnMappingEntry[];
  /**
   * Control chart: subgroup key used for Xbar/R/S subgroup aggregations.
   * Rows with the same subgroup value are analyzed as one subgroup.
   */
  subgroup?: DashboardColumnMappingEntry[];
  currentValue?: string[];
  previousValue?: string[];
  target?: string[];
  timeSeries?: string[];
  /**
   * Optional per-chart category ordering override.
   * When present, it reorders ECharts category/x axis keys.
   */
  sortArray?: DashboardSortConfig[];
  /**
   * Graph-link family: edge list from semantic rows. At most one column per slot (`multiple: false` in role specs).
   * When both {@link linkSource} and {@link linkTarget} are set, the dashboard builds `nodes` + `links` from merged rows.
   */
  linkSource?: DashboardColumnMappingEntry[];
  linkTarget?: DashboardColumnMappingEntry[];
  /** Edge weight; duplicate edges aggregate by sum. */
  linkValue?: DashboardColumnMappingEntry[];
  /** Display label for the **source** node on each row; a node picks up its label when it appears as `linkSource` (first non-empty wins). */
  nodeLabel?: DashboardColumnMappingEntry[];
  /** Node category id (string e.g. ULID or name); first non-empty wins per node when set as source. */
  nodeCategory?: DashboardColumnMappingEntry[];
  nodeValue?: DashboardColumnMappingEntry[];
  nodeSize?: DashboardColumnMappingEntry[];
  /** Globe map: `"latitude,longitude"` string column. */
  coordinate?: DashboardColumnMappingEntry[];
  /** Globe map: city name for gazetteer lookup. */
  city?: DashboardColumnMappingEntry[];
  /** Globe map: country name for centroid lookup. */
  country?: DashboardColumnMappingEntry[];
};

export function isAxisColumnMapping(
  m: DashboardColumnMapping | undefined | null
): m is DashboardColumnMapping & { category: DashboardColumnMappingEntry[]; value: DashboardColumnMappingEntry[] } {
  if (!m || (m.category?.length ?? 0) <= 0 || (m.value?.length ?? 0) <= 0) return false;
  const isEntry = (e: DashboardColumnMappingEntry): boolean => {
    if (typeof e === 'string') return e.trim().length > 0;
    return typeof e.columnId === 'string' && e.columnId.trim().length > 0;
  };
  return (m.category ?? []).every(isEntry) && (m.value ?? []).every(isEntry);
}

const graphMappingEntry = (e: DashboardColumnMappingEntry | undefined): boolean => {
  if (!e) return false;
  if (typeof e === 'string') return e.trim().length > 0;
  return typeof e.columnId === 'string' && e.columnId.trim().length > 0;
};

/**
 * True when `linkSource` and `linkTarget` each have at least one valid column (graph-link tabular mode).
 * Mutually exclusive with a full {@link isAxisColumnMapping} in authoring: do not combine axis slots with graph slots.
 */
export function isGraphColumnMapping(
  m: DashboardColumnMapping | undefined | null
): m is DashboardColumnMapping & { linkSource: DashboardColumnMappingEntry[]; linkTarget: DashboardColumnMappingEntry[] } {
  if (!m) return false;
  const src = m.linkSource?.[0];
  const tgt = m.linkTarget?.[0];
  return graphMappingEntry(src) && graphMappingEntry(tgt);
}

/** True when both axis and graph column slots are populated (invalid authoring state). */
export function hasAxisAndGraphColumnMappingConflict(m: DashboardColumnMapping | undefined | null): boolean {
  return isAxisColumnMapping(m) && isGraphColumnMapping(m);
}

const geoMappingEntry = (arr: DashboardColumnMappingEntry[] | undefined): boolean => {
  const e = arr?.[0];
  if (!e) return false;
  if (typeof e === 'string') return e.trim().length > 0;
  return typeof e.columnId === 'string' && e.columnId.trim().length > 0;
};

/**
 * True when globe map has at least one location slot (`coordinate`, `city`, or `country`) and `value`.
 */
export function isGeoColumnMapping(
  m: DashboardColumnMapping | undefined | null
): m is DashboardColumnMapping & { value: DashboardColumnMappingEntry[] } {
  if (!m || !geoMappingEntry(m.value)) return false;
  return geoMappingEntry(m.coordinate) || geoMappingEntry(m.city) || geoMappingEntry(m.country);
}

/**
 * Binds a visual to a semantic model record in `data/all-data-models.json` (`SemanticDataModel`).
 * The app resolves datasets via the model query orchestrator and `resolveChartSlice` / `materializeChartSliceDataset`.
 */
export type DashboardSemanticBinding = {
  semanticModelId: string;
  /**
   * Top-level property name on the unified analytics JSON for this KPI (e.g. `headcountTotal`).
   * Falls back to `DashboardKpiConfig.chartKey` when omitted.
   */
  kpiMetricKey?: string;
  /**
   * Slice id passed to `resolveChartSlice(model, sliceId)`. Models usually **omit** `chartSlices`; then an
   * implicit slice is used whose `payloadPath` equals this id (top-level key on the unified payload).
   * Only if the model defines optional `chartSlices[]` entries can metadata override path/presentation.
   * When this property is omitted, resolution falls back to `chartKey`, then component `id`.
   */
  chartSliceId?: string;
  /** When true, cross-filter does not apply to this visual */
  ignoreCrossFilter?: boolean;
};

export interface DashboardKpiConfig {
  id: string;
  label: LocalizedLabel;
  description?: LocalizedLabel;
  /**
   * Optional deep-link for the KPI info control.
   * Same pathname + different `#tabId` switches that dashboard tab in-place; otherwise opens in a new tab.
   */
  componentUrl?: string;
  componentType: DashboardChartComponentType;
  chartKey: string;
  colSpan?: 1 | 2 | 3 | 4;
  /**
   * Optional override for the data endpoint.
   * If present, this KPI fetches data from `dataSourceUrl` instead of dashboard-level `dataSourceUrl`.
   */
  dataSourceUrl?: string;

  /**
   * Optional UI hints for `KPIIndicator`.
   * These are meant to be driven from the dashboard schema JSON.
   */
  icon?: string; // lucide icon name (IconRenderer will resolve)
  color?: string; // CSS color string
  unit?: DashboardLocalizedText; // shown next to formatted number
  format?: IndicatorFormat;
  precision?: number;
  /** Scales displayed values and appends a translated suffix to `unit` (e.g. Million). */
  formatString?: DashboardFormatString;

  /**
   * When set, dashboard tiles show a Sparkle control that opens `AiAgentDialog` in manual mode,
   * with preload route = effective data URL (KPI `dataSourceUrl` or dashboard `dataSourceUrl`).
   */
  aiAgentId?: string;

  /**
   * Field renames for this KPI when the bound semantic slice uses different API names than column ids.
   * For multi-source visuals use `columnAliasesByDataSourceId` instead.
   */
  columnAliases?: DashboardColumnAlias[];
  /** Per logical API (`dataSource` id in the semantic model) when a chart joins multiple sources. */
  columnAliasesByDataSourceId?: Record<string, DashboardColumnAlias[]>;

  semanticBinding?: DashboardSemanticBinding;

  /**
   * Maps unified payload fields to indicator slots (`currentValue` defaults to value, then pct).
   * A slice under `chartKey` may also include inline `map` / `columnMapping`; that overrides this.
   */
  columnMapping?: DashboardColumnMapping;

  /**
   * Optional per-tile AND filter over related datasource columns.
   * Omitted / empty = no filter. Viewers cannot clear; editors change via ellipsis Filter.
   */
  filter?: DashboardTileFilter;

  /**
   * Optional realtime / websocket hints (same shape as {@link DashboardComponentConfig.config} for charts).
   * Use for KPIs that subscribe to `dashboard:chart:update` on a `/ws/{category}/{instanceId}` route.
   */
  config?: Record<string, unknown>;
}

export interface DashboardComponentConfig {
  id: string;
  label: LocalizedLabel;
  description?: LocalizedLabel;
  /**
   * Optional deep-link for the component info control.
   * Same pathname + different `#tabId` switches that dashboard tab in-place; otherwise opens in a new tab.
   */
  componentUrl?: string;
  componentType: DashboardChartComponentType;
  /** Stacks multi-series bars/areas when supported by the selected chart type. */
  isStacked?: boolean;
  /** Normalizes stacked values to 0-100% when supported by the selected chart type. */
  isHundredPercent?: boolean;
  /** Heatmap continuous color scale (see {@link HeatmapColorScale}). */
  heatmapColorScale?: HeatmapColorScale;
  /** Heatmap / calendar / covariance matrix: 2D cells vs 3D bars. Default 2D. */
  heatmapViewMode?: HeatmapViewMode;
  /** Globe map: 2D vs 3D projection. */
  mapType?: MapType;
  /** Globe map: city vs country geo level. */
  mapGeoLevel?: MapGeoLevel;
  /** Globe map: heatmap vs point rendering. */
  mapValueMode?: MapValueMode;
  /** Globe map: optional value unit symbol (e.g. `$`). */
  valueUnit?: DashboardLocalizedText;
  /** Globe map: unit before or after formatted value. */
  valueUnitPosition?: ValueUnitPosition;
  /** Calendar heatmap: highlight today, current Sat–Fri week, or current month. */
  calendarHighlightSelect?: CalendarHighlightSelect;
  /** Calendar component: classic calendar grid vs plan rows × date columns timeline. */
  calendarViewMode?: CalendarViewMode;
  /** Toggles chart data labels visibility when supported by the chart series. */
  showDataLabels?: boolean;
  /** Toggles ECharts legend visibility when supported (default on when omitted). */
  showLegend?: boolean;
  /** Force value axes to start at zero when supported (default true). */
  scaleFromZero?: boolean;
  /**
   * Enable ECharts axis zoom (wheel / pinch / sliders) when supported.
   * Defaults on for line, area, bar, horizontalBar, scatter; off for other types unless set true.
   */
  enableAxisZoom?: boolean;
  /** Covariance matrix only: normalize edge-derived matrix values to [0,1]. */
  normalizeData?: boolean;
  /** Box plot: show raw data points as scatter overlay (default false). */
  boxPlotShowDataPoints?: boolean;
  /** Scatter: show each distinct point label once on-chart; tooltips keep every row label. */
  scatterDedupePointLabels?: boolean;
  /** Box plot: show box/whisker series (default true). */
  boxPlotShowBoxes?: boolean;
  /** Box plot: exclude outliers from box stats and draw them separately (default true when omitted). */
  boxPlotExcludeOutliers?: boolean;
  /** Control chart: toggle UCL/LCL/Mean overlay lines (default true). */
  controlChartShowUclLclMean?: boolean;
  /** Control chart: toggle min/max marker highlighting (default true). */
  controlChartShowMinMax?: boolean;
  /** Control chart: toggle Cp/Cpk calculations and output widgets (default true). */
  controlChartShowCpCpk?: boolean;
  /** Control chart: toggle Nelson rules calculations and output widgets (default true). */
  controlChartShowNelsonRules?: boolean;
  /** Control chart: toggle data-driven insights panel (default true). */
  controlChartShowInsights?: boolean;
  /** Control chart: toggle USL/LSL (specification) reference lines when limits resolve (default true). */
  controlChartShowUslLsl?: boolean;
  /** Control chart mode (auto, Xbar, I, R, S, moving-range). */
  controlChartType?: ControlChartType;
  /** Control chart fallback sequential subgroup size when subgroup mapping is missing or singleton-only. */
  controlChartSubgroupSize?: number;
  /** Control chart fallback lower specification limit when dataset rows do not provide per-point limits. */
  controlChartLSL?: number;
  /** Control chart fallback upper specification limit when dataset rows do not provide per-point limits. */
  controlChartUSL?: number;
  /** Distribution chart: toggle histogram bars (default true). */
  distributionChartShowHistogram?: boolean;
  /** Distribution chart: toggle UCL/LCL/Mean reference lines (default true). */
  distributionChartShowUclLclMean?: boolean;
  /** Distribution chart: toggle USL/LSL (specification) reference lines when limits resolve (default true). */
  distributionChartShowUslLsl?: boolean;
  /** Distribution chart: optional fixed histogram bin count (default {@link DEFAULT_DISTRIBUTION_CHART_BINS}). */
  distributionChartBins?: number;
  /** Distribution chart: fitted distribution type (default 'normal'). */
  distributionChartType?: 'normal' | 'lognormal' | 'exponential' | 'weibull' | 'uniform' | 'poisson' | 'binomial';
  /** Distribution chart: histogram orientation (default 'vertical'). */
  distributionChartOrientation?: 'vertical' | 'horizontal';
  chartKey?: string;
  colSpan?: 1 | 2 | 3 | 4;
  /**
   * Optional override for the data endpoint.
   * Used when a component needs different data than the dashboard-level endpoint.
   */
  dataSourceUrl?: string;

  /**
   * UI hints for indicator components (componentType === 'indicator').
   */
  icon?: string;
  color?: string;
  unit?: DashboardLocalizedText;
  format?: IndicatorFormat;
  precision?: number;
  /** Scales displayed values and appends a translated suffix to `unit` (e.g. Million). */
  formatString?: DashboardFormatString;

  /**
   * When present, the renderer can pass extra config into `buildDashboardEChartsOption`
   * for finer control (e.g., axis formatting).
   *
   * **Chart-type options** (toggles, bins, LSL/USL fallbacks, stacking, heatmap scale, etc.) should live here;
   * `mergeDashboardComponentConfigOverlay` merges them over legacy top-level fields for rendering and dirty checks.
   *
   * **Realtime:** optional `realtimeCategory`, `realtimeInstanceId` (namespace `/ws/{category}/{instanceId}`),
   * optional `realtimeEventName` (default `dashboard:chart:update`), `realtimeDataSourceUrl`, and
   * `realtime`: `{ mergeStrategy?: 'append' | 'replace', maxPoints?: number, streamDemo?: boolean }`.
   */
  config?: Record<string, unknown>;

  /**
   * Semantic column ids from the bound model (composite join + line/bar mapping).
   * `category` is a hierarchy (drill) order; `value` lists one series per measure column.
   *
   * Unified analytics slices may also send mapping inline as `map` or `columnMapping`
   * next to `data` / KPI scalars; the tile merges that over this schema mapping at render time.
   */
  columnMapping?: DashboardColumnMapping;

  /**
   * Optional per-tile AND filter over related datasource columns.
   * Omitted / empty = no filter. Viewers cannot clear; editors change via ellipsis Filter.
   */
  filter?: DashboardTileFilter;

  /**
   * Field renames for this chart when API payloads use different keys than semantic column ids.
   * For cross-source `columnMapping`, use `columnAliasesByDataSourceId` (one entry per `dataSource` id).
   */
  columnAliases?: DashboardColumnAlias[];
  columnAliasesByDataSourceId?: Record<string, DashboardColumnAlias[]>;

  /**
   * Optional AI prompt. Only used for `componentType === 'insight'`.
   */
  prompt?: LocalizedLabel | string;
  /**
   * Static insight copy for `componentType === 'insight'` (inline card, no AI run).
   * When set with `insightBody`, renders as a dashboard/presentation tile like KPIs and charts.
   */
  insightTitle?: LocalizedLabel | string;
  insightBody?: LocalizedLabel | string;
  /** @deprecated Prefer `aiAgentId` for the dashboard AI sparkle. Kept for insight flows. */
  agentId?: string;
  /**
   * When set, chart cards show a Sparkle control that opens `AiAgentDialog` in manual mode,
   * with preload route = effective data URL (component `dataSourceUrl` or dashboard `dataSourceUrl`).
   */
  aiAgentId?: string;

  semanticBinding?: DashboardSemanticBinding;
}

export interface DashboardTabConfig {
  id: string;
  label: LocalizedLabel;
  /** Stable explicit order persisted in schema; lower values render first. */
  tabOrder?: number;
  /**
   * Grid column count for this tab section. Defaults to {@link DASHBOARD_TAB_GRID_MAX_COLUMNS}.
   * Prefer per-component colSpan; tab-level columns are derived for layout only.
   */
  columns?: 1 | 2 | 3 | 4;
  /**
   * When true, the tab is hidden in viewer mode and preview mode.
   */
  invisible?: boolean;
  /**
   * @deprecated Use `invisible`. Kept for backward compatibility with existing schemas.
   */
  hiddenInViewer?: boolean;
  components: DashboardComponentConfig[];
}

/** Default grid columns for a tab when `columns` is omitted. */
export const DASHBOARD_TAB_GRID_MAX_COLUMNS = 4 as const;

export function getTabGridColumnCount(tab: DashboardTabConfig): 1 | 2 | 3 | 4 {
  const c = tab.columns;
  if (c === 1 || c === 2 || c === 3 || c === 4) return c;
  return DASHBOARD_TAB_GRID_MAX_COLUMNS;
}

/**
 * Mobile-first layout for {@link GridBuilder}: one column through `md`, full tab grid from `lg` up.
 */
export function getDashboardTabGridColumnsConfig(tab: DashboardTabConfig): {
  default: 1;
  md: 1;
  lg: 1 | 2 | 3 | 4;
} {
  const lg = getTabGridColumnCount(tab);
  return { default: 1, md: 1, lg };
}

export function isDashboardTabInvisible(tab: DashboardTabConfig): boolean {
  return tab.invisible === true || tab.hiddenInViewer === true;
}

/** Same shape as AI agent `entityType` — groups dashboards in listings. */
export interface DashboardEntityTypeRef {
  id: string;
  /** Plain English cache and/or localized label array for offline grouping. */
  label: string | LocalizedLabel;
}

export type DashboardCardRoundness = 0 | 4 | 8 | 12 | 16 | 20 | 24 | 28 | 32;

export type DashboardAiSummaryRunMode = 'manual' | 'automatic';

export interface DashboardUiConfig {
  /** Card corner radius in px for KPI/chart tiles (0-32, step 4). */
  cardRoundness?: DashboardCardRoundness | number;
  /**
   * Page URL query param names forwarded to dataSourceUrl fetches
   * (e.g. `correlationId` for log-trace search dashboards).
   */
  passUrlQueryParams?: string[];
  /** When true, dashboard is visible in every tenant (subject to role mappings). */
  applyToAllTenants?: boolean;
  /** Tenant refs when `applyToAllTenants` is false. */
  relatedTenants?: unknown[];
  /** Role → schemaAccess checklist mappings used by Security tab / ACL. */
  schemaAccessMappings?: unknown[];
  /**
   * When true, show {@link DashboardAiSummaryPanel} below KPI indicators and above tabs.
   * Uses already-loaded chart datasets (no second tile fetch).
   */
  enableAiSummary?: boolean;
  /**
   * Selection keys from Analyse with AI (`kpi:{id}` / `cmp:{id}`).
   * Only those tiles’ loaded datasets are passed into the summary agent.
   */
  aiSummarySelectionKeys?: string[];
  /** `manual` (default) waits for Suggest; `automatic` runs once data is loaded. */
  aiSummaryRunMode?: DashboardAiSummaryRunMode;
  /** Agent for the summary panel; defaults to {@link DEFAULT_DASHBOARD_AI_AGENT_ID}. */
  aiSummaryAgentId?: string;
}

/** Returned by `GET /api/dashboards` (lightweight list). */
export type DashboardListItem = {
  id: string;
  title: LocalizedLabel;
  description?: LocalizedLabel;
  /** @deprecated Use `description`. Kept for backward compatibility with older dashboard JSON. */
  subtitle?: LocalizedLabel;
  entityType?: DashboardEntityTypeRef;
  /** Server-computed: caller may edit this dashboard (ADMIN/CONTRIBUTOR or System Admin). */
  canEdit?: boolean;
};

export type DashboardFilterFieldType =
  | 'dateRange'
  | 'select'
  | 'search'
  | 'userPicker'
  | 'agentPicker'
  | 'tenantPicker'
  | 'lookupPicker'
  | 'numberRange';

export type DashboardFilterDef = {
  id: string;
  fieldType: DashboardFilterFieldType;
  /**
   * Localized field-style display name (e.g. Part / کالا).
   * For `lookupPicker`, this labels the control and picker dialog — not the lookups schema name.
   */
  label?: LocalizedLabel;
  /** URL query param key; falls back to data model `queryParams` mapping when omitted. */
  queryParam?: string;
  defaultValue?: string;
  /**
   * For `dateRange` filters: default lookback in days when the URL has no `from`/`to`.
   * Falls back to 7 when omitted. Use `0` for no default (all-time / empty range).
   */
  defaultRangeDays?: number;
  /** Restrict visibility: admin-only filters (e.g. user picker). */
  roles?: Array<'admin' | 'user'>;
  options?: Array<{ value: string; label: LocalizedLabel }>;
  /**
   * Key under unified payload `filterOptions` for dynamic select options
   * (e.g. `prePlans` on pre-plan analytics).
   */
  optionsKey?: string;
  /** When true (default for `select`), filter accepts multiple values (comma-separated in URL). */
  allowMultiple?: boolean;
  /** For `lookupPicker`: schema id for option source (usually `lookups`). */
  targetSchema?: string;
  /** For `lookupPicker`: lookup / reference entity id (supports `{{appContext.*}}`). */
  referenceEntityId?: string;
  /**
   * For `lookupPicker`: extra query params on the options request
   * (e.g. `CompanyUID: "{{appContext.selectedCompanyId}}"`).
   */
  queryParams?: Record<string, string>;
  /** For `numberRange`: inclusive lower bound of the control (e.g. 0). */
  min?: number;
  /** For `numberRange`: inclusive upper bound of the control (e.g. 1000). */
  max?: number;
  /** For `numberRange`: input step (default 1). */
  step?: number;
  /** For `numberRange`: URL/API key for the min value (e.g. `MinFirstRPN`). */
  queryParamMin?: string;
  /** For `numberRange`: URL/API key for the max value (e.g. `MaxFirstRPN`). */
  queryParamMax?: string;
  /**
   * When true, Apply is blocked until this filter has a value.
   * For `lookupPicker`, the stored value is always the option **id** (never `code` / label).
   */
  required?: boolean;
};

export interface DashboardSchema {
  id: string;
  title: LocalizedLabel;
  description?: LocalizedLabel;
  /** @deprecated Use `description`. Kept for backward compatibility with older dashboard JSON. */
  subtitle?: LocalizedLabel;
  /** Optional classification for builder list & `/dashboards` grouping. */
  entityType?: DashboardEntityTypeRef;

  /** Global dashboard filters rendered by {@link DashboardFiltersContainer}. */
  filters?: DashboardFilterDef[];
  /** chartKey / component ids excluded from global filter application. */
  excludedFilterComponents?: string[];

  /**
   * Endpoint that returns unified dashboard data payload.
   */
  dataSourceUrl: string;

  /**
   * Default calendar for date category axes when a chart omits `category.calendarType`
   * (or authors `gregorian`) and the UI language is not Jalali. Farsi (`fa`) defaults
   * to Shamsi; users can still switch per chart. Authored `shamsi` on a category sticks.
   */
  defaultCalendar?: DashboardDateCalendarType;

  /** Semantic model ids referenced by this dashboard (authoring / validation). */
  modelRefs?: string[];
  /** Optional dashboard-level UI presentation settings. */
  ui?: DashboardUiConfig;

  kpis?: DashboardKpiConfig[];
  tabs: DashboardTabConfig[];
}

export type AllDashboardSchemasFile = DashboardSchema[];

export function normalizeDashboardCardRoundness(value: unknown): DashboardCardRoundness {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return 12;
  const clamped = Math.max(0, Math.min(32, Math.round(n / 4) * 4));
  return clamped as DashboardCardRoundness;
}

export function getDashboardLocalizedText(
  value: DashboardLocalizedText | undefined,
  lang: string,
  fallbackLang: string
): string {
  if (value == null) return '';
  if (typeof value === 'string') return value.trim();
  return getLocalized(value, lang, fallbackLang);
}

/**
 * Flatten combined `{ en, fa }` entries into the app-standard one-key-per-object shape
 * used by TextInput/Textarea `allowTranslation` (`[{ en }, { fa }]`).
 */
export function toCanonicalLocalizedLabel(value: LocalizedLabel | undefined): LocalizedLabel {
  if (!Array.isArray(value) || value.length === 0) return [];
  const merged: Record<string, string> = {};
  for (const entry of value) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    for (const [lang, raw] of Object.entries(entry)) {
      if (typeof raw !== 'string') continue;
      const trimmed = raw.trim();
      if (!trimmed) continue;
      merged[lang] = trimmed;
    }
  }
  return Object.entries(merged).map(([lang, text]) => ({ [lang]: text }));
}

export function toEditableLocalizedText(value: DashboardLocalizedText | undefined, fallback = ''): LocalizedLabel {
  if (typeof value === 'string') {
    const trimmed = value.trim() || fallback;
    if (!trimmed) return [];
    return toCanonicalLocalizedLabel([{ en: trimmed, fa: trimmed }]);
  }
  if (Array.isArray(value) && value.length > 0) {
    const canonical = toCanonicalLocalizedLabel(value);
    if (canonical.length > 0) return canonical;
  }
  if (!fallback) return [];
  return toCanonicalLocalizedLabel([{ en: fallback, fa: fallback }]);
}

export function normalizeLocalizedTextFieldValue(v: unknown): DashboardLocalizedText | undefined {
  if (Array.isArray(v)) {
    const canonical = toCanonicalLocalizedLabel(v as LocalizedLabel);
    return canonical.length > 0 ? canonical : undefined;
  }
  const trimmed = String(v ?? '').trim();
  return trimmed || undefined;
}

export const getLocalized = (localized: LocalizedLabel | undefined, lang: string, fallbackLang: string): string => {
  if (!localized || localized.length === 0) return '';
  const desired = String(lang ?? '').trim().toLowerCase();
  const fallback = String(fallbackLang ?? '').trim().toLowerCase();
  const readByKey = (entry: Record<string, string> | undefined, key: string): string | undefined => {
    if (!entry || !key) return undefined;
    if (typeof entry[key] === 'string' && entry[key].trim().length > 0) return entry[key];
    const hitKey = Object.keys(entry).find((k) => k.toLowerCase() === key);
    if (!hitKey) return undefined;
    const v = entry[hitKey];
    return typeof v === 'string' && v.trim().length > 0 ? v : undefined;
  };

  for (const entry of localized) {
    const v = readByKey(entry, desired);
    if (v) return v;
  }
  for (const entry of localized) {
    const v = readByKey(entry, fallback);
    if (v) return v;
  }
  for (const entry of localized) {
    const v = Object.values(entry).find((x) => typeof x === 'string' && x.trim().length > 0);
    if (v) return v;
  }
  return '';
};

/**
 * Resolves which base URL to call for a chart/KPI row (same rules as `fetchChartDatasets`):
 * - Non-empty `dataSourceUrl` on the row → use it.
 * - Otherwise → use dashboard-level `dataSourceUrl`.
 * Pair with `chartKey`: when set, callers append `?chartKey=`; when absent, use full `response.data`.
 */
export function resolveDashboardEffectiveDataSourceUrl(
  componentOrKpi: { dataSourceUrl?: string },
  dashboardDataSourceUrl: string
): string {
  const u = componentOrKpi.dataSourceUrl?.trim();
  return u && u.length > 0 ? u : dashboardDataSourceUrl;
}

export function resolveDashboardComponentAiAgentId(component: DashboardComponentConfig): string {
  const id = component.aiAgentId ?? component.agentId;
  const t = typeof id === 'string' ? id.trim() : '';
  return t.length > 0 ? t : DEFAULT_DASHBOARD_AI_AGENT_ID;
}

export function resolveDashboardKpiAiAgentId(kpi: DashboardKpiConfig): string {
  const t = kpi.aiAgentId?.trim();
  return t && t.length > 0 ? t : DEFAULT_DASHBOARD_AI_AGENT_ID;
}

