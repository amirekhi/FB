import {
  DEFAULT_CONTROL_CHART_SUBGROUP_SIZE,
  DEFAULT_DISTRIBUTION_CHART_BINS,
  isAxisColumnMapping,
  parseControlChartSubgroupSize,
  parseControlChartType,
  parseCalendarHighlightSelect,
  parseCalendarViewMode,
  parseHeatmapColorScale,
  parseHeatmapViewMode,
  type DashboardChartComponentType,
  type DashboardComponentConfig,
  type DashboardDateCalendarType,
  type DashboardSortConfig,
  type CalendarHighlightSelect,
  type CalendarViewMode,
  type HeatmapColorScale,
  type HeatmapViewMode,
} from '@/gradian-ui/data-display/types/dashboard-schema';
import {
  parseNullDateStrategy,
  readDateAxisFromCategoryMapping,
  type NullDateStrategy,
} from '@/gradian-ui/analytics/charts/shared/utils/chart-date-utils';
import {
  parseScatterClusterCountFromConfig,
  parseScatterRegressionFromConfig,
} from '@/gradian-ui/analytics/charts/scatter/utils/scatter-controls-utils';
import {
  baselineBarRaceYearIndex,
  parseBarRaceIntervalFromConfig,
} from '@/gradian-ui/analytics/charts/bar-race';
import type { ScatterRegressionMode } from '@/gradian-ui/analytics/charts/scatter/types/scatter-regression-mode';
import type {
  DistributionOrientation,
  SupportedDistributionId,
} from '@/gradian-ui/analytics/charts/distributionchart/types';
import { baselineScaleFromZero } from '@/gradian-ui/data-display/utils/dashboard-scale-from-zero-baseline';
import { baselineEnableAxisZoom } from '@/gradian-ui/data-display/utils/dashboard-enable-axis-zoom-baseline';
import { resolveShowDataLabelsBaseline } from '@/gradian-ui/data-display/utils/dashboard-show-data-labels-baseline';
import { mergeDashboardComponentConfigOverlay } from '@/gradian-ui/data-display/utils/dashboard-component-config-overlay';

export type DashboardChartViewClientState = {
  viewChartType: DashboardChartComponentType;
  categoryDrillDepth: number;
  categoryDrillPath: string[];
  selectedCategoryColumnIndex: number | undefined;
  clientSortArray: DashboardSortConfig[];
  scatterRegression: ScatterRegressionMode;
  scatterClusterCount: number;
  paretoCutoff: number;
  paretoFilterOutAfterCutoff: boolean;
  barRacePlaying: boolean;
  barRaceIntervalMs: number;
  barRaceYearIndex: number;
  isStacked: boolean;
  isHundredPercent: boolean;
  showDataLabels: boolean;
  scaleFromZero: boolean;
  enableAxisZoom: boolean;
  boxPlotShowDataPoints: boolean;
  boxPlotShowBoxes: boolean;
  boxPlotExcludeOutliers: boolean;
  controlChartShowUclLclMean: boolean;
  controlChartShowUslLsl: boolean;
  controlChartShowMinMax: boolean;
  controlChartShowCpCpk: boolean;
  controlChartShowNelsonRules: boolean;
  controlChartShowInsights: boolean;
  controlChartType: NonNullable<DashboardComponentConfig['controlChartType']>;
  controlChartSubgroupSize: number;
  distributionChartShowHistogram: boolean;
  distributionChartShowUclLclMean: boolean;
  distributionChartShowUslLsl: boolean;
  distributionChartBins: number;
  distributionChartType: SupportedDistributionId;
  distributionChartOrientation: DistributionOrientation;
  showLegend: boolean;
  heatmapColorScale: HeatmapColorScale;
  heatmapViewMode: HeatmapViewMode;
  calendarHighlightSelect: CalendarHighlightSelect;
  calendarViewMode: CalendarViewMode;
  treeDrillDepth: number;
  dateCalendarType: DashboardDateCalendarType;
  dateHierarchyId: string;
  nullDateStrategyLocal: NullDateStrategy | null;
  /** True when client wants a vertical "today" line on date category axes (saved in `config.showTodayLine`). */
  showTodayLineLocal: boolean;
  /** Line / area: period-over-period growth % overlay (saved in `config.showGrowth`). */
  showGrowthLocal: boolean;
};

function sortConfigArraysEqual(a: DashboardSortConfig[], b: DashboardSortConfig[]): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Matches steady state after `resetChartView` + tree drill clamp effect. */
function baselineTreeDrillDepth(
  viewChartType: DashboardChartComponentType,
  treeCategoryLevelCount: number
): number {
  if (viewChartType !== 'tree') return 1;
  const md = Math.max(0, treeCategoryLevelCount - 1);
  if (md <= 0) return 0;
  return Math.min(1, md);
}

export type IsDashboardChartViewDirtyOptions = {
  /** When `component.showLegend` is unset, compare toggle to this auto baseline (series count). */
  autoShowLegendBaseline?: boolean;
  /** Mobile chart wrappers default showDataLabels off; keep dirty-check in sync. */
  isMobile?: boolean;
  /** Language / dashboard default calendar when mapping omits `calendarType`. */
  fallbackCalendar?: DashboardDateCalendarType;
  /** Distinct bar-race series steps — idle baseline is the last index. */
  barRaceSeriesStepCount?: number;
};

/** True when client chart toolbar state differs from the saved component schema baseline. */
export function isDashboardChartViewDirty(
  component: DashboardComponentConfig,
  schemaSortArray: DashboardSortConfig[],
  treeCategoryLevelCount: number,
  s: DashboardChartViewClientState,
  options?: IsDashboardChartViewDirtyOptions
): boolean {
  const baseline = mergeDashboardComponentConfigOverlay(component);
  const cfg = component.config as Record<string, unknown> | undefined;
  const baselineScatterReg = parseScatterRegressionFromConfig(cfg) ?? 'none';
  const baselineScatterClusters = parseScatterClusterCountFromConfig(cfg);
  const baselineBarRaceMs = parseBarRaceIntervalFromConfig(cfg);
  const dm = isAxisColumnMapping(component.columnMapping) ? component.columnMapping : undefined;
  const dr = readDateAxisFromCategoryMapping(dm, options?.fallbackCalendar);
  const baselineNull = parseNullDateStrategy(component.config?.nullDateStrategy) ?? null;
  const treeBaseline = baselineTreeDrillDepth(s.viewChartType, treeCategoryLevelCount);

  if (s.viewChartType !== component.componentType) return true;
  if (s.categoryDrillDepth !== 0) return true;
  if ((s.categoryDrillPath?.length ?? 0) > 0) return true;
  if (s.selectedCategoryColumnIndex !== undefined) return true;
  if (!sortConfigArraysEqual(s.clientSortArray, schemaSortArray)) return true;
  if (s.scatterRegression !== baselineScatterReg) return true;
  if (s.scatterClusterCount !== baselineScatterClusters) return true;
  if (s.paretoCutoff !== 80) return true;
  if (s.paretoFilterOutAfterCutoff !== true) return true;
  if (s.barRacePlaying !== false) return true;
  if (s.barRaceIntervalMs !== baselineBarRaceMs) return true;
  if (s.barRaceYearIndex !== baselineBarRaceYearIndex(options?.barRaceSeriesStepCount ?? 0)) return true;
  if (s.isStacked !== (baseline.isStacked === true)) return true;
  if (s.isHundredPercent !== (baseline.isHundredPercent === true)) return true;
  const baselineShowDataLabels = resolveShowDataLabelsBaseline(
    component.componentType,
    baseline.showDataLabels,
    { isMobile: options?.isMobile }
  );
  if (s.showDataLabels !== baselineShowDataLabels) return true;
  if (s.scaleFromZero !== baselineScaleFromZero(baseline)) return true;
  if (s.enableAxisZoom !== baselineEnableAxisZoom(baseline)) return true;
  if (s.boxPlotShowDataPoints !== (baseline.boxPlotShowDataPoints === true)) return true;
  if (s.boxPlotShowBoxes !== (baseline.boxPlotShowBoxes !== false)) return true;
  if (s.boxPlotExcludeOutliers !== (baseline.boxPlotExcludeOutliers !== false)) return true;
  if (s.controlChartShowUclLclMean !== (baseline.controlChartShowUclLclMean !== false)) return true;
  if (s.controlChartShowUslLsl !== (baseline.controlChartShowUslLsl !== false)) return true;
  if (s.controlChartShowMinMax !== (baseline.controlChartShowMinMax !== false)) return true;
  if (s.controlChartShowCpCpk !== (baseline.controlChartShowCpCpk !== false)) return true;
  if (s.controlChartShowNelsonRules !== (baseline.controlChartShowNelsonRules !== false)) return true;
  if (s.controlChartShowInsights !== (baseline.controlChartShowInsights !== false)) return true;
  if (s.controlChartType !== parseControlChartType(baseline.controlChartType)) return true;
  if (
    s.controlChartSubgroupSize !==
    parseControlChartSubgroupSize(baseline.controlChartSubgroupSize ?? DEFAULT_CONTROL_CHART_SUBGROUP_SIZE)
  )
    return true;
  if (s.distributionChartShowHistogram !== (baseline.distributionChartShowHistogram !== false)) return true;
  if (s.distributionChartShowUclLclMean !== (baseline.distributionChartShowUclLclMean !== false)) return true;
  if (s.distributionChartShowUslLsl !== (baseline.distributionChartShowUslLsl !== false)) return true;
  if (
    s.distributionChartBins !==
    Math.max(4, Math.min(60, Number(baseline.distributionChartBins ?? DEFAULT_DISTRIBUTION_CHART_BINS)))
  )
    return true;
  if (s.distributionChartType !== (baseline.distributionChartType ?? 'normal')) return true;
  if (s.distributionChartOrientation !== (baseline.distributionChartOrientation ?? 'vertical')) return true;
  if (s.viewChartType !== 'heatmap' && s.viewChartType !== '3dHeatmap') {
    if (typeof baseline.showLegend === 'boolean') {
      if (s.showLegend !== baseline.showLegend) return true;
    } else {
      const legendBaseline = options?.autoShowLegendBaseline ?? true;
      if (s.showLegend !== legendBaseline) return true;
    }
  }
  if (
    (s.viewChartType === 'heatmap' ||
      s.viewChartType === 'calendar' ||
      s.viewChartType === 'covarianceMatrix') &&
    s.heatmapViewMode !== parseHeatmapViewMode(baseline.heatmapViewMode)
  ) {
    return true;
  }
  if (
    (s.viewChartType === 'heatmap' || s.viewChartType === '3dHeatmap' || s.viewChartType === 'calendar') &&
    s.heatmapColorScale !== parseHeatmapColorScale(baseline.heatmapColorScale)
  ) {
    return true;
  }
  if (
    s.viewChartType === 'calendar' &&
    s.calendarHighlightSelect !== parseCalendarHighlightSelect(baseline.calendarHighlightSelect)
  ) {
    return true;
  }
  if (
    s.viewChartType === 'calendar' &&
    s.calendarViewMode !== parseCalendarViewMode(baseline.calendarViewMode)
  ) {
    return true;
  }
  if (s.treeDrillDepth !== treeBaseline) return true;
  if (s.dateCalendarType !== dr.calendarType) return true;
  if (s.dateHierarchyId !== dr.dateHierarchy) return true;
  if (s.nullDateStrategyLocal !== baselineNull) return true;

  const baselineShowTodayLine = cfg?.showTodayLine === true;
  if (s.showTodayLineLocal !== baselineShowTodayLine) return true;

  const baselineShowGrowth = cfg?.showGrowth === true;
  if (s.showGrowthLocal !== baselineShowGrowth) return true;

  return false;
}
