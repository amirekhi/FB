import type { DashboardComponentConfig } from '@/gradian-ui/data-display/types/dashboard-schema';
import {
  patchKpiConfigWithTrendDirection,
  resolveDashboardKpiTrendDirection,
  type KpiTrendDirection,
} from '@/gradian-ui/analytics/indicators/kpi-indicator/utils/resolve-kpi-trend-direction';

/**
 * Keys stored in {@link DashboardComponentConfig.config} that also apply as chart
 * builder / toolbar options when merged onto the component (config wins over legacy top-level).
 *
 * Excludes nested-only bags (`quadrants`, gauge `thresholds`, realtime hints, etc.) — those stay under `config` and are read via `component.config` where needed.
 */
const CHART_OPTION_CONFIG_OVERLAY_KEYS = new Set<string>([
  'isStacked',
  'isHundredPercent',
  'showDataLabels',
  'showLegend',
  'scaleFromZero',
  'showGrowth',
  'enableAxisZoom',
  'heatmapColorScale',
  'heatmapViewMode',
  'calendarHighlightSelect',
  'calendarViewMode',
  'normalizeData',
  'boxPlotShowDataPoints',
  'boxPlotShowBoxes',
  'boxPlotExcludeOutliers',
  'controlChartShowUclLclMean',
  'controlChartShowMinMax',
  'controlChartShowCpCpk',
  'controlChartShowNelsonRules',
  'controlChartShowInsights',
  'controlChartShowUslLsl',
  'controlChartType',
  'controlChartSubgroupSize',
  'controlChartLSL',
  'controlChartUSL',
  'distributionChartShowHistogram',
  'distributionChartShowUclLclMean',
  'distributionChartShowUslLsl',
  'distributionChartBins',
  'distributionChartType',
  'distributionChartOrientation',
  'trendDirection',
]);

/**
 * Merge whitelisted chart-option fields from `component.config` onto the component object
 * for reads (schema may store them only under `config`). Later keys from config override top-level.
 */
export function mergeDashboardComponentConfigOverlay(c: DashboardComponentConfig): DashboardComponentConfig {
  const raw = c.config;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return c;
  const out = { ...c } as Record<string, unknown>;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!CHART_OPTION_CONFIG_OVERLAY_KEYS.has(k)) continue;
    out[k] = v;
  }
  return out as unknown as DashboardComponentConfig;
}

export function getChartOptionFieldFromDraft(
  draft: DashboardComponentConfig,
  fieldName: string
): unknown {
  if (fieldName === 'trendDirection') {
    return resolveDashboardKpiTrendDirection(
      (draft.config as Record<string, unknown> | undefined) ??
        (draft as unknown as Record<string, unknown>)
    );
  }
  const cfg = draft.config as Record<string, unknown> | undefined;
  if (cfg && Object.prototype.hasOwnProperty.call(cfg, fieldName)) {
    return cfg[fieldName];
  }
  return (draft as unknown as Record<string, unknown>)[fieldName];
}

/** Persist a chart-registry / toolbar field into `config` and drop a duplicate top-level copy when applicable. */
export function upsertChartOptionInComponentConfig(
  prev: DashboardComponentConfig,
  fieldName: string,
  value: unknown
): DashboardComponentConfig {
  if (fieldName === 'trendDirection') {
    const direction: KpiTrendDirection =
      value === 'lower-is-better' ? 'lower-is-better' : 'higher-is-better';
    return {
      ...prev,
      config: patchKpiConfigWithTrendDirection(
        prev.config as Record<string, unknown> | undefined,
        direction
      ),
    };
  }
  const cfg = { ...((prev.config as Record<string, unknown> | undefined) ?? {}) };
  cfg[fieldName] = value;
  const next = { ...prev, config: cfg } as DashboardComponentConfig;
  if (CHART_OPTION_CONFIG_OVERLAY_KEYS.has(fieldName)) {
    delete (next as unknown as Record<string, unknown>)[fieldName];
  }
  return next;
}
