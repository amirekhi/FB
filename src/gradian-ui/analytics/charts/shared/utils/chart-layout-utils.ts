import { cn } from '@/gradian-ui/shared/utils';
import type { DashboardChartComponentType } from '@/gradian-ui/data-display/types/dashboard-schema';

/** Dashboard card plot area for globe map charts (3D globe needs extra vertical room). */
export const GLOBE_MAP_DEFAULT_HEIGHT_PX = 480;
/** Minimum height inside the globe map chart container when parent height is unconstrained. */
export const GLOBE_MAP_MIN_HEIGHT_PX = 420;
/** Dashboard card plot area for Mermaid / infographic tiles (diagrams need extra vertical room). */
export const MERMAID_INFOGRAPHIC_DEFAULT_HEIGHT_PX = 720;
/** Dashboard card plot area for box plots (whiskers, outliers, and points need extra vertical room). */
export const BOX_PLOT_DEFAULT_HEIGHT_PX = 480;

export const clampInt = (value: unknown, min: number, max: number): number => {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.trunc(n)));
};

export const normalizeColSpan = (
  colSpan: unknown,
  defaultColSpan: 1 | 2 | 3 | 4
): 1 | 2 | 3 | 4 => {
  const next = clampInt(colSpan, 1, 4) as 1 | 2 | 3 | 4;
  if (next < 1) return defaultColSpan;
  return next;
};

/**
 * Pack bento tiles into a fixed column grid: when a row has leftover space and the
 * next tile's preferred span would wrap (leaving a hole), shrink that tile to fill
 * the remaining slot instead.
 *
 * Example (columns=2): `[1, 2]` → `[1, 1]` so the second tile sits beside the first.
 */
export function packBentoColSpans<T extends { colSpan?: number | null }>(
  tiles: T[],
  columns = 2,
): Array<T & { colSpan: 1 | 2 | 3 | 4 }> {
  const cols = clampInt(columns, 1, 4);
  let used = 0;
  return tiles.map((tile) => {
    const preferred = normalizeColSpan(tile.colSpan, 1);
    const remaining = cols - used;
    const span = (
      preferred > remaining ? remaining : preferred
    ) as 1 | 2 | 3 | 4;
    used = (used + span) % cols;
    return { ...tile, colSpan: span };
  });
}

export const getColSpanClass = (colSpan: number | undefined): string => {
  const span = normalizeColSpan(colSpan, 1);
  // Use explicit classes so Tailwind can statically detect and generate them.
  // Mobile + md: always single column; lg+: apply schema colSpan.
  switch (span) {
    case 2:
      return 'col-span-1 lg:col-span-2';
    case 3:
      return 'col-span-1 lg:col-span-3';
    case 4:
      return 'col-span-1 lg:col-span-4';
    default:
      return 'col-span-1';
  }
};

/**
 * KPI container-query tiers sized like familiar screen breakpoints (not the tiny
 * default Tailwind `@md`/`@lg`/`@xl` container sizes of 28/32/36rem).
 * - md ≈ 48rem (768px) → 2 columns
 * - lg ≈ 64rem (1024px) → 3 columns
 * - xl ≈ 80rem (1280px) → 4 columns
 */
export const DASHBOARD_KPI_CQ_MD = '@[48rem]';
export const DASHBOARD_KPI_CQ_LG = '@[64rem]';
export const DASHBOARD_KPI_CQ_XL = '@[80rem]';

/**
 * Same as {@link getColSpanClass} but uses Tailwind container queries so
 * dashboard KPI rows respond to panel width, not the viewport.
 * Caps spans to the active column count at each container tier.
 */
export const getContainerColSpanClass = (colSpan: number | undefined): string => {
  const span = normalizeColSpan(colSpan, 1);
  switch (span) {
    case 2:
      return 'col-span-1 @[48rem]:col-span-2';
    case 3:
      return 'col-span-1 @[48rem]:col-span-2 @[64rem]:col-span-3';
    case 4:
      return 'col-span-1 @[48rem]:col-span-2 @[64rem]:col-span-3 @[80rem]:col-span-4';
    default:
      return 'col-span-1';
  }
};

/**
 * KPI indicator grid based on container width (not viewport).
 * < md: 1 · md: 2 · lg: 3 · xl+: 4
 */
export const DASHBOARD_KPI_INDICATOR_GRID_CLASS =
  'grid w-full grid-cols-1 @[48rem]:grid-cols-2 @[64rem]:grid-cols-3 @[80rem]:grid-cols-4 items-stretch gap-4';

/** Wrapper required for container-query variants on the KPI grid. */
export const DASHBOARD_KPI_INDICATOR_CONTAINER_CLASS = '@container w-full min-w-0';

/** KPI-style tiles (indicator, sentiment bar, trend card) — narrow embed width like IndicatorTile. */
export const COMPACT_KPI_EMBED_OUTER_CLASS = 'my-4 flex w-full min-w-0 justify-center';
export const COMPACT_KPI_EMBED_INNER_CLASS = 'w-full max-w-md min-w-0';

export function isCompactKpiChartType(componentType: DashboardChartComponentType): boolean {
  return componentType === 'segmentBar' || resolveDashboardKpiViewChartType(componentType) === 'trendCard';
}

/** KPI row tiles at the top of a dashboard (legacy indicator + trend card). */
export function isDashboardKpiRowComponentType(componentType: DashboardChartComponentType): boolean {
  return componentType === 'indicator' || componentType === 'trendCard';
}

/** Legacy KPI schemas use `indicator`; UI renders the trend card shell for both. */
export function resolveDashboardKpiViewChartType(
  componentType: DashboardChartComponentType,
): DashboardChartComponentType {
  return componentType === 'indicator' ? 'trendCard' : componentType;
}

export function getDefaultColSpanForChartType(
  componentType: DashboardChartComponentType,
): 1 | 2 | 3 | 4 {
  if (componentType === 'kpiGallery') return 4;
  if (componentType === 'advancedMatrix' || componentType === 'planningGantt') return 4;
  if (
    componentType === 'archifyArchitecture' ||
    componentType === 'archifyWorkflow' ||
    componentType === 'archifySequence' ||
    componentType === 'archifyDataflow' ||
    componentType === 'archifyLifecycle' ||
    componentType === 'archifyErd' ||
    componentType === 'flowGraph' ||
    componentType === 'mermaid'
  ) {
    return 4;
  }
  if (componentType === 'indicator' || isCompactKpiChartType(componentType)) return 1;
  return 2;
}
/** Minimum plot height when the parent flex chain has no explicit height (markdown / AI dialog embeds). */
export const CHART_PLOT_MIN_HEIGHT_PX = 240;

/** Compact KPI tiles size to their content instead of stretching to the grid row. */
export function isContentSizedDashboardChart(componentType: DashboardChartComponentType): boolean {
  return (
    resolveDashboardKpiViewChartType(componentType) === 'trendCard' ||
    componentType === 'segmentBar' ||
    componentType === 'calendarModern' ||
    componentType === 'activityRing' ||
    componentType === 'metroMap'
  );
}

/** Plot min-height: compact KPI tiles must not inherit the 240px ECharts floor. */
export function getChartPlotMinHeightPx(componentType: DashboardChartComponentType): number {
  if (
    componentType === 'trendCard' ||
    componentType === 'segmentBar' ||
    componentType === 'indicator' ||
    componentType === 'leaderboard' ||
    componentType === 'advancedMatrix' ||
    componentType === 'planningGantt' ||
    componentType === 'calendarModern' ||
    componentType === 'activityRing' ||
    componentType === 'metroMap'
  ) {
    return 0;
  }
  return CHART_PLOT_MIN_HEIGHT_PX;
}

/** Charts that size to content in markdown embeds (avoid fixed card height empty space). */
export function isAutoHeightEmbedChart(componentType: DashboardChartComponentType): boolean {
  return (
    componentType === 'kpiGallery' ||
    componentType === 'leaderboard' ||
    componentType === 'advancedMatrix' ||
    componentType === 'planningGantt' ||
    componentType === 'calendarModern' ||
    componentType === 'activityRing' ||
    componentType === 'metroMap'
  );
}

export const getDefaultCardHeightPx = (componentType: DashboardChartComponentType): number => {
  switch (componentType) {
    case 'indicator':
      return 180;
    case 'segmentBar':
      return 180;
    case 'trendCard':
      return 140;
    case 'kpiGallery':
      return 420;
    case 'leaderboard':
      // List/podium content usually needs less than a full ECharts card; embeds use auto height.
      return 280;
    case 'barRace':
      // Many ranked bars (default Top N 20) need more vertical room than a plain bar chart.
      return 560;
    case 'pie':
    case 'donut':
      return 320;
    case 'line':
    case 'area':
    case 'bar':
      return 320;
    case 'pareto':
      // Dual-axis + cumulative line + category labels need more vertical room than plain bars.
      return 480;
    case 'horizontalBar':
      // Category lists need more vertical room than vertical bars/lines.
      return 460;
    case 'scatter':
    case 'quadrant':
      return 380;
    case 'controlChart':
      return 420;
    case 'distributionChart':
      return 380;
    case 'ranking':
      // Bump charts need a bit more vertical room than line charts; grid uses pixels for the plot area.
      return 400;
    case 'heatmap':
    case '3dHeatmap':
    case 'riskHeatmap':
    case 'covarianceMatrix':
      return 340;
    case 'advancedMatrix':
      // Roadmap-style matrices size to content in embeds; dashboard cards get a tall default.
      return 520;
    case 'planningGantt':
      return 560;
    case 'calendar':
      // Extra vertical room for multi-year heatmaps; mobile uses taller cells so keep cards roomy.
      return 520;
    case 'calendarModern':
      // Skyline + optional indicator chips + streak stats.
      return 560;
    case 'activityRing':
      return 320;
    case 'metroMap':
      return 560;
    case 'waterfall':
    case 'candlestick':
      return 360;
    case 'boxPlot':
      return BOX_PLOT_DEFAULT_HEIGHT_PX;
    case 'tree':
    case 'treemap':
    case 'sankey':
    case 'chord':
    case 'network':
      return 400;
    case 'gauge':
      return 320;
    case 'funnel':
      return 340;
    case 'radar':
    case 'parallel':
      return 360;
    case 'graph':
      return 420;
    case 'flowGraph':
      // VPC / process graphs need room for multi-column node stacks in markdown embeds.
      return 720;
    case 'globeMap':
      return GLOBE_MAP_DEFAULT_HEIGHT_PX;
    case 'insight':
      return 420;
    case 'mermaid':
    case 'infographic':
      return MERMAID_INFOGRAPHIC_DEFAULT_HEIGHT_PX;
    case 'archifyArchitecture':
    case 'archifySequence':
    case 'archifyDataflow':
    case 'archifyLifecycle':
    case 'archifyErd':
      return 720;
    case 'archifyWorkflow':
      // Process-mining / multi-lane workflows need more vertical room than other Archify diagrams.
      return 860;
    case 'table':
      return 480;
    case 'logger':
      return 360;
    default:
      return 320;
  }
};

export const getCardClassName = (colSpan: number | undefined) => {
  return cn('h-full min-h-0', getColSpanClass(colSpan));
};

/** Like {@link getCardClassName} but uses container-query col spans (panel width, not viewport). */
export const getContainerCardClassName = (colSpan: number | undefined) => {
  return cn('h-full min-h-0', getContainerColSpanClass(colSpan));
};

