'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from 'next-themes';
import { motion } from 'framer-motion';
import { ChartColumn, Maximize2, RefreshCw, Info } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DemoModeBadge, type RealtimePauseControls } from '@/components/layout/DemoModeBadge';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import type {
  DashboardComponentConfig,
  DashboardKpiConfig,
  DashboardChartComponentType,
  DashboardColumnMapping,
  DashboardDateCalendarType,
} from '@/gradian-ui/data-display/types/dashboard-schema';
import {
  DEFAULT_CONTROL_CHART_SUBGROUP_SIZE,
  type ControlChartType,
  DEFAULT_DISTRIBUTION_CHART_BINS,
  getLocalized,
  type LocalizedLabel,
  parseControlChartSubgroupSize,
  parseControlChartType,
  resolveDashboardComponentAiAgentId,
  resolveDashboardKpiAiAgentId,
} from '@/gradian-ui/data-display/types/dashboard-schema';
import { DashboardChartAiAgentButton } from '@/gradian-ui/data-display/components/DashboardChartAiAgentButton';
import { KPIIndicator } from '@/gradian-ui/analytics/indicators/kpi-indicator';
import { TrendCardDecorBg } from '@/gradian-ui/analytics/charts/trend-card/components/TrendCardDecorBg';
import { TrendCardStatsPopoverFromModel } from '@/gradian-ui/analytics/charts/trend-card/components/TrendCardStatsPopover';
import {
  normalizeTrendCardDataset,
  resolveTrendCardSemanticSparklineTone,
  type TrendCardSparklineTone,
} from '@/gradian-ui/analytics/charts/trend-card/utils/normalize-trend-card-dataset';
import type { TrendCardChartMode, TrendCardModel } from '@/gradian-ui/analytics/charts/trend-card/types';
import { renderDashboardChart } from '@/gradian-ui/analytics/charts/shared/registry/echartsChartRegistry';
import type { DashboardChartRenderContext } from '@/gradian-ui/analytics/charts/shared/dashboard-charts/types';
import type { EChartsDashboardChartApi } from '@/gradian-ui/analytics/charts/shared/dashboard-charts/echarts/EChartsDashboardChart';
import { chartSupportsCategoryAxisDataZoomReset } from '@/gradian-ui/analytics/charts/shared/utils/echarts-large-line-scale';
import {
  getCardClassName,
  getChartPlotMinHeightPx,
  getColSpanClass,
  getDefaultCardHeightPx,
  isAutoHeightEmbedChart,
  resolveDashboardKpiViewChartType,
  isContentSizedDashboardChart,
} from '@/gradian-ui/analytics/charts/shared/utils/chart-layout-utils';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { navigateComponentUrl } from '@/gradian-ui/data-display/utils/navigate-component-url';
import {
  DASHBOARD_BENTO_TILE_CLASS,
  DASHBOARD_BENTO_TILE_ICON_CLASS,
} from '@/gradian-ui/data-display/utils/dashboard-bento-styles';
import {
  dashboardChartTitleOrderClass,
  dashboardChartTitleRowClass,
  dashboardChartTitleTextClass,
  dashboardChartPresentationActionsPinClass,
  dashboardChartPresentationTitleInsetClass,
  isDashboardChartTitleRtl,
} from '@/gradian-ui/data-display/utils/dashboard-chart-title-layout.util';
import {
  formatDashboardChartTitleWithUnit,
  resolveDashboardValueAxisUnitLabel,
} from '@/gradian-ui/data-display/utils/display-format-string';
import { ChartModal } from '@/gradian-ui/data-display/components/ChartModal';
import { ChartDataViewer } from '@/gradian-ui/data-display/components/ChartTableViewer';
import { ChartSkeleton } from '@/gradian-ui/data-display/components/ChartSkeleton';
import { isDashboardChartViewDirty } from '@/gradian-ui/data-display/utils/is-dashboard-chart-view-dirty';
import {
  getDashboardChartViewSession,
  setDashboardChartViewSession,
  type DashboardChartViewSessionState,
} from '@/gradian-ui/data-display/utils/dashboard-chart-view-session-store';
import { resolveScaleFromZeroBaseline } from '@/gradian-ui/data-display/utils/dashboard-scale-from-zero-baseline';
import { mergeSchemaAndDatasetColumnMapping } from '@/gradian-ui/data-display/utils/merge-dataset-column-mapping.util';
import {
  chartSupportsEnableAxisZoomToggle,
  resolveEnableAxisZoomBaseline,
} from '@/gradian-ui/data-display/utils/dashboard-enable-axis-zoom-baseline';
import { resolveShowDataLabelsBaseline, CHART_SHOW_DATA_LABELS_MOBILE_MQ, readIsChartMobileViewport } from '@/gradian-ui/data-display/utils/dashboard-show-data-labels-baseline';
import { useMediaQuery } from '@/gradian-ui/shared/hooks/use-media-query';
import { mergeDashboardComponentConfigOverlay } from '@/gradian-ui/data-display/utils/dashboard-component-config-overlay';
import { chartTypeSupportsShowTodayLine } from '@/gradian-ui/analytics/charts/shared/utils/chart-show-today-line';
import { chartTypeSupportsShowGrowth } from '@/gradian-ui/analytics/charts/shared/utils/chart-show-growth';
import { chartTypeSupportsGrowthMode } from '@/gradian-ui/analytics/charts/shared/utils/chart-growth-mode';
import { deriveDefaultShowLegendForDashboardChart } from '@/gradian-ui/analytics/charts/shared/utils/chart-data-utils';
import { normalizeNetworkDatasetForDataView } from '@/gradian-ui/analytics/charts/network/utils/network-data-view-utils';
import {
  buildControlChartAnalysis,
  ControlChartOverallInsights,
  ControlChartOverallStatusBadge,
} from '@/gradian-ui/analytics/charts/controlchart';
import { extractDistributionValues } from '@/gradian-ui/analytics/charts/distributionchart/utils/distribution-dataset';
import { toDashboardChartRows, replaceDashboardChartRows } from '@/gradian-ui/analytics/charts/shared/utils/dashboard-chart-rows';
import {
  exportChartDatasetAsCsv,
  exportChartDatasetAsExcel,
  exportChartElementAsPng,
  readChartExportTable,
} from '@/gradian-ui/data-display/utils/chart-export-utils';
import {
  parseChartDatasetCsv,
  parseChartDatasetExcel,
  type ChartImportResult,
} from '@/gradian-ui/data-display/utils/chart-import-utils';
import { isGraphExportDataset } from '@/gradian-ui/data-display/hierarchy/hierarchy-entities-to-graph.util';
import { getT } from '@/gradian-ui/shared/utils/translation-utils';
import type { ScatterRegressionMode } from '@/gradian-ui/analytics/charts/scatter/types/scatter-regression-mode';
import type {
  DistributionOrientation,
  SupportedDistributionId,
} from '@/gradian-ui/analytics/charts/distributionchart/types';
import {
  parseScatterClusterCountFromConfig,
  parseScatterRegressionFromConfig,
} from '@/gradian-ui/analytics/charts/scatter/utils/scatter-controls-utils';
import {
  BAR_RACE_INITIAL_STEP_INDEX,
  getBarRaceSortedSeriesValues,
  parseBarRaceIntervalFromConfig,
  parseBarRaceTopNFromConfig,
} from '@/gradian-ui/analytics/charts/bar-race';
import {
  chartTypeSupportsCompareMode,
  collectChartCompareItems,
  mergeCompareIntoAiContextQuery,
} from '@/gradian-ui/analytics/charts/shared/utils/chart-compare-mode';
import {
  isDashboardRealtimeTileConfig,
  parseDashboardRealtimeBlock,
  resolveRealtimeMaxPoints,
} from '@/gradian-ui/data-display/utils/dashboard-realtime-config';
import type { SemanticColumnDataType, SemanticDataModel } from '@/gradian-ui/analytics/semantic-model/types/semantic-data-model';
import { collectCalendarTimelineExpandableRowKeys } from '@/gradian-ui/analytics/charts/calendar-heatmap/utils/build-calendar-timeline-option';
import { getTreeHierarchyLevelCount } from '@/gradian-ui/analytics/charts/tree';
import { mergeSemanticLabelsIntoComponentConfig } from '@/gradian-ui/analytics/charts/shared/utils/echarts-column-mapper';
import { PRESENTATION_INTERACTIVE_VIEWPORT_ATTR } from '@/gradian-ui/data-display/presentation-slider/utils/presentation-interactive-viewport.util';
import {
  applyFocusedCategoryDrillDown,
  applyToolbarDrillDepthChange,
  buildCategoryDrillSignature,
  getCategoryDrillDepthFromConfig,
  getEffectiveCategoryLevelCount,
  mergeCategoryDrillIntoAiContextQuery,
  parentCategoryKeyFromDrillKey,
} from '@/gradian-ui/analytics/charts/shared/utils/drill-down-utils';
import { buildColumnDataTypesByIdForChartKey } from '@/gradian-ui/analytics/charts/shared/utils/semantic-column-types-for-chart-key';
import {
  categoryValuesMostlyDateLike,
  mergeDateAxisIntoColumnMapping,
  parseNullDateStrategy,
  readDateAxisFromCategoryMapping,
  resolveEffectiveDashboardCalendar,
  type NullDateStrategy,
} from '@/gradian-ui/analytics/charts/shared/utils/chart-date-utils';
import {
  isAxisColumnMapping,
  parseCalendarHighlightSelect,
  parseCalendarViewMode,
  parseHeatmapColorScale,
  parseHeatmapViewMode,
  parseMapType,
  parseMapValueMode,
} from '@/gradian-ui/data-display/types/dashboard-schema';
import {
  chartTypeHidesHeatmapLegend,
  chartTypeUsesHeatmapColorScale,
} from '@/gradian-ui/analytics/charts/heatmap/utils/heatmap-view-mode';
import { ChartControlPanel, ChartDrillDownControls } from '@/gradian-ui/data-display/components/ChartControlPanel';
import { resolveDashboardComponentRenderAbsoluteUrl } from '@/gradian-ui/analytics/analytics-embed/dashboard-component-render-url.util';
import { TileFilterIndicator, applyTileFilterToDataset, tileFilterHasConditions, resolveTileFilterColumns } from '@/gradian-ui/analytics/charts/shared/tile-filter';
import { getChartMeta } from '@/gradian-ui/analytics/charts/shared/registry/chart-registry';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import {
  extractKpiNumber,
  extractKpiPreviousNumber,
  extractKpiTargetNumber,
  extractKpiTimeSeries,
} from '@/gradian-ui/data-display/dashboard-tiles/kpi-tile-utils';
import { cn } from '@/lib/utils';


const resolveControlChartTypeForUi = (raw: unknown): ControlChartType => {
  const parsed = parseControlChartType(raw);
  return parsed === 'auto' ? 'i' : parsed;
};

function chartImportFailureMessage(
  result: Extract<ChartImportResult, { ok: false }>,
  lang: string,
  fallbackLang: string,
): string {
  if (result.code === 'missing-columns') {
    const columns = result.missingColumns?.join(', ') ?? '';
    const label = getT('CHART_IMPORT_MISSING_COLUMNS', lang, fallbackLang);
    return columns ? `${label}: ${columns}` : label;
  }
  const key =
    result.code === 'empty'
      ? 'CHART_IMPORT_EMPTY'
      : result.code === 'too-many-rows'
        ? 'CHART_IMPORT_TOO_MANY_ROWS'
        : result.code === 'too-many-columns'
          ? 'CHART_IMPORT_TOO_MANY_COLUMNS'
          : 'CHART_IMPORT_UNREADABLE';
  return getT(key, lang, fallbackLang);
}

export const ChartWrapper: React.FC<{
  component: DashboardComponentConfig;
  requirementId: string;
  dataset?: unknown;
  isLoading?: boolean;
  lang: string;
  fallbackLang: string;
  dashboardId?: string;
  dashboardDataSourceUrl: string;
  /** When set, AI sparkle uses data-source preload (presentations) instead of `/api/dashboards/...`. */
  aiPreloadDataSourceUrl?: string;
  dashboardTitle: string;
  dashboardSubtitle?: string;
  onRefresh?: (options?: { optimisticClear?: boolean }) => void;
  refreshNonce?: number;
  semanticModel?: SemanticDataModel;
  cardRoundnessPx?: number;
  realtimePause?: RealtimePauseControls;
  /** Registers per-`chartKey` max points for websocket merge (viewer override from Chart Setting). */
  onRegisterRealtimeMaxPoints?: (chartKey: string, maxPoints: number) => void;
  /** When true, suppress the per-tile LIVE badge (use a consolidated dashboard badge instead). */
  hideLiveBadge?: boolean;
  contextQuery?: Record<string, unknown> | null;
  /** Dashboard-level default when component category omits `calendarType`. */
  defaultCalendar?: DashboardDateCalendarType;
  /** `embed` = markdown / AI dialog (explicit plot height; no grid `h-full` chain). */
  layout?: 'dashboard' | 'embed';
  /** Fill parent height without forcing the default dashboard minHeight (presentation slides). */
  fillHeight?: boolean;
  /** Stretch to the grid row height (KPI row) without presentation-slide styling. */
  stretchInGrid?: boolean;
  /** Skip tile entrance motion (e.g. dashboard tab remount after first visit). */
  skipEntranceAnimation?: boolean;
  renderFn?: (ctx: DashboardChartRenderContext) => React.ReactNode;
}> = ({
  component,
  requirementId,
  dataset: rawDataset,
  isLoading = false,
  lang,
  fallbackLang,
  dashboardId,
  dashboardDataSourceUrl,
  aiPreloadDataSourceUrl,
  dashboardTitle,
  dashboardSubtitle,
  onRefresh,
  refreshNonce = 0,
  semanticModel,
  cardRoundnessPx,
  realtimePause,
  onRegisterRealtimeMaxPoints,
  hideLiveBadge = false,
  contextQuery,
  defaultCalendar,
  layout = 'dashboard',
  fillHeight = false,
  stretchInGrid = false,
  skipEntranceAnimation = false,
  renderFn,
}) => {
  const isEmbedLayout = layout === 'embed';
  const dashboardDefaultCalendar: DashboardDateCalendarType = resolveEffectiveDashboardCalendar({
    language: lang,
    schemaDefault: defaultCalendar,
  });
  const rootRef = useRef<HTMLDivElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const { resolvedTheme: systemTheme } = useTheme();
  const [forceLightTheme, setForceLightTheme] = useState(false);
  useLayoutEffect(() => {
    setForceLightTheme(
      Boolean(
        rootRef.current?.closest(
          '.intro-gradian, .webpage-renderer, .webpage-shell, .markdown-webpage-embed'
        )
      )
    );
  }, []);
  const resolvedTheme = forceLightTheme ? 'light' : systemTheme;
  const baseTitle = getLocalized(component.label, lang, fallbackLang);
  const displayUnitLabel = resolveDashboardValueAxisUnitLabel(component, lang, fallbackLang);
  const title = formatDashboardChartTitleWithUnit(baseTitle, displayUnitLabel);
  const subtitle = component.description ? getLocalized(component.description, lang, fallbackLang) : undefined;
  const componentUrl =
    typeof component.componentUrl === 'string' ? component.componentUrl.trim() || undefined : undefined;
  const mergedChartSchema = useMemo(() => mergeDashboardComponentConfigOverlay(component), [component]);
  /** Live viewer toolbar state (sort, stack, …) so presentation remounts match the dashboard. */
  const [initialSessionView] = useState(() =>
    getDashboardChartViewSession(dashboardId, component.id)
  );
  const skipSchemaViewSyncOnceRef = useRef(Boolean(initialSessionView));
  const skipBarRaceDatasetResetOnceRef = useRef(Boolean(initialSessionView));
  const skipBarRaceCompareResetOnceRef = useRef(Boolean(initialSessionView));
  const [viewChartType, setViewChartType] = useState<DashboardChartComponentType>(
    () =>
      resolveDashboardKpiViewChartType(
        initialSessionView?.viewChartType ?? component.componentType,
      ),
  );
  const chartTypeIcon = getChartMeta(viewChartType)?.icon;
  const headerIconName =
    viewChartType === 'trendCard' && component.icon?.trim()
      ? component.icon.trim()
      : chartTypeIcon;
  const trendCardIconColor =
    viewChartType === 'trendCard' && component.color?.trim() ? component.color.trim() : undefined;
  const headerIconChip = headerIconName ? (
    <span
      className={cn(
        // Same flat chip as KPI / trend tiles — avoid multi-stop gradients that muddy Lucide strokes.
        DASHBOARD_BENTO_TILE_ICON_CLASS,
        trendCardIconColor && 'bg-transparent dark:bg-transparent dark:text-inherit',
      )}
      style={
        trendCardIconColor
          ? {
              backgroundColor: `color-mix(in srgb, ${trendCardIconColor} 18%, transparent)`,
              color: trendCardIconColor,
            }
          : undefined
      }
    >
      <IconRenderer iconName={headerIconName} className="h-4 w-4 shrink-0" />
    </span>
  ) : null;
  const headerIconBeforeTitle = headerIconChip;
  /**
   * Ephemeral session dataset. CSV/Excel import replaces in-memory rows for
   * this ChartWrapper mount only. Not written to dashboard config or the
   * server. Cleared when the parent dataset reference or refresh nonce
   * changes so a live refetch wins.
   */
  const [sessionDatasetOverride, setSessionDatasetOverride] = useState<unknown | null>(null);
  useEffect(() => {
    setSessionDatasetOverride(null);
  }, [rawDataset, refreshNonce]);
  const sourceDataset = sessionDatasetOverride !== null ? sessionDatasetOverride : rawDataset;
  const dataset = useMemo(
    () => applyTileFilterToDataset(sourceDataset, component.filter),
    [sourceDataset, component.filter]
  );
  const baseHeightPx = getDefaultCardHeightPx(viewChartType);
  const chartKey = component.chartKey ?? requirementId;
  const aiButtonCommonProps = {
    aiAgentId: resolveDashboardComponentAiAgentId(component),
    chartLabel: title,
    dashboardTitle,
    dashboardSubtitle,
    chartDescription: subtitle,
    dataset,
    preloadDataSourceUrl: aiPreloadDataSourceUrl,
    componentType: viewChartType,
    chartKey: component.chartKey,
    component,
    contextQuery,
    ...(aiPreloadDataSourceUrl
      ? {}
      : dashboardId
        ? { dashboardId, tileId: component.id }
        : { useInlineDataset: true as const }),
  };
  const showRealtimeLiveBadge =
    !hideLiveBadge && isDashboardRealtimeTileConfig(component.config as Record<string, unknown> | undefined);
  const showChartSkeleton = sourceDataset === undefined;
  const [isChartModalOpen, setIsChartModalOpen] = useState(false);
  const [isChartModalMaximized, setIsChartModalMaximized] = useState(false);
  const [tableView, setTableView] = useState(false);
  const [categoryDrillDepth, setCategoryDrillDepth] = useState(() =>
    initialSessionView?.categoryDrillDepth ??
    getCategoryDrillDepthFromConfig(component.config as Record<string, unknown> | undefined)
  );
  const [categoryDrillPath, setCategoryDrillPath] = useState<string[]>(
    () => initialSessionView?.categoryDrillPath ?? []
  );
  const [selectedCategoryColumnIndex, setSelectedCategoryColumnIndex] = useState<number | undefined>(
    () => initialSessionView?.selectedCategoryColumnIndex
  );
  const [scatterRegression, setScatterRegression] = useState<ScatterRegressionMode>(() => {
    return (
      initialSessionView?.scatterRegression ??
      parseScatterRegressionFromConfig(component.config as Record<string, unknown> | undefined) ??
      'none'
    );
  });
  const [scatterClusterCount, setScatterClusterCount] = useState<number>(() =>
    initialSessionView?.scatterClusterCount ??
    parseScatterClusterCountFromConfig(component.config as Record<string, unknown> | undefined),
  );
  const [paretoCutoff, setParetoCutoff] = useState(() => initialSessionView?.paretoCutoff ?? 80);
  const [paretoFilterOutAfterCutoff, setParetoFilterOutAfterCutoff] = useState(
    () => initialSessionView?.paretoFilterOutAfterCutoff ?? true
  );
  const [barRacePlaying, setBarRacePlaying] = useState(() => initialSessionView?.barRacePlaying ?? false);
  const [barRaceIntervalMs, setBarRaceIntervalMs] = useState<number>(() =>
    initialSessionView?.barRaceIntervalMs ??
    parseBarRaceIntervalFromConfig(component.config as Record<string, unknown> | undefined),
  );
  const [barRaceYearIndex, setBarRaceYearIndex] = useState(
    () => initialSessionView?.barRaceYearIndex ?? BAR_RACE_INITIAL_STEP_INDEX
  );
  const [barRaceCompareSelectedIds, setBarRaceCompareSelectedIds] = useState<string[]>(
    () => initialSessionView?.barRaceCompareSelectedIds ?? []
  );
  const [barRaceTopN, setBarRaceTopN] = useState<number>(() =>
    parseBarRaceTopNFromConfig(component.config as Record<string, unknown> | undefined)
  );
  const [isStacked, setIsStacked] = useState<boolean>(
    () => initialSessionView?.isStacked ?? mergedChartSchema.isStacked === true
  );
  const [isHundredPercent, setIsHundredPercent] = useState<boolean>(
    () => initialSessionView?.isHundredPercent ?? mergedChartSchema.isHundredPercent === true
  );
  const isMobileViewport = useMediaQuery(CHART_SHOW_DATA_LABELS_MOBILE_MQ, false);
  const [showDataLabels, setShowDataLabels] = useState<boolean>(() =>
    initialSessionView?.showDataLabels ??
    resolveShowDataLabelsBaseline(component.componentType, mergedChartSchema.showDataLabels, {
      isMobile: readIsChartMobileViewport(),
    })
  );
  const prevIsMobileViewportRef = useRef<boolean | null>(null);
  const [scaleFromZero, setScaleFromZero] = useState<boolean>(
    () => initialSessionView?.scaleFromZero ?? resolveScaleFromZeroBaseline(component)
  );
  const [enableAxisZoom, setEnableAxisZoom] = useState<boolean>(
    () => initialSessionView?.enableAxisZoom ?? resolveEnableAxisZoomBaseline(component)
  );
  const [boxPlotShowDataPoints, setBoxPlotShowDataPoints] = useState<boolean>(
    () => initialSessionView?.boxPlotShowDataPoints ?? mergedChartSchema.boxPlotShowDataPoints === true
  );
  const [boxPlotShowBoxes, setBoxPlotShowBoxes] = useState<boolean>(
    () => initialSessionView?.boxPlotShowBoxes ?? mergedChartSchema.boxPlotShowBoxes !== false
  );
  const [boxPlotExcludeOutliers, setBoxPlotExcludeOutliers] = useState<boolean>(
    () => initialSessionView?.boxPlotExcludeOutliers ?? mergedChartSchema.boxPlotExcludeOutliers !== false
  );
  const [controlChartShowUclLclMean, setControlChartShowUclLclMean] = useState<boolean>(
    () => initialSessionView?.controlChartShowUclLclMean ?? mergedChartSchema.controlChartShowUclLclMean !== false
  );
  const [controlChartShowUslLsl, setControlChartShowUslLsl] = useState<boolean>(
    () => initialSessionView?.controlChartShowUslLsl ?? mergedChartSchema.controlChartShowUslLsl !== false
  );
  const [controlChartShowMinMax, setControlChartShowMinMax] = useState<boolean>(
    () => initialSessionView?.controlChartShowMinMax ?? mergedChartSchema.controlChartShowMinMax !== false
  );
  const [controlChartShowCpCpk, setControlChartShowCpCpk] = useState<boolean>(
    () => initialSessionView?.controlChartShowCpCpk ?? mergedChartSchema.controlChartShowCpCpk !== false
  );
  const [controlChartShowNelsonRules, setControlChartShowNelsonRules] = useState<boolean>(
    () => initialSessionView?.controlChartShowNelsonRules ?? mergedChartSchema.controlChartShowNelsonRules !== false
  );
  const [controlChartShowInsights, setControlChartShowInsights] = useState<boolean>(
    () => initialSessionView?.controlChartShowInsights ?? mergedChartSchema.controlChartShowInsights !== false
  );
  const [controlChartType, setControlChartType] = useState<ControlChartType>(
    () => initialSessionView?.controlChartType ?? resolveControlChartTypeForUi(mergedChartSchema.controlChartType)
  );
  const [controlChartSubgroupSize, setControlChartSubgroupSize] = useState<number>(
    () =>
      initialSessionView?.controlChartSubgroupSize ??
      parseControlChartSubgroupSize(mergedChartSchema.controlChartSubgroupSize ?? DEFAULT_CONTROL_CHART_SUBGROUP_SIZE)
  );
  const [distributionChartShowHistogram, setDistributionChartShowHistogram] = useState<boolean>(
    () =>
      initialSessionView?.distributionChartShowHistogram ??
      mergedChartSchema.distributionChartShowHistogram !== false
  );
  const [distributionChartShowUclLclMean, setDistributionChartShowUclLclMean] = useState<boolean>(
    () =>
      initialSessionView?.distributionChartShowUclLclMean ??
      mergedChartSchema.distributionChartShowUclLclMean !== false
  );
  const [distributionChartShowUslLsl, setDistributionChartShowUslLsl] = useState<boolean>(
    () =>
      initialSessionView?.distributionChartShowUslLsl ?? mergedChartSchema.distributionChartShowUslLsl !== false
  );
  const [distributionChartBins, setDistributionChartBins] = useState<number>(
    () =>
      initialSessionView?.distributionChartBins ??
      Math.max(4, Math.min(60, Number(mergedChartSchema.distributionChartBins ?? DEFAULT_DISTRIBUTION_CHART_BINS)))
  );
  const [distributionChartType, setDistributionChartType] = useState<SupportedDistributionId>(
    () => initialSessionView?.distributionChartType ?? mergedChartSchema.distributionChartType ?? 'normal'
  );
  const [distributionChartOrientation, setDistributionChartOrientation] = useState<DistributionOrientation>(
    () =>
      initialSessionView?.distributionChartOrientation ?? mergedChartSchema.distributionChartOrientation ?? 'vertical'
  );
  const [heatmapColorScaleLocal, setHeatmapColorScaleLocal] = useState(() =>
    initialSessionView?.heatmapColorScale ?? parseHeatmapColorScale(mergedChartSchema.heatmapColorScale)
  );
  const [heatmapViewModeLocal, setHeatmapViewModeLocal] = useState(() =>
    initialSessionView?.heatmapViewMode ?? parseHeatmapViewMode(mergedChartSchema.heatmapViewMode)
  );
  const [calendarHighlightSelectLocal, setCalendarHighlightSelectLocal] = useState(() =>
    initialSessionView?.calendarHighlightSelect ??
    parseCalendarHighlightSelect(mergedChartSchema.calendarHighlightSelect)
  );
  const [calendarViewModeLocal, setCalendarViewModeLocal] = useState(() =>
    initialSessionView?.calendarViewMode ?? parseCalendarViewMode(mergedChartSchema.calendarViewMode)
  );
  const [mapTypeLocal, setMapTypeLocal] = useState(
    () => initialSessionView?.mapType ?? parseMapType(mergedChartSchema.mapType)
  );
  const [mapValueModeLocal, setMapValueModeLocal] = useState(
    () => initialSessionView?.mapValueMode ?? parseMapValueMode(mergedChartSchema.mapValueMode)
  );
  const chartExportRef = React.useRef<HTMLDivElement | null>(null);
  const echartsCardApiRef = React.useRef<EChartsDashboardChartApi | null>(null);
  const echartsModalApiRef = React.useRef<EChartsDashboardChartApi | null>(null);
  const resetCardDataZoom = React.useCallback(() => {
    echartsCardApiRef.current?.resetDataZoom();
  }, []);
  const resetModalDataZoom = React.useCallback(() => {
    echartsModalApiRef.current?.resetDataZoom();
  }, []);
  const [categoryDataZoomAtInitial, setCategoryDataZoomAtInitial] = React.useState(true);
  const [categoryDataZoomAtInitialModal, setCategoryDataZoomAtInitialModal] = React.useState(true);

  React.useEffect(() => {
    setCategoryDataZoomAtInitial(true);
  }, [viewChartType, refreshNonce, requirementId]);

  React.useEffect(() => {
    if (isChartModalOpen) setCategoryDataZoomAtInitialModal(true);
  }, [isChartModalOpen, viewChartType, requirementId, refreshNonce]);

  React.useEffect(() => {
    if (showChartSkeleton) return;
    const frameId = window.requestAnimationFrame(() => {
      echartsCardApiRef.current?.resize();
    });
    const settleId = window.setTimeout(() => {
      echartsCardApiRef.current?.resize();
    }, 200);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(settleId);
    };
  }, [showChartSkeleton, dataset, refreshNonce, requirementId]);

  React.useEffect(() => {
    if (!isChartModalOpen) return;
    const frameId = window.requestAnimationFrame(() => {
      echartsModalApiRef.current?.resize();
    });
    const settleId = window.setTimeout(() => {
      echartsModalApiRef.current?.resize();
    }, 200);
    const settleId2 = window.setTimeout(() => {
      echartsModalApiRef.current?.resize();
    }, 450);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(settleId);
      window.clearTimeout(settleId2);
    };
  }, [isChartModalOpen, isChartModalMaximized]);

  const schemaSortArray = useMemo(() => {
    const raw = component.columnMapping?.sortArray;
    return Array.isArray(raw) ? raw : [];
  }, [component.columnMapping?.sortArray]);
  const [clientSortArray, setClientSortArray] = useState(() => {
    if (initialSessionView?.clientSortArray !== undefined) {
      return initialSessionView.clientSortArray;
    }
    const raw = component.columnMapping?.sortArray;
    return Array.isArray(raw) ? raw : [];
  });
  const [dateCalendarType, setDateCalendarType] = useState<DashboardDateCalendarType>(() =>
    initialSessionView?.dateCalendarType ??
    readDateAxisFromCategoryMapping(
      component.columnMapping as DashboardColumnMapping | undefined,
      dashboardDefaultCalendar
    ).calendarType
  );
  const [dateHierarchyId, setDateHierarchyId] = useState(() =>
    initialSessionView?.dateHierarchyId ??
    readDateAxisFromCategoryMapping(
      component.columnMapping as DashboardColumnMapping | undefined,
      dashboardDefaultCalendar
    ).dateHierarchy
  );
  const [nullDateStrategyLocal, setNullDateStrategyLocal] = useState<NullDateStrategy | null>(() =>
    initialSessionView?.nullDateStrategyLocal !== undefined
      ? initialSessionView.nullDateStrategyLocal
      : parseNullDateStrategy(component.config?.nullDateStrategy) ?? null
  );
  const [showTodayLineLocal, setShowTodayLineLocal] = useState(
    () =>
      initialSessionView?.showTodayLineLocal ??
      (component.config as Record<string, unknown> | undefined)?.showTodayLine === true
  );
  const [showGrowthLocal, setShowGrowthLocal] = useState(
    () =>
      initialSessionView?.showGrowthLocal ??
      (component.config as Record<string, unknown> | undefined)?.showGrowth === true
  );
  const [growthModeEnabled, setGrowthModeEnabled] = useState(false);
  const [trendCardMiniChartMode, setTrendCardMiniChartMode] = useState<TrendCardChartMode>('line');

  const realtimeBlockSignature = useMemo(() => {
    const b = parseDashboardRealtimeBlock(component.config as Record<string, unknown>);
    return `${b.mergeStrategy ?? ''}|${String(b.maxPoints ?? '')}|${b.streamDemo === true ? '1' : ''}`;
  }, [component.config]);

  const [realtimeLastNPoints, setRealtimeLastNPoints] = useState(() =>
    resolveRealtimeMaxPoints(component.config as Record<string, unknown>)
  );

  useEffect(() => {
    const n = resolveRealtimeMaxPoints(component.config as Record<string, unknown>);
    setRealtimeLastNPoints(n);
    onRegisterRealtimeMaxPoints?.(chartKey, n);
  }, [component.id, chartKey, realtimeBlockSignature, onRegisterRealtimeMaxPoints]);

  const handleRealtimeLastNPointsChange = useCallback(
    (n: number) => {
      setRealtimeLastNPoints(n);
      onRegisterRealtimeMaxPoints?.(chartKey, n);
    },
    [chartKey, onRegisterRealtimeMaxPoints]
  );

  const enrichedConfig = useMemo(() => {
    const base = mergeSemanticLabelsIntoComponentConfig(component, semanticModel, lang, fallbackLang);
    const columnMapping = mergeSchemaAndDatasetColumnMapping(base.columnMapping, dataset);
    if (columnMapping === base.columnMapping) return base;
    return { ...base, columnMapping };
  }, [component, semanticModel, lang, fallbackLang, dataset]);
  const tileFilterColumns = useMemo(() => {
    if (!semanticModel || !tileFilterHasConditions(component.filter)) return undefined;
    const cols = resolveTileFilterColumns({
      semanticModel,
      columnMapping: enrichedConfig.columnMapping,
      chartKey: component.chartKey ?? component.id,
      mode: 'chart',
      language: lang,
      defaultLang: fallbackLang,
    });
    return cols.length > 0 ? cols : undefined;
  }, [
    semanticModel,
    component.filter,
    component.chartKey,
    component.id,
    enrichedConfig.columnMapping,
    lang,
    fallbackLang,
  ]);
  const barRaceYearCount = useMemo(
    () => getBarRaceSortedSeriesValues(dataset, enrichedConfig).length,
    [dataset, enrichedConfig]
  );
  const barRaceCompareCategoryItems = useMemo(
    () => collectChartCompareItems(viewChartType, dataset, enrichedConfig),
    [viewChartType, dataset, enrichedConfig]
  );
  const axisColumnMapping = isAxisColumnMapping(enrichedConfig.columnMapping)
    ? enrichedConfig.columnMapping
    : undefined;
  /** Saved schema category only — client `mergeDateAxisIntoColumnMapping` must not trigger date-state sync. */
  const schemaCategoryDrillSignature = useMemo(
    () => buildCategoryDrillSignature(axisColumnMapping?.category),
    [axisColumnMapping]
  );
  const treeCategoryLevelCount = useMemo(
    () => (viewChartType === 'tree' && dataset !== undefined ? getTreeHierarchyLevelCount(dataset) : 0),
    [viewChartType, dataset]
  );
  const [treeDrillDepth, setTreeDrillDepth] = useState(() => initialSessionView?.treeDrillDepth ?? 1);
  useEffect(() => {
    if (viewChartType !== 'tree') return;
    const md = Math.max(0, treeCategoryLevelCount - 1);
    setTreeDrillDepth((prev) => {
      if (md <= 0) return 0;
      return Math.min(Math.max(0, prev), md);
    });
  }, [viewChartType, treeCategoryLevelCount, component.id, chartKey]);
  const semanticLabels = useMemo(() => {
    const raw =
      (enrichedConfig.config?.semanticColumnLabels as Record<string, unknown> | undefined) ?? {};
    const out: Record<string, string> = {};
    for (const [key, val] of Object.entries(raw)) {
      if (Array.isArray(val)) {
        out[key] = getLocalized(val as LocalizedLabel, lang, fallbackLang) || key;
      } else if (typeof val === 'string') {
        out[key] = val;
      }
    }
    return out;
  }, [enrichedConfig.config?.semanticColumnLabels, lang, fallbackLang]);
  const semanticDataTypeById = useMemo(() => {
    const out = new Map<string, SemanticColumnDataType>();
    for (const ds of semanticModel?.dataSources ?? []) {
      for (const col of ds.columns ?? []) {
        const id = col.id?.trim();
        if (!id || out.has(id)) continue;
        out.set(id, col.dataType);
      }
    }
    return out;
  }, [semanticModel]);
  const columnDataTypesById = useMemo(
    () => buildColumnDataTypesByIdForChartKey(semanticModel, chartKey),
    [semanticModel, chartKey]
  );
  const categoryColumnsForMenu = (axisColumnMapping?.category ?? []).map((entry) => {
    const id = typeof entry === 'string' ? entry.trim() : entry.columnId?.trim() ?? '';
    const dataType = columnDataTypesById?.[id] ?? semanticDataTypeById.get(id);
    return { id, label: semanticLabels[id] ?? id, dataType };
  });
  const effectiveCategoryDataType = useMemo(() => {
    if (selectedCategoryColumnIndex !== undefined && categoryColumnsForMenu[selectedCategoryColumnIndex]) {
      return categoryColumnsForMenu[selectedCategoryColumnIndex].dataType;
    }
    return categoryColumnsForMenu[0]?.dataType;
  }, [categoryColumnsForMenu, selectedCategoryColumnIndex]);
  const hasDateLikeCategoryByData = useMemo(() => {
    // Explicit non-date semantic types must stay categorical (e.g. DetailAccountTitle).
    if (
      effectiveCategoryDataType === 'string' ||
      effectiveCategoryDataType === 'number' ||
      effectiveCategoryDataType === 'boolean'
    ) {
      return false;
    }
    if (!axisColumnMapping) return false;
    const categoryEntry =
      selectedCategoryColumnIndex !== undefined
        ? axisColumnMapping.category?.[selectedCategoryColumnIndex]
        : axisColumnMapping.category?.[0];
    const categoryId = typeof categoryEntry === 'string' ? categoryEntry.trim() : categoryEntry?.columnId?.trim() ?? '';
    if (!categoryId) return false;
    const idLower = categoryId.toLowerCase();
    if (idLower.includes('timestamp') || idLower.includes('datetime')) return true;
    if (effectiveCategoryDataType === 'date' || effectiveCategoryDataType === 'datetime') return true;
    const rows = toDashboardChartRows(dataset) as Array<Record<string, unknown>>;
    return categoryValuesMostlyDateLike(rows, categoryId);
  }, [axisColumnMapping, selectedCategoryColumnIndex, dataset, effectiveCategoryDataType]);
  const showDateAxisSettingsMenu =
    Boolean(axisColumnMapping) &&
    (effectiveCategoryDataType === 'date' || effectiveCategoryDataType === 'datetime' || hasDateLikeCategoryByData);
  const showNullDateStrategyInDateMenu =
    showDateAxisSettingsMenu &&
    (viewChartType === 'line' ||
      viewChartType === 'bar' ||
      viewChartType === 'horizontalBar' ||
      viewChartType === 'area' ||
      viewChartType === 'candlestick');
  const dateAxisSchemaSignature = useMemo(() => {
    const m = isAxisColumnMapping(component.columnMapping) ? component.columnMapping : undefined;
    const r = readDateAxisFromCategoryMapping(m, dashboardDefaultCalendar);
    return `${r.calendarType}|${r.dateHierarchy}`;
  }, [component.columnMapping, dashboardDefaultCalendar]);
  const sortColumnsForMenu = useMemo(() => {
    const mapping = enrichedConfig.columnMapping;
    if (!mapping || typeof mapping !== 'object') return [] as Array<{ id: string; label: string }>;
    const ids: string[] = [];
    const addEntry = (entry: unknown) => {
      if (typeof entry === 'string') {
        const id = entry.trim();
        if (id) ids.push(id);
        return;
      }
      if (entry && typeof entry === 'object') {
        const id = (entry as { columnId?: string }).columnId?.trim() ?? '';
        if (id) ids.push(id);
      }
    };
    for (const val of Object.values(mapping as Record<string, unknown>)) {
      if (!Array.isArray(val)) continue;
      val.forEach(addEntry);
    }
    const unique = Array.from(new Set(ids));
    return unique.map((id) => ({ id, label: semanticLabels[id] ?? id }));
  }, [enrichedConfig.columnMapping, semanticLabels]);
  const columnMappingForRender = useMemo(() => {
    const m: DashboardColumnMapping = {
      ...(enrichedConfig.columnMapping ?? {}),
      sortArray: clientSortArray,
    };
    if (!showDateAxisSettingsMenu) return m;
    return mergeDateAxisIntoColumnMapping(m, {
      calendarType: dateCalendarType,
      dateHierarchy: dateHierarchyId,
    }) ?? m;
  }, [
    enrichedConfig.columnMapping,
    clientSortArray,
    showDateAxisSettingsMenu,
    dateCalendarType,
    dateHierarchyId,
  ]);

  /** Client date hierarchy/calendar (Chart Setting) is merged here — must drive drill toolbar, not schema-only mapping. */
  const axisColumnMappingForDrill = useMemo(
    () => (isAxisColumnMapping(columnMappingForRender) ? columnMappingForRender : undefined),
    [columnMappingForRender]
  );
  const effectiveCategoryLevelCount = getEffectiveCategoryLevelCount(axisColumnMappingForDrill?.category);
  const effectiveTimelineRowLevelCount = getEffectiveCategoryLevelCount(axisColumnMappingForDrill?.series);
  const isCalendarTimelineView = viewChartType === 'calendar' && calendarViewModeLocal === 'timeline';
  const effectiveDrillLevelCount = isCalendarTimelineView
    ? effectiveTimelineRowLevelCount
    : effectiveCategoryLevelCount;
  const shouldShowCategoryDrillControls = effectiveDrillLevelCount > 1;
  const drillColumnsForMenu = useMemo(() => {
    const entries = isCalendarTimelineView
      ? (axisColumnMappingForDrill?.series ?? [])
      : (axisColumnMappingForDrill?.category ?? []);
    return entries.map((entry) => {
      const id = typeof entry === 'string' ? entry.trim() : entry.columnId?.trim() ?? '';
      const dataType = columnDataTypesById?.[id] ?? semanticDataTypeById.get(id);
      return { id, label: semanticLabels[id] ?? id, dataType };
    });
  }, [
    isCalendarTimelineView,
    axisColumnMappingForDrill,
    columnDataTypesById,
    semanticDataTypeById,
    semanticLabels,
  ]);
  const handleCalendarViewModeChange = useCallback((next: ReturnType<typeof parseCalendarViewMode>) => {
    setCalendarViewModeLocal(next);
    setCategoryDrillPath([]);
    setCategoryDrillDepth(0);
  }, []);
  const timelineConfigForNestedRows = useMemo(
    () => ({
      ...component,
      columnMapping: columnMappingForRender ?? component.columnMapping,
    }),
    [component, columnMappingForRender],
  );
  const handleDrillDepthChange = useCallback((next: number) => {
    if (isCalendarTimelineView) {
      if (next <= 0) {
        setCategoryDrillPath([]);
        setCategoryDrillDepth(0);
        return;
      }
      const keys = collectCalendarTimelineExpandableRowKeys(dataset, timelineConfigForNestedRows);
      setCategoryDrillPath(keys);
      setCategoryDrillDepth(Math.max(0, effectiveDrillLevelCount - 1));
      return;
    }
    setCategoryDrillDepth(next);
    setCategoryDrillPath((path) => applyToolbarDrillDepthChange(next, path));
  }, [
    dataset,
    effectiveDrillLevelCount,
    isCalendarTimelineView,
    timelineConfigForNestedRows,
  ]);
  const handleToggleNestedRowExpand = useCallback(
    (rowKey: string) => {
      const key = rowKey.trim();
      if (!key) return;
      const parentKey = parentCategoryKeyFromDrillKey(key) ?? key;
      setCategoryDrillPath((path) => {
        const has = path.includes(parentKey);
        const next = has ? path.filter((k) => k !== parentKey) : [...path, parentKey];
        setCategoryDrillDepth(next.length === 0 ? 0 : Math.max(1, Math.min(effectiveDrillLevelCount - 1, 1)));
        return next;
      });
    },
    [effectiveDrillLevelCount],
  );
  const handleFocusedCategoryDrillDown = useCallback(
    (categoryKey: string) => {
      setSelectedCategoryColumnIndex(undefined);
      if (isCalendarTimelineView) {
        handleToggleNestedRowExpand(categoryKey);
        return;
      }
      const next = applyFocusedCategoryDrillDown(categoryKey, Math.max(0, effectiveDrillLevelCount - 1));
      setCategoryDrillPath(next.path);
      setCategoryDrillDepth(next.depth);
    },
    [effectiveDrillLevelCount, handleToggleNestedRowExpand, isCalendarTimelineView]
  );
  const handleFocusedCategoryDrillUp = useCallback(() => {
    if (isCalendarTimelineView) {
      setCategoryDrillPath([]);
      setCategoryDrillDepth(0);
      return;
    }
    setCategoryDrillPath((path) => {
      if (path.length > 0) {
        const nextPath = path.slice(0, -1);
        setCategoryDrillDepth(nextPath.length);
        return nextPath;
      }
      setCategoryDrillDepth((d) => Math.max(0, d - 1));
      return path;
    });
  }, [isCalendarTimelineView]);
  const handleCategoryColumnIndexChange = useCallback((index: number | undefined) => {
    setSelectedCategoryColumnIndex(index);
    if (index !== undefined) setCategoryDrillPath([]);
  }, []);
  const aiContextQuery = useMemo(() => {
    const withDrill = mergeCategoryDrillIntoAiContextQuery(contextQuery, {
      enabled: shouldShowCategoryDrillControls && viewChartType === 'boxPlot',
      drillDepthIndex: categoryDrillDepth,
      categoryColumnIndex: selectedCategoryColumnIndex,
    });
    const withCompare = mergeCompareIntoAiContextQuery(withDrill, {
      enabled:
        chartTypeSupportsCompareMode(viewChartType) && barRaceCompareSelectedIds.length > 0,
      selectedIds: barRaceCompareSelectedIds,
    });
    return {
      ...(withCompare ?? {}),
      lang,
      calendar: dateCalendarType,
    };
  }, [
    contextQuery,
    lang,
    dateCalendarType,
    shouldShowCategoryDrillControls,
    categoryDrillDepth,
    selectedCategoryColumnIndex,
    viewChartType,
    barRaceCompareSelectedIds,
  ]);

  const embedTrendCardDrillControls = viewChartType === 'trendCard';
  const embedHorizontalTimelineDrillControls = viewChartType === 'horizontalTimeline';
  const suppressEmbeddedDrillControls =
    embedTrendCardDrillControls || embedHorizontalTimelineDrillControls;
  const hasChartControlPanel =
    (shouldShowCategoryDrillControls && !embedTrendCardDrillControls) ||
    showDateAxisSettingsMenu ||
    viewChartType === 'bar' ||
    viewChartType === 'horizontalBar' ||
    viewChartType === 'area' ||
    viewChartType === 'pareto' ||
    viewChartType === 'scatter' ||
    viewChartType === 'quadrant' ||
    viewChartType === 'boxPlot' ||
    viewChartType === 'controlChart' ||
    viewChartType === 'distributionChart' ||
    viewChartType === 'parallel' ||
    viewChartType === 'barRace' ||
    viewChartType === 'heatmap' ||
    viewChartType === '3dHeatmap' ||
    viewChartType === 'calendar' ||
    viewChartType === 'covarianceMatrix' ||
    viewChartType === 'globeMap' ||
    (viewChartType === 'tree' && treeCategoryLevelCount > 1) ||
    tileFilterHasConditions(component.filter);
  const controlChartExtraSectionHeightPx =
    viewChartType === 'controlChart' && !tableView
      ? controlChartShowInsights
        ? 260
        : 40
      : 0;
  const heightPx = baseHeightPx + (hasChartControlPanel ? 56 : 0) + controlChartExtraSectionHeightPx;
  const controlPanelHeightPx = hasChartControlPanel ? 56 : 0;
  const chartPlotMinHeightPx = getChartPlotMinHeightPx(viewChartType);
  const chartPlotHeightPx = Math.max(
    chartPlotMinHeightPx,
    heightPx - controlPanelHeightPx - controlChartExtraSectionHeightPx
  );
  const isContentSizedChart =
    !fillHeight && !stretchInGrid && !isEmbedLayout && isContentSizedDashboardChart(viewChartType);
  const isAutoHeightPlot =
    (isEmbedLayout && isAutoHeightEmbedChart(viewChartType)) || isContentSizedChart;
  const plotSectionStyle = fillHeight || stretchInGrid
    ? ({ height: '100%', minHeight: 0 } as const)
    : isAutoHeightPlot
      ? ({ minHeight: 0, height: 'auto' } as const)
      : isEmbedLayout
        ? ({ height: heightPx, minHeight: heightPx } as const)
        : ({ minHeight: heightPx, height: '100%' } as const);
  const chartPlotStyle = fillHeight || stretchInGrid
    ? ({ height: '100%', minHeight: 0 } as const)
    : isAutoHeightPlot
      ? ({ minHeight: 0, height: 'auto' } as const)
      : isEmbedLayout
        ? ({ height: chartPlotHeightPx, minHeight: chartPlotHeightPx } as const)
        : ({ minHeight: chartPlotHeightPx, height: '100%' } as const);

  const mergedConfigForRender = useMemo(() => {
    const base = enrichedConfig.config as Record<string, unknown> | undefined;
    const o = { ...(base ?? {}) };
    // Keep config-overlay chart options aligned with live toolbar state so
    // stale persisted config values cannot override the current view.
    o.isStacked = isStacked;
    o.isHundredPercent = isHundredPercent;
    o.showDataLabels = showDataLabels;
    o.scaleFromZero = scaleFromZero;
    o.enableAxisZoom = enableAxisZoom;
    o.heatmapColorScale = heatmapColorScaleLocal;
    o.heatmapViewMode = heatmapViewModeLocal;
    o.calendarHighlightSelect = calendarHighlightSelectLocal;
    o.calendarViewMode = calendarViewModeLocal;
    o.mapType = mapTypeLocal;
    o.mapValueMode = mapValueModeLocal;
    o.boxPlotShowDataPoints = boxPlotShowDataPoints;
    o.boxPlotShowBoxes = boxPlotShowBoxes;
    o.boxPlotExcludeOutliers = boxPlotExcludeOutliers;
    o.controlChartShowUclLclMean = controlChartShowUclLclMean;
    o.controlChartShowUslLsl = controlChartShowUslLsl;
    o.controlChartShowMinMax = controlChartShowMinMax;
    o.controlChartShowCpCpk = controlChartShowCpCpk;
    o.controlChartShowNelsonRules = controlChartShowNelsonRules;
    o.controlChartShowInsights = controlChartShowInsights;
    o.controlChartType = controlChartType;
    o.controlChartSubgroupSize = controlChartSubgroupSize;
    o.distributionChartShowHistogram = distributionChartShowHistogram;
    o.distributionChartShowUclLclMean = distributionChartShowUclLclMean;
    o.distributionChartShowUslLsl = distributionChartShowUslLsl;
    o.distributionChartBins = distributionChartBins;
    o.distributionChartType = distributionChartType;
    o.distributionChartOrientation = distributionChartOrientation;
    if (showNullDateStrategyInDateMenu) {
      if (nullDateStrategyLocal) o.nullDateStrategy = nullDateStrategyLocal;
      else delete o.nullDateStrategy;
    }
    if (showDateAxisSettingsMenu && chartTypeSupportsShowTodayLine(viewChartType)) {
      if (showTodayLineLocal) o.showTodayLine = true;
      else delete o.showTodayLine;
    }
    if (
      chartTypeSupportsShowGrowth(viewChartType) &&
      !(viewChartType === 'area' && isHundredPercent)
    ) {
      if (showGrowthLocal) o.showGrowth = true;
      else delete o.showGrowth;
    }
    return o;
  }, [
    enrichedConfig.config,
    isStacked,
    isHundredPercent,
    showDataLabels,
    scaleFromZero,
    enableAxisZoom,
    heatmapColorScaleLocal,
    heatmapViewModeLocal,
    calendarHighlightSelectLocal,
    calendarViewModeLocal,
    mapTypeLocal,
    mapValueModeLocal,
    boxPlotShowDataPoints,
    boxPlotShowBoxes,
    boxPlotExcludeOutliers,
    controlChartShowUclLclMean,
    controlChartShowUslLsl,
    controlChartShowMinMax,
    controlChartShowCpCpk,
    controlChartShowNelsonRules,
    controlChartShowInsights,
    controlChartType,
    controlChartSubgroupSize,
    distributionChartShowHistogram,
    distributionChartShowUclLclMean,
    distributionChartShowUslLsl,
    distributionChartBins,
    distributionChartType,
    distributionChartOrientation,
    showNullDateStrategyInDateMenu,
    nullDateStrategyLocal,
    showDateAxisSettingsMenu,
    viewChartType,
    showTodayLineLocal,
    showGrowthLocal,
  ]);

  const renderComponentConfigBase = useMemo(() => {
    const base = enrichedConfig;
    return {
      ...base,
      isStacked,
      isHundredPercent,
      showDataLabels,
      scaleFromZero,
      enableAxisZoom,
      boxPlotShowDataPoints,
      boxPlotShowBoxes,
      boxPlotExcludeOutliers,
      controlChartShowUclLclMean,
      controlChartShowUslLsl,
      controlChartShowMinMax,
      controlChartShowCpCpk,
      controlChartShowNelsonRules,
      controlChartShowInsights,
      controlChartType,
      controlChartSubgroupSize,
      distributionChartShowHistogram,
      distributionChartShowUclLclMean,
      distributionChartShowUslLsl,
      distributionChartBins,
      distributionChartType,
      distributionChartOrientation,
      heatmapColorScale: heatmapColorScaleLocal,
      heatmapViewMode: heatmapViewModeLocal,
      calendarHighlightSelect: calendarHighlightSelectLocal,
      calendarViewMode: calendarViewModeLocal,
      mapType: mapTypeLocal,
      mapValueMode: mapValueModeLocal,
      columnMapping: columnMappingForRender,
      config: mergedConfigForRender,
    };
  }, [
    enrichedConfig,
    columnMappingForRender,
    mergedConfigForRender,
    heatmapColorScaleLocal,
    heatmapViewModeLocal,
    calendarHighlightSelectLocal,
    calendarViewModeLocal,
    mapTypeLocal,
    mapValueModeLocal,
    isHundredPercent,
    isStacked,
    showDataLabels,
    scaleFromZero,
    enableAxisZoom,
    boxPlotShowDataPoints,
    boxPlotShowBoxes,
    boxPlotExcludeOutliers,
    controlChartShowUclLclMean,
    controlChartShowUslLsl,
    controlChartShowMinMax,
    controlChartShowCpCpk,
    controlChartShowNelsonRules,
    controlChartShowInsights,
    controlChartType,
    controlChartSubgroupSize,
    distributionChartShowHistogram,
    distributionChartShowUclLclMean,
    distributionChartShowUslLsl,
    distributionChartBins,
    distributionChartType,
    distributionChartOrientation,
  ]);

  const autoShowLegendBaseline = useMemo(
    () =>
      chartTypeHidesHeatmapLegend(viewChartType)
        ? false
        : deriveDefaultShowLegendForDashboardChart({
            componentType: viewChartType,
            dataset,
            resolvedTheme: resolvedTheme ?? 'light',
            componentConfig: renderComponentConfigBase,
            scatterRegression: viewChartType === 'scatter' || viewChartType === 'quadrant' ? scatterRegression : undefined,
            scatterClusterCount:
              viewChartType === 'scatter' ||
              viewChartType === 'quadrant' ||
              viewChartType === '3dScatter'
                ? scatterClusterCount
                : undefined,
            paretoCutoffPercent: viewChartType === 'pareto' ? paretoCutoff : undefined,
            paretoFilterOutAfterCutoff: viewChartType === 'pareto' ? paretoFilterOutAfterCutoff : undefined,
            categoryDrillDepthIndex: shouldShowCategoryDrillControls ? categoryDrillDepth : undefined,
            categoryAxisColumnIndex: shouldShowCategoryDrillControls ? selectedCategoryColumnIndex : undefined,
          }),
    [
      viewChartType,
      dataset,
      resolvedTheme,
      renderComponentConfigBase,
      scatterRegression,
      scatterClusterCount,
      paretoCutoff,
      paretoFilterOutAfterCutoff,
      shouldShowCategoryDrillControls,
      categoryDrillDepth,
      selectedCategoryColumnIndex,
    ]
  );

  const [showLegend, setShowLegend] = useState<boolean>(() => {
    if (initialSessionView?.showLegend !== undefined) return initialSessionView.showLegend;
    if (chartTypeHidesHeatmapLegend(component.componentType)) return false;
    if (typeof mergedChartSchema.showLegend === 'boolean') return mergedChartSchema.showLegend;
    return true;
  });

  const renderComponentConfig = useMemo(
    () => ({
      ...renderComponentConfigBase,
      showLegend,
    }),
    [renderComponentConfigBase, showLegend]
  );

  useEffect(() => {
    if (skipSchemaViewSyncOnceRef.current) return;
    if (chartTypeHidesHeatmapLegend(viewChartType)) {
      setShowLegend(false);
      return;
    }
    if (typeof mergedChartSchema.showLegend === 'boolean') {
      setShowLegend(mergedChartSchema.showLegend);
      return;
    }
    setShowLegend(autoShowLegendBaseline);
  }, [component.id, mergedChartSchema.showLegend, viewChartType, autoShowLegendBaseline]);

  useEffect(() => {
    if (skipSchemaViewSyncOnceRef.current) return;
    setCategoryDrillDepth(
      getCategoryDrillDepthFromConfig(component.config as Record<string, unknown> | undefined)
    );
    setCategoryDrillPath([]);
    setSelectedCategoryColumnIndex(undefined);
    // Use schema signature only — client merge of calendarType into columnMappingForRender
    // must not reset drill (presentation remounts often see calendar merge after data load).
  }, [component.id, schemaCategoryDrillSignature, component.config]);
  useEffect(() => {
    if (skipSchemaViewSyncOnceRef.current) return;
    const m = isAxisColumnMapping(component.columnMapping) ? component.columnMapping : undefined;
    const r = readDateAxisFromCategoryMapping(m, dashboardDefaultCalendar);
    setDateCalendarType(r.calendarType);
    setDateHierarchyId(r.dateHierarchy);
  }, [component.id, schemaCategoryDrillSignature, dateAxisSchemaSignature, dashboardDefaultCalendar]);
  useEffect(() => {
    if (skipSchemaViewSyncOnceRef.current) return;
    setNullDateStrategyLocal(parseNullDateStrategy(component.config?.nullDateStrategy) ?? null);
    setShowTodayLineLocal((component.config as Record<string, unknown> | undefined)?.showTodayLine === true);
    setShowGrowthLocal((component.config as Record<string, unknown> | undefined)?.showGrowth === true);
  }, [component.id, component.config]);
  useEffect(() => {
    if (skipSchemaViewSyncOnceRef.current) return;
    setScatterRegression(
      parseScatterRegressionFromConfig(component.config as Record<string, unknown> | undefined) ?? 'none'
    );
    setScatterClusterCount(
      parseScatterClusterCountFromConfig(component.config as Record<string, unknown> | undefined)
    );
    setParetoCutoff(80);
    setParetoFilterOutAfterCutoff(true);
    setBarRacePlaying(false);
    setBarRaceIntervalMs(parseBarRaceIntervalFromConfig(component.config as Record<string, unknown> | undefined));
    setBarRaceYearIndex(BAR_RACE_INITIAL_STEP_INDEX);
    setBarRaceTopN(parseBarRaceTopNFromConfig(component.config as Record<string, unknown> | undefined));
    const m = mergedChartSchema;
    setIsStacked(m.isStacked === true);
    setIsHundredPercent(m.isHundredPercent === true);
    setShowDataLabels(
      resolveShowDataLabelsBaseline(component.componentType, m.showDataLabels, {
        isMobile: readIsChartMobileViewport(),
      })
    );
    setScaleFromZero(resolveScaleFromZeroBaseline(component));
    setEnableAxisZoom(resolveEnableAxisZoomBaseline(component));
    setBoxPlotShowDataPoints(m.boxPlotShowDataPoints === true);
    setBoxPlotShowBoxes(m.boxPlotShowBoxes !== false);
    setBoxPlotExcludeOutliers(m.boxPlotExcludeOutliers !== false);
    setControlChartShowUclLclMean(m.controlChartShowUclLclMean !== false);
    setControlChartShowUslLsl(m.controlChartShowUslLsl !== false);
    setControlChartShowMinMax(m.controlChartShowMinMax !== false);
    setControlChartShowCpCpk(m.controlChartShowCpCpk !== false);
    setControlChartShowNelsonRules(m.controlChartShowNelsonRules !== false);
    setControlChartShowInsights(m.controlChartShowInsights !== false);
    setControlChartType(resolveControlChartTypeForUi(m.controlChartType));
    setControlChartSubgroupSize(
      parseControlChartSubgroupSize(m.controlChartSubgroupSize ?? DEFAULT_CONTROL_CHART_SUBGROUP_SIZE)
    );
    setDistributionChartShowHistogram(m.distributionChartShowHistogram !== false);
    setDistributionChartShowUclLclMean(m.distributionChartShowUclLclMean !== false);
    setDistributionChartShowUslLsl(m.distributionChartShowUslLsl !== false);
    setDistributionChartBins(Math.max(4, Math.min(60, Number(m.distributionChartBins ?? DEFAULT_DISTRIBUTION_CHART_BINS))));
    setDistributionChartType(m.distributionChartType ?? 'normal');
    setDistributionChartOrientation(m.distributionChartOrientation ?? 'vertical');
    setTreeDrillDepth(1);
    setHeatmapColorScaleLocal(parseHeatmapColorScale(m.heatmapColorScale));
    setHeatmapViewModeLocal(parseHeatmapViewMode(m.heatmapViewMode));
    setCalendarHighlightSelectLocal(parseCalendarHighlightSelect(m.calendarHighlightSelect));
    setCalendarViewModeLocal(parseCalendarViewMode(m.calendarViewMode));
    setMapTypeLocal(parseMapType(m.mapType));
    setMapValueModeLocal(parseMapValueMode(m.mapValueMode));
    setBarRaceCompareSelectedIds([]);
  }, [mergedChartSchema, component.id, component.componentType, component.config]);

  // Mobile defaults labels off; desktop keeps prior baseline. Preserve an explicit user toggle
  // (or restored session value) when the viewport crosses the breakpoint.
  useEffect(() => {
    const schemaValue = mergedChartSchema.showDataLabels;
    const prevIsMobile = prevIsMobileViewportRef.current;
    prevIsMobileViewportRef.current = isMobileViewport;

    if (prevIsMobile === null) {
      // First client paint: SSR often assumed desktop (labels on). Adopt mobile baseline once.
      if (!isMobileViewport || initialSessionView?.showDataLabels !== undefined) return;
      const desktopBaseline = resolveShowDataLabelsBaseline(component.componentType, schemaValue, {
        isMobile: false,
      });
      const mobileBaseline = resolveShowDataLabelsBaseline(component.componentType, schemaValue, {
        isMobile: true,
      });
      setShowDataLabels((current) => (current === desktopBaseline ? mobileBaseline : current));
      return;
    }

    if (prevIsMobile === isMobileViewport) return;

    const prevBaseline = resolveShowDataLabelsBaseline(component.componentType, schemaValue, {
      isMobile: prevIsMobile,
    });
    const nextBaseline = resolveShowDataLabelsBaseline(component.componentType, schemaValue, {
      isMobile: isMobileViewport,
    });
    setShowDataLabels((current) => (current === prevBaseline ? nextBaseline : current));
  }, [
    isMobileViewport,
    component.componentType,
    mergedChartSchema.showDataLabels,
    initialSessionView?.showDataLabels,
  ]);

  useEffect(() => {
    if (skipSchemaViewSyncOnceRef.current) return;
    setViewChartType(component.componentType);
  }, [component.id, component.componentType]);
  useEffect(() => {
    if (skipSchemaViewSyncOnceRef.current) return;
    setClientSortArray(schemaSortArray);
  }, [component.id, schemaSortArray]);

  useEffect(() => {
    if (skipBarRaceDatasetResetOnceRef.current) {
      if (dataset !== undefined) skipBarRaceDatasetResetOnceRef.current = false;
      return;
    }
    setBarRaceYearIndex(BAR_RACE_INITIAL_STEP_INDEX);
  }, [dataset, component.id, chartKey]);

  useEffect(() => {
    if (skipBarRaceCompareResetOnceRef.current) {
      if (dataset !== undefined) skipBarRaceCompareResetOnceRef.current = false;
      return;
    }
    setBarRaceCompareSelectedIds([]);
  }, [dataset, component.id, chartKey]);

  useEffect(() => {
    const allowed = new Set(barRaceCompareCategoryItems?.map((x) => x.id) ?? []);
    if (allowed.size === 0) return;
    setBarRaceCompareSelectedIds((prev) => {
      const next = prev.filter((id) => allowed.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [barRaceCompareCategoryItems]);

  useEffect(() => {
    setBarRaceYearIndex((i) => Math.min(i, Math.max(0, barRaceYearCount - 1)));
  }, [barRaceYearCount]);

  /** Allow schema→view syncs after the initial session hydrate pass. */
  useEffect(() => {
    skipSchemaViewSyncOnceRef.current = false;
  }, []);

  /** Switching chart kind applies that type's zoom default (scatter/quadrant → on). */
  const handleChartTypeChange = React.useCallback((next: DashboardChartComponentType) => {
    setViewChartType(next);
    if (!chartTypeSupportsGrowthMode(next)) {
      setGrowthModeEnabled(false);
    }
    if (!chartTypeSupportsCompareMode(next)) {
      setBarRaceCompareSelectedIds([]);
    }
    setEnableAxisZoom(
      resolveEnableAxisZoomBaseline({
        id: component.id,
        label: component.label,
        componentType: next,
      })
    );
  }, [component.id, component.label, setEnableAxisZoom, setGrowthModeEnabled, setBarRaceCompareSelectedIds]);

  const resetChartView = React.useCallback(() => {
    setViewChartType(component.componentType);
    setCategoryDrillDepth(
      getCategoryDrillDepthFromConfig(component.config as Record<string, unknown> | undefined)
    );
    setCategoryDrillPath([]);
    setSelectedCategoryColumnIndex(undefined);
    setClientSortArray(schemaSortArray);
    setScatterRegression(
      parseScatterRegressionFromConfig(component.config as Record<string, unknown> | undefined) ?? 'none'
    );
    setScatterClusterCount(
      parseScatterClusterCountFromConfig(component.config as Record<string, unknown> | undefined)
    );
    setParetoCutoff(80);
    setParetoFilterOutAfterCutoff(true);
    setBarRacePlaying(false);
    setBarRaceIntervalMs(parseBarRaceIntervalFromConfig(component.config as Record<string, unknown> | undefined));
    setBarRaceYearIndex(BAR_RACE_INITIAL_STEP_INDEX);
    setBarRaceCompareSelectedIds([]);
    setBarRaceTopN(parseBarRaceTopNFromConfig(component.config as Record<string, unknown> | undefined));
    const m = mergedChartSchema;
    setIsStacked(m.isStacked === true);
    setIsHundredPercent(m.isHundredPercent === true);
    setShowDataLabels(
      resolveShowDataLabelsBaseline(component.componentType, m.showDataLabels, {
        isMobile: readIsChartMobileViewport(),
      })
    );
    setScaleFromZero(resolveScaleFromZeroBaseline(component));
    setEnableAxisZoom(resolveEnableAxisZoomBaseline(component));
    setBoxPlotShowDataPoints(m.boxPlotShowDataPoints === true);
    setBoxPlotShowBoxes(m.boxPlotShowBoxes !== false);
    setBoxPlotExcludeOutliers(m.boxPlotExcludeOutliers !== false);
    setControlChartShowUclLclMean(m.controlChartShowUclLclMean !== false);
    setControlChartShowUslLsl(m.controlChartShowUslLsl !== false);
    setControlChartShowMinMax(m.controlChartShowMinMax !== false);
    setControlChartShowCpCpk(m.controlChartShowCpCpk !== false);
    setControlChartShowNelsonRules(m.controlChartShowNelsonRules !== false);
    setControlChartShowInsights(m.controlChartShowInsights !== false);
    setControlChartType(resolveControlChartTypeForUi(m.controlChartType));
    setControlChartSubgroupSize(
      parseControlChartSubgroupSize(m.controlChartSubgroupSize ?? DEFAULT_CONTROL_CHART_SUBGROUP_SIZE)
    );
    setDistributionChartShowHistogram(m.distributionChartShowHistogram !== false);
    setDistributionChartShowUclLclMean(m.distributionChartShowUclLclMean !== false);
    setDistributionChartShowUslLsl(m.distributionChartShowUslLsl !== false);
    setDistributionChartBins(Math.max(4, Math.min(60, Number(m.distributionChartBins ?? DEFAULT_DISTRIBUTION_CHART_BINS))));
    setDistributionChartType(m.distributionChartType ?? 'normal');
    setDistributionChartOrientation(m.distributionChartOrientation ?? 'vertical');
    if (chartTypeHidesHeatmapLegend(component.componentType)) setShowLegend(false);
    else if (typeof m.showLegend === 'boolean') setShowLegend(m.showLegend);
    else setShowLegend(autoShowLegendBaseline);
    setTreeDrillDepth(1);
    const dm = isAxisColumnMapping(component.columnMapping) ? component.columnMapping : undefined;
    const dr = readDateAxisFromCategoryMapping(dm, dashboardDefaultCalendar);
    setDateCalendarType(dr.calendarType);
    setDateHierarchyId(dr.dateHierarchy);
    setNullDateStrategyLocal(parseNullDateStrategy(component.config?.nullDateStrategy) ?? null);
    setShowTodayLineLocal((component.config as Record<string, unknown> | undefined)?.showTodayLine === true);
    setShowGrowthLocal((component.config as Record<string, unknown> | undefined)?.showGrowth === true);
    setHeatmapColorScaleLocal(parseHeatmapColorScale(m.heatmapColorScale));
    setHeatmapViewModeLocal(parseHeatmapViewMode(m.heatmapViewMode));
    setCalendarHighlightSelectLocal(parseCalendarHighlightSelect(m.calendarHighlightSelect));
    setCalendarViewModeLocal(parseCalendarViewMode(m.calendarViewMode));
    setMapTypeLocal(parseMapType(m.mapType));
    setMapValueModeLocal(parseMapValueMode(m.mapValueMode));
    setTrendCardMiniChartMode('line');
  }, [component, mergedChartSchema, schemaSortArray, autoShowLegendBaseline, dashboardDefaultCalendar]);

  const hasChartViewChanges = useMemo(
    () =>
      isDashboardChartViewDirty(
        component,
        schemaSortArray,
        treeCategoryLevelCount,
        {
          viewChartType,
          categoryDrillDepth,
          categoryDrillPath,
          selectedCategoryColumnIndex,
          clientSortArray,
          scatterRegression,
          scatterClusterCount,
          paretoCutoff,
          paretoFilterOutAfterCutoff,
          barRacePlaying,
          barRaceIntervalMs,
          barRaceYearIndex,
          isStacked,
          isHundredPercent,
          showDataLabels,
          scaleFromZero,
          enableAxisZoom,
          boxPlotShowDataPoints,
          boxPlotShowBoxes,
          boxPlotExcludeOutliers,
          controlChartShowUclLclMean,
          controlChartShowUslLsl,
          controlChartShowMinMax,
          controlChartShowCpCpk,
          controlChartShowNelsonRules,
          controlChartShowInsights,
          controlChartType,
          controlChartSubgroupSize,
          distributionChartShowHistogram,
          distributionChartShowUclLclMean,
          distributionChartShowUslLsl,
          distributionChartBins,
          distributionChartType,
          distributionChartOrientation,
          showLegend,
          heatmapColorScale: heatmapColorScaleLocal,
          heatmapViewMode: heatmapViewModeLocal,
          calendarHighlightSelect: calendarHighlightSelectLocal,
          calendarViewMode: calendarViewModeLocal,
          treeDrillDepth,
          dateCalendarType,
          dateHierarchyId,
          nullDateStrategyLocal,
          showTodayLineLocal,
          showGrowthLocal,
        } as Parameters<typeof isDashboardChartViewDirty>[3],
        {
          autoShowLegendBaseline,
          isMobile: isMobileViewport,
          fallbackCalendar: dashboardDefaultCalendar,
          barRaceSeriesStepCount: barRaceYearCount,
        }
      ) ||
      (chartTypeSupportsCompareMode(viewChartType) && barRaceCompareSelectedIds.length > 0) ||
      (viewChartType === 'trendCard' && trendCardMiniChartMode !== 'line'),
    [
      component,
      schemaSortArray,
      treeCategoryLevelCount,
      barRaceYearCount,
      dashboardDefaultCalendar,
      viewChartType,
      trendCardMiniChartMode,
      categoryDrillDepth,
      categoryDrillPath,
      selectedCategoryColumnIndex,
      clientSortArray,
      scatterRegression,
      scatterClusterCount,
      paretoCutoff,
      paretoFilterOutAfterCutoff,
      barRacePlaying,
      barRaceIntervalMs,
      barRaceYearIndex,
      isStacked,
      isHundredPercent,
      showDataLabels,
      isMobileViewport,
      scaleFromZero,
      enableAxisZoom,
      boxPlotShowDataPoints,
      boxPlotShowBoxes,
      boxPlotExcludeOutliers,
      controlChartShowUclLclMean,
      controlChartShowUslLsl,
      controlChartShowMinMax,
      controlChartShowCpCpk,
      controlChartShowNelsonRules,
      controlChartShowInsights,
      controlChartType,
      controlChartSubgroupSize,
      distributionChartShowHistogram,
      distributionChartShowUclLclMean,
      distributionChartShowUslLsl,
      distributionChartBins,
      distributionChartType,
      distributionChartOrientation,
      showLegend,
      heatmapColorScaleLocal,
      heatmapViewModeLocal,
      calendarHighlightSelectLocal,
    calendarViewModeLocal,
      treeDrillDepth,
      dateCalendarType,
      dateHierarchyId,
      nullDateStrategyLocal,
      showTodayLineLocal,
      showGrowthLocal,
      autoShowLegendBaseline,
      viewChartType,
      barRaceCompareSelectedIds,
    ]
  );

  useEffect(() => {
    if (!dashboardId || !component.id) return;
    const snapshot: DashboardChartViewSessionState = {
      viewChartType,
      categoryDrillDepth,
      categoryDrillPath,
      selectedCategoryColumnIndex,
      clientSortArray,
      scatterRegression,
      scatterClusterCount,
      paretoCutoff,
      paretoFilterOutAfterCutoff,
      barRacePlaying,
      barRaceIntervalMs,
      barRaceYearIndex,
      isStacked,
      isHundredPercent,
      showDataLabels,
      scaleFromZero,
      enableAxisZoom,
      boxPlotShowDataPoints,
      boxPlotShowBoxes,
      boxPlotExcludeOutliers,
      controlChartShowUclLclMean,
      controlChartShowUslLsl,
      controlChartShowMinMax,
      controlChartShowCpCpk,
      controlChartShowNelsonRules,
      controlChartShowInsights,
      controlChartType,
      controlChartSubgroupSize,
      distributionChartShowHistogram,
      distributionChartShowUclLclMean,
      distributionChartShowUslLsl,
      distributionChartBins,
      distributionChartType,
      distributionChartOrientation,
      showLegend,
      heatmapColorScale: heatmapColorScaleLocal,
      heatmapViewMode: heatmapViewModeLocal,
      calendarHighlightSelect: calendarHighlightSelectLocal,
      calendarViewMode: calendarViewModeLocal,
      treeDrillDepth,
      dateCalendarType,
      dateHierarchyId,
      nullDateStrategyLocal,
      showTodayLineLocal,
      showGrowthLocal,
      barRaceCompareSelectedIds,
      mapType: mapTypeLocal,
      mapValueMode: mapValueModeLocal,
    };
    setDashboardChartViewSession(dashboardId, component.id, snapshot);
  }, [
    dashboardId,
    component.id,
    viewChartType,
    categoryDrillDepth,
    categoryDrillPath,
    selectedCategoryColumnIndex,
    clientSortArray,
    scatterRegression,
    scatterClusterCount,
    paretoCutoff,
    paretoFilterOutAfterCutoff,
    barRacePlaying,
    barRaceIntervalMs,
    barRaceYearIndex,
    isStacked,
    isHundredPercent,
    showDataLabels,
    scaleFromZero,
    enableAxisZoom,
    boxPlotShowDataPoints,
    boxPlotShowBoxes,
    boxPlotExcludeOutliers,
    controlChartShowUclLclMean,
    controlChartShowUslLsl,
    controlChartShowMinMax,
    controlChartShowCpCpk,
    controlChartShowNelsonRules,
    controlChartShowInsights,
    controlChartType,
    controlChartSubgroupSize,
    distributionChartShowHistogram,
    distributionChartShowUclLclMean,
    distributionChartShowUslLsl,
    distributionChartBins,
    distributionChartType,
    distributionChartOrientation,
    showLegend,
    heatmapColorScaleLocal,
    heatmapViewModeLocal,
    calendarHighlightSelectLocal,
    calendarViewModeLocal,
    treeDrillDepth,
    dateCalendarType,
    dateHierarchyId,
    nullDateStrategyLocal,
    showTodayLineLocal,
    showGrowthLocal,
    barRaceCompareSelectedIds,
    mapTypeLocal,
    mapValueModeLocal,
  ]);

  const directComponentUrl = useMemo(() => {
    const did = dashboardId?.trim();
    const cid = component.id?.trim();
    if (!did || !cid) return undefined;
    return resolveDashboardComponentRenderAbsoluteUrl(did, cid);
  }, [dashboardId, component.id]);

  const buildChartDrillDownControls = (
    dataZoomSlot: 'card' | 'modal',
    options?: { categoryDrillPath?: string[]; nestedRowExpandMode?: boolean },
  ) => (
    <ChartDrillDownControls
      showCategoryDrillControls={Boolean(
        viewChartType !== 'tree' &&
          axisColumnMappingForDrill &&
          shouldShowCategoryDrillControls,
      )}
      compact={viewChartType === 'trendCard' || !shouldShowCategoryDrillControls}
      chartType={viewChartType}
      currentChartType={viewChartType}
      onChartTypeChange={handleChartTypeChange}
      categoryLevelCount={effectiveDrillLevelCount}
      drillDepth={categoryDrillDepth}
      onDrillDepthChange={handleDrillDepthChange}
      categoryColumns={drillColumnsForMenu}
      selectedCategoryColumnIndex={selectedCategoryColumnIndex}
      onCategoryColumnIndexChange={handleCategoryColumnIndexChange}
      categoryDrillPath={options?.categoryDrillPath}
      nestedRowExpandMode={options?.nestedRowExpandMode}
      isStacked={isStacked}
      isHundredPercent={isHundredPercent}
      onStackedChange={setIsStacked}
      onHundredPercentChange={setIsHundredPercent}
      showDataLabels={showDataLabels}
      onShowDataLabelsChange={setShowDataLabels}
      showLegend={chartTypeHidesHeatmapLegend(viewChartType) ? undefined : showLegend}
      onShowLegendChange={chartTypeHidesHeatmapLegend(viewChartType) ? undefined : setShowLegend}
      scaleFromZero={scaleFromZero}
      onScaleFromZeroChange={setScaleFromZero}
      enableAxisZoom={
        chartSupportsEnableAxisZoomToggle(viewChartType) ? enableAxisZoom : undefined
      }
      onEnableAxisZoomChange={
        chartSupportsEnableAxisZoomToggle(viewChartType) ? setEnableAxisZoom : undefined
      }
      showDataView={tableView}
      onShowDataViewChange={setTableView}
      realtimeLastNPoints={showRealtimeLiveBadge ? realtimeLastNPoints : undefined}
      onRealtimeLastNPointsChange={
        showRealtimeLiveBadge ? handleRealtimeLastNPointsChange : undefined
      }
      sortColumns={sortColumnsForMenu}
      clientSortArray={clientSortArray}
      onClientSortArrayChange={setClientSortArray}
      onExportCsv={handleExportCsv}
      onExportExcel={handleExportExcel}
      onExportPng={handleExportPng}
      onImportDataset={canImportDataset ? openChartImportPicker : undefined}
      exportRawDataJson={dataset}
      disableExportCsv={!canExportData}
      disableExportExcel={!canExportData}
      disableExportPng={!canExportPng}
      directComponentUrl={directComponentUrl}
      onResetChartView={hasChartViewChanges ? resetChartView : undefined}
      onResetDataZoom={
        !renderFn &&
        !tableView &&
        chartSupportsCategoryAxisDataZoomReset(viewChartType) &&
        !(dataZoomSlot === 'modal' ? categoryDataZoomAtInitialModal : categoryDataZoomAtInitial)
          ? dataZoomSlot === 'modal'
            ? resetModalDataZoom
            : resetCardDataZoom
          : undefined
      }
      showDateAxisSettingsMenu={showDateAxisSettingsMenu}
      dateCalendarType={dateCalendarType}
      dateHierarchyId={dateHierarchyId}
      onDateCalendarTypeChange={setDateCalendarType}
      onDateHierarchyChange={setDateHierarchyId}
      showNullDateStrategyInDateMenu={showNullDateStrategyInDateMenu}
      nullDateStrategy={nullDateStrategyLocal}
      onNullDateStrategyChange={setNullDateStrategyLocal}
      showTodayLine={showTodayLineLocal}
      onShowTodayLineChange={
        showDateAxisSettingsMenu && chartTypeSupportsShowTodayLine(viewChartType)
          ? setShowTodayLineLocal
          : undefined
      }
      showGrowth={showGrowthLocal}
      onShowGrowthChange={
        chartTypeSupportsShowGrowth(viewChartType) && !(viewChartType === 'area' && isHundredPercent)
          ? setShowGrowthLocal
          : undefined
      }
      growthMode={growthModeEnabled}
      onGrowthModeChange={
        chartTypeSupportsGrowthMode(viewChartType) ? setGrowthModeEnabled : undefined
      }
      trendMiniChartMode={trendCardSupportsMiniChartMode ? trendCardMiniChartMode : undefined}
      onTrendMiniChartModeChange={
        trendCardSupportsMiniChartMode ? setTrendCardMiniChartMode : undefined
      }
    />
  );

  const renderChart = (
    echartsApiRef?: React.MutableRefObject<EChartsDashboardChartApi | null>,
    dataZoomSlot: 'card' | 'modal' = 'card'
  ) => {
    const isModalChart = dataZoomSlot === 'modal';
    const presentationLayout = Boolean(
      fillHeight ||
      (isModalChart && viewChartType === 'trendCard') ||
      (isModalChart && isChartModalMaximized),
    );
    const activePlotStyle =
      isModalChart
        ? ({ height: '100%', minHeight: 0 } as const)
        : isContentSizedChart && dataZoomSlot === 'card'
          ? undefined
          : chartPlotStyle;
    const activePlotMinHeightPx =
      isModalChart || (isContentSizedChart && dataZoomSlot === 'card')
        ? undefined
        : chartPlotHeightPx;
    const onCategoryDataZoomAtInitialChange =
      !renderFn && chartSupportsCategoryAxisDataZoomReset(viewChartType)
        ? dataZoomSlot === 'modal'
          ? setCategoryDataZoomAtInitialModal
          : setCategoryDataZoomAtInitial
        : undefined;
    const node = renderFn
      ? renderFn({
          componentType: viewChartType,
          chartKey,
          title,
          subtitle,
          colSpan: component.colSpan,
          dataset,
          componentConfig: renderComponentConfig,
          categoryDrillDepthIndex: shouldShowCategoryDrillControls ? categoryDrillDepth : undefined,
          categoryAxisColumnIndex: shouldShowCategoryDrillControls ? selectedCategoryColumnIndex : undefined,
          categoryDrillPath: shouldShowCategoryDrillControls ? categoryDrillPath : undefined,
          categoryLevelCount: shouldShowCategoryDrillControls ? effectiveDrillLevelCount : undefined,
          onFocusedCategoryDrillDown: shouldShowCategoryDrillControls ? handleFocusedCategoryDrillDown : undefined,
          onFocusedCategoryDrillUp: shouldShowCategoryDrillControls ? handleFocusedCategoryDrillUp : undefined,
          onToggleNestedRowExpand: isCalendarTimelineView ? handleToggleNestedRowExpand : undefined,
          scatterRegression: viewChartType === 'scatter' || viewChartType === 'quadrant' ? scatterRegression : undefined,
          scatterClusterCount:
            viewChartType === 'scatter' ||
            viewChartType === 'quadrant' ||
            viewChartType === '3dScatter'
              ? scatterClusterCount
              : undefined,
          paretoCutoffPercent: viewChartType === 'pareto' ? paretoCutoff : undefined,
          paretoFilterOutAfterCutoff: viewChartType === 'pareto' ? paretoFilterOutAfterCutoff : undefined,
          barRacePlaying: viewChartType === 'barRace' ? barRacePlaying : undefined,
          barRaceIntervalMs: viewChartType === 'barRace' ? barRaceIntervalMs : undefined,
          barRaceYearIndex: viewChartType === 'barRace' ? barRaceYearIndex : undefined,
          onBarRaceYearIndexChange: viewChartType === 'barRace' ? setBarRaceYearIndex : undefined,
          onBarRacePlayingChange: viewChartType === 'barRace' ? setBarRacePlaying : undefined,
          barRaceCompareSelectedIds: chartTypeSupportsCompareMode(viewChartType)
            ? barRaceCompareSelectedIds
            : undefined,
          onBarRaceCompareSelectedIdsChange: chartTypeSupportsCompareMode(viewChartType)
            ? setBarRaceCompareSelectedIds
            : undefined,
          barRaceTopN: viewChartType === 'barRace' ? barRaceTopN : undefined,
          showDataLabels: viewChartType === 'barRace' ? showDataLabels : undefined,
          language: lang,
          fallbackLang: fallbackLang,
          columnDataTypesById,
          treeDrillDepth: viewChartType === 'tree' ? treeDrillDepth : undefined,
          onTreeDrillDepthChange: viewChartType === 'tree' ? setTreeDrillDepth : undefined,
          mapType: viewChartType === 'globeMap' ? mapTypeLocal : undefined,
          mapValueMode: viewChartType === 'globeMap' ? mapValueModeLocal : undefined,
          heatmapColorScale: viewChartType === 'globeMap' || chartTypeUsesHeatmapColorScale(viewChartType) ? heatmapColorScaleLocal : undefined,
          growthModeEnabled:
            chartTypeSupportsGrowthMode(viewChartType) && growthModeEnabled ? true : undefined,
          presentationLayout,
          stretchInGrid,
          chartEndOverlay: undefined,
          defaultCalendar: dashboardDefaultCalendar,
          trendCardChartMode:
            viewChartType === 'trendCard' && trendCardSupportsMiniChartMode
              ? trendCardMiniChartMode
              : undefined,
          trendCardPresentationFill:
            viewChartType === 'trendCard' && presentationLayout,
        })
      : renderDashboardChart({
          componentType: viewChartType,
          chartKey,
          title,
          subtitle,
          colSpan: component.colSpan,
          dataset,
          componentConfig: renderComponentConfig,
          categoryDrillDepthIndex: shouldShowCategoryDrillControls ? categoryDrillDepth : undefined,
          categoryAxisColumnIndex: shouldShowCategoryDrillControls ? selectedCategoryColumnIndex : undefined,
          categoryDrillPath: shouldShowCategoryDrillControls ? categoryDrillPath : undefined,
          categoryLevelCount: shouldShowCategoryDrillControls ? effectiveDrillLevelCount : undefined,
          onFocusedCategoryDrillDown: shouldShowCategoryDrillControls ? handleFocusedCategoryDrillDown : undefined,
          onFocusedCategoryDrillUp: shouldShowCategoryDrillControls ? handleFocusedCategoryDrillUp : undefined,
          onToggleNestedRowExpand: isCalendarTimelineView ? handleToggleNestedRowExpand : undefined,
          scatterRegression: viewChartType === 'scatter' || viewChartType === 'quadrant' ? scatterRegression : undefined,
          scatterClusterCount:
            viewChartType === 'scatter' ||
            viewChartType === 'quadrant' ||
            viewChartType === '3dScatter'
              ? scatterClusterCount
              : undefined,
          paretoCutoffPercent: viewChartType === 'pareto' ? paretoCutoff : undefined,
          paretoFilterOutAfterCutoff: viewChartType === 'pareto' ? paretoFilterOutAfterCutoff : undefined,
          barRacePlaying: viewChartType === 'barRace' ? barRacePlaying : undefined,
          barRaceIntervalMs: viewChartType === 'barRace' ? barRaceIntervalMs : undefined,
          barRaceYearIndex: viewChartType === 'barRace' ? barRaceYearIndex : undefined,
          onBarRaceYearIndexChange: viewChartType === 'barRace' ? setBarRaceYearIndex : undefined,
          onBarRacePlayingChange: viewChartType === 'barRace' ? setBarRacePlaying : undefined,
          barRaceCompareSelectedIds: chartTypeSupportsCompareMode(viewChartType)
            ? barRaceCompareSelectedIds
            : undefined,
          onBarRaceCompareSelectedIdsChange: chartTypeSupportsCompareMode(viewChartType)
            ? setBarRaceCompareSelectedIds
            : undefined,
          barRaceTopN: viewChartType === 'barRace' ? barRaceTopN : undefined,
          showDataLabels: viewChartType === 'barRace' ? showDataLabels : undefined,
          language: lang,
          fallbackLang: fallbackLang,
          columnDataTypesById,
          treeDrillDepth: viewChartType === 'tree' ? treeDrillDepth : undefined,
          onTreeDrillDepthChange: viewChartType === 'tree' ? setTreeDrillDepth : undefined,
          mapType: viewChartType === 'globeMap' ? mapTypeLocal : undefined,
          mapValueMode: viewChartType === 'globeMap' ? mapValueModeLocal : undefined,
          heatmapColorScale:
            viewChartType === 'globeMap' || chartTypeUsesHeatmapColorScale(viewChartType)
              ? heatmapColorScaleLocal
              : undefined,
          echartsApiRef,
          onCategoryDataZoomAtInitialChange,
          preserveDataZoomOnStream: isDashboardRealtimeTileConfig(
            component.config as Record<string, unknown> | undefined
          ),
          plotMinHeightPx: activePlotMinHeightPx,
          growthModeEnabled:
            chartTypeSupportsGrowthMode(viewChartType) && growthModeEnabled ? true : undefined,
          presentationLayout,
          stretchInGrid,
          chartEndOverlay: undefined,
          defaultCalendar: dashboardDefaultCalendar,
          trendCardChartMode:
            viewChartType === 'trendCard' && trendCardSupportsMiniChartMode
              ? trendCardMiniChartMode
              : undefined,
          trendCardPresentationFill:
            viewChartType === 'trendCard' && presentationLayout,
        });
    return (
      <div
        key={requirementId}
        className={cn(
          'flex min-h-0 min-w-0 w-full flex-col',
          isContentSizedChart && dataZoomSlot === 'card' ? 'h-auto' : 'h-full flex-1',
        )}
        style={activePlotStyle}
      >
        {node}
      </div>
    );
  };
  const dataViewDataset = useMemo(
    () => (viewChartType === 'network' ? normalizeNetworkDatasetForDataView(dataset) : dataset),
    [viewChartType, dataset]
  );
  const controlChartAnalysis = useMemo(() => {
    if (viewChartType !== 'controlChart') return null;
    return buildControlChartAnalysis(toDashboardChartRows(dataset), renderComponentConfig);
  }, [viewChartType, dataset, renderComponentConfig]);
  const distributionDataCount = useMemo(() => {
    if (viewChartType !== 'distributionChart') return 0;
    const rows = toDashboardChartRows(dataset) as Array<Record<string, unknown>>;
    return extractDistributionValues(rows).length;
  }, [viewChartType, dataset]);
  useEffect(() => {
    if (viewChartType !== 'distributionChart') return;
    // While the dataset is still empty, `distributionDataCount` is 0 and maxBins would be 1 — do not
    // clamp yet or we wipe the schema/default (8) and the control shows "1" until the user hits +.
    if (distributionDataCount < 1) return;
    const maxBins = Math.max(1, distributionDataCount);
    const minBins = Math.min(4, maxBins);
    setDistributionChartBins((prev) => Math.max(minBins, Math.min(prev, maxBins)));
  }, [viewChartType, distributionDataCount]);
  const exportBaseFileName = `${title || 'chart'}-${chartKey || component.id}`;
  const canExportData = dataset !== undefined;
  const canExportPng = dataset !== undefined;
  const handleExportCsv = React.useCallback(() => {
    try {
      exportChartDatasetAsCsv({ dataset, fileName: exportBaseFileName });
      toast.success('Chart exported as CSV');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to export CSV');
    }
  }, [dataset, exportBaseFileName]);
  const handleExportExcel = React.useCallback(() => {
    try {
      exportChartDatasetAsExcel({ dataset, fileName: exportBaseFileName });
      toast.success('Chart exported as Excel');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to export Excel');
    }
  }, [dataset, exportBaseFileName]);
  const canImportDataset = !isGraphExportDataset(dataset);
  const openChartImportPicker = useCallback(() => {
    const input = importInputRef.current;
    if (!input) return;
    input.value = '';
    input.click();
  }, []);
  const handleImportFile = useCallback(
    async (file: File) => {
      const lowerName = file.name.toLowerCase();
      const expectedHeaders = readChartExportTable(dataset).headers;
      const requiredHeaders = expectedHeaders.length > 0 ? expectedHeaders : undefined;
      try {
        const result = lowerName.endsWith('.csv')
          ? parseChartDatasetCsv(await file.text(), requiredHeaders)
          : lowerName.endsWith('.xlsx')
            ? await parseChartDatasetExcel(await file.arrayBuffer(), requiredHeaders)
            : null;
        if (!result) {
          toast.error(getT('CHART_IMPORT_UNSUPPORTED_TYPE', lang, fallbackLang));
          return;
        }
        if (!result.ok) {
          toast.error(chartImportFailureMessage(result, lang, fallbackLang));
          return;
        }
        const rows = result.rows.map((row, index) => {
          const rawId = row.id;
          const id =
            rawId === undefined || rawId === null || String(rawId).trim() === ''
              ? `import-${index + 1}`
              : String(rawId);
          return { ...row, id };
        });
        setSessionDatasetOverride(replaceDashboardChartRows(sourceDataset, rows));
        toast.success(getT('CHART_IMPORT_SUCCESS', lang, fallbackLang));
      } catch {
        toast.error(getT('CHART_IMPORT_UNREADABLE', lang, fallbackLang));
      }
    },
    [dataset, fallbackLang, lang, sourceDataset],
  );
  const handleExportPng = React.useCallback(async () => {
    try {
      const element = chartExportRef.current;
      if (!element) {
        toast.error('Chart is not ready for PNG export.');
        return;
      }
      await exportChartElementAsPng({ element, fileName: exportBaseFileName });
      toast.success('Chart exported as PNG');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to export PNG');
    }
  }, [exportBaseFileName]);

  const chartTitleLayout = useMemo(
    () => ({
      order: dashboardChartTitleOrderClass(lang),
      row: dashboardChartTitleRowClass(lang, fillHeight),
      text: dashboardChartTitleTextClass(lang, fillHeight),
    }),
    [fillHeight, lang],
  );
  const trendCardModelMeta = useMemo((): {
    decorTone: TrendCardSparklineTone | null;
    supportsMiniChartMode: boolean;
    model: TrendCardModel | null;
  } => {
    if (viewChartType !== 'trendCard' || dataset === undefined) {
      return { decorTone: null, supportsMiniChartMode: false, model: null };
    }
    const root =
      dataset && typeof dataset === 'object' && !Array.isArray(dataset)
        ? { ...(dataset as object) }
        : { data: dataset };
    const rootRecord = root as Record<string, unknown>;
    const datasetConfig =
      rootRecord.config && typeof rootRecord.config === 'object' && !Array.isArray(rootRecord.config)
        ? (rootRecord.config as Record<string, unknown>)
        : {};
    const componentConfig =
      renderComponentConfig?.config &&
      typeof renderComponentConfig.config === 'object' &&
      !Array.isArray(renderComponentConfig.config)
        ? (renderComponentConfig.config as Record<string, unknown>)
        : {};
    const model = normalizeTrendCardDataset({
      ...rootRecord,
      config: { ...datasetConfig, ...componentConfig },
    });
    return {
      decorTone: resolveTrendCardSemanticSparklineTone(
        model.trend,
        model.points,
        model.valueDirection ?? 'higher-is-better',
      ),
      supportsMiniChartMode: model.points.length >= 2,
      model,
    };
  }, [viewChartType, dataset, renderComponentConfig]);
  const trendCardDecorTone = trendCardModelMeta.decorTone;
  const trendCardSupportsMiniChartMode = trendCardModelMeta.supportsMiniChartMode;
  // Keep a Statistics affordance visible on all dashboards while KPI data loads
  // (previously the control was missing until the dataset arrived).
  const trendCardStatsControl =
    trendCardModelMeta.model != null ? (
      <TrendCardStatsPopoverFromModel
        model={trendCardModelMeta.model}
        language={lang}
        defaultLang={fallbackLang}
        headerStyle
      />
    ) : viewChartType === 'trendCard' && (showChartSkeleton || isLoading) ? (
      <button
        type="button"
        disabled
        aria-busy
        aria-label="Statistics"
        className="inline-flex shrink-0 items-center justify-center bg-transparent p-0 text-slate-400 opacity-50 dark:text-slate-500"
      >
        <ChartColumn className="h-4 w-4" aria-hidden />
      </button>
    ) : null;
  const trendCardDrillControlOptions = useMemo(
    () => ({
      categoryDrillPath: isCalendarTimelineView ? undefined : categoryDrillPath,
      nestedRowExpandMode: isCalendarTimelineView,
    }),
    [categoryDrillPath, isCalendarTimelineView],
  );
  const trendCardHeaderDrillMenu = embedTrendCardDrillControls
    ? buildChartDrillDownControls('card', trendCardDrillControlOptions)
    : null;
  const trendCardModalDrillMenu = embedTrendCardDrillControls
    ? buildChartDrillDownControls('modal', trendCardDrillControlOptions)
    : null;
  const trendCardShowTargetFooter =
    viewChartType === 'trendCard' &&
    (Boolean(component.columnMapping?.target?.length) ||
      (component.config &&
        typeof component.config === 'object' &&
        ((component.config as Record<string, unknown>).target !== undefined ||
          (component.config as Record<string, unknown>).currentTarget !== undefined)));

  const isCompactDashboardTrendCard = viewChartType === 'trendCard' && stretchInGrid && !fillHeight;
  const chartRootClassName = cn(
    isEmbedLayout
      ? 'w-full min-w-0'
      : isContentSizedChart
        ? cn(getColSpanClass(component.colSpan), 'min-h-0 w-full self-start')
        : getCardClassName(component.colSpan),
    fillHeight && 'h-full min-h-0',
    stretchInGrid && 'h-full min-h-0',
  );
  const ChartRoot = isCompactDashboardTrendCard || skipEntranceAnimation ? 'div' : motion.div;
  const chartRootMotionProps =
    isCompactDashboardTrendCard || skipEntranceAnimation
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.35 },
        };

  return (
    <ChartRoot
      ref={rootRef}
      {...chartRootMotionProps}
      className={chartRootClassName}
    >
      <input
        ref={importInputRef}
        type="file"
        accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void handleImportFile(file);
        }}
      />
      <Card
        className={cn(
          'flex flex-col rounded-[1.75rem]',
          DASHBOARD_BENTO_TILE_CLASS,
          viewChartType === 'trendCard' && 'group relative',
          componentUrl && 'cursor-pointer',
          isAutoHeightPlot ? 'overflow-visible' : 'overflow-hidden',
          !isEmbedLayout && (isContentSizedChart ? 'h-auto' : 'h-full min-h-0'),
          isEmbedLayout && 'print:rounded-none print:border-0 print:shadow-none',
        )}
        style={{ borderRadius: cardRoundnessPx ?? 28 }}
        role={componentUrl ? 'link' : undefined}
        tabIndex={componentUrl ? 0 : undefined}
        onClick={
          componentUrl
            ? (e) => {
                const target = e.target as HTMLElement | null;
                if (target?.closest('button, a, input, textarea, select, [role="menu"]')) {
                  return;
                }
                navigateComponentUrl(componentUrl);
              }
            : undefined
        }
        onKeyDown={
          componentUrl
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigateComponentUrl(componentUrl);
                }
              }
            : undefined
        }
      >
        {trendCardDecorTone ? (
          // Chart column stays physically on the right (content grid is dir=ltr); keep wash under it in RTL too.
          <TrendCardDecorBg tone={trendCardDecorTone} rtl={false} />
        ) : null}
        <CardHeader
          className={cn(
            // Explicit padding so subtitle sits closer to the drill/control row below.
            // Tighter horizontal padding on mobile so plots use more of the tile width.
            'shrink-0 space-y-1 px-2.5 pt-3 pb-1 sm:px-4 sm:pt-4',
            viewChartType === 'trendCard' && 'relative z-10',
          )}
        >
          <div
            dir={isDashboardChartTitleRtl(lang) ? 'rtl' : 'ltr'}
            className={cn(
              'relative grid min-w-0 items-start gap-2',
              fillHeight
                ? 'grid-cols-1'
                : 'grid-cols-[minmax(0,1fr)_auto]',
            )}
          >
            <CardTitle
              className={cn(
                'flex min-w-0 items-center gap-1.5 overflow-hidden leading-normal',
                chartTitleLayout.order.title,
                chartTitleLayout.row,
                fillHeight && dashboardChartPresentationTitleInsetClass(),
              )}
            >
              {headerIconBeforeTitle}
              <span
                className={cn(
                  'flex min-w-0 items-center gap-1.5 overflow-hidden',
                  fillHeight ? 'max-w-full justify-center' : 'flex-1',
                  !fillHeight && chartTitleLayout.row,
                )}
              >
                <span
                  dir="auto"
                  className={cn(
                    'min-w-0 whitespace-normal break-words text-sm font-semibold leading-normal',
                    fillHeight ? 'text-center' : cn('flex-1', chartTitleLayout.text),
                  )}
                >
                  {baseTitle}
                  {displayUnitLabel ? (
                    <span className="ms-1 text-[0.7rem] font-normal leading-none text-slate-500 dark:text-slate-400">
                      ({displayUnitLabel})
                    </span>
                  ) : null}
                </span>
                {componentUrl ? (
                  <TooltipProvider delayDuration={200}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          className="inline-flex shrink-0 items-center justify-center cursor-pointer rounded-full text-slate-400 transition-colors hover:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 dark:text-slate-500 dark:hover:text-slate-300 dark:focus-visible:ring-slate-500"
                          aria-label="Open related view"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            navigateComponentUrl(componentUrl);
                          }}
                        >
                          <Info className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-xs text-left text-xs">
                        {subtitle || componentUrl}
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                ) : null}
              </span>
            </CardTitle>
            <div
              className={cn(
                'no-print flex shrink-0 items-center gap-1 self-start',
                !fillHeight && chartTitleLayout.order.actions,
                fillHeight && dashboardChartPresentationActionsPinClass(lang),
              )}
            >
              {showRealtimeLiveBadge ? <DemoModeBadge forceLive realtimePause={realtimePause} /> : null}
              {trendCardHeaderDrillMenu}
              {trendCardStatsControl}
              {onRefresh ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="bg-transparent hover:bg-transparent dark:hover:bg-transparent p-0 text-slate-500 dark:text-slate-300"
                  onClick={() => onRefresh?.({ optimisticClear: true })}
                  disabled={isLoading}
                  aria-label="Refresh chart"
                >
                  <RefreshCw className="h-4 w-4" />
                </Button>
              ) : null}
              <DashboardChartAiAgentButton
                  {...aiButtonCommonProps}
                  contextQuery={aiContextQuery}
                  dateCalendarType={dateCalendarType}
                  dateHierarchyId={showDateAxisSettingsMenu ? dateHierarchyId : undefined}
                  showTodayLine={
                    showDateAxisSettingsMenu && chartTypeSupportsShowTodayLine(viewChartType)
                      ? showTodayLineLocal
                      : undefined
                  }
                  buttonAppearance="ghost"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="bg-transparent hover:bg-transparent dark:hover:bg-transparent p-0 text-slate-500 dark:text-slate-300"
                  onClick={() => setIsChartModalOpen(true)}
                  disabled={showChartSkeleton}
                  aria-label="Open chart dialog"
                >
                  <Maximize2 className="h-4 w-4" />
                </Button>
            </div>
          </div>
          {subtitle ? (
            <p
              dir="auto"
              className={cn(
                'min-w-0 whitespace-normal break-words py-0.5 font-normal text-slate-500 dark:text-slate-400',
                viewChartType === 'trendCard'
                  ? 'text-[10px] leading-snug'
                  : 'text-xs leading-normal',
                fillHeight ? 'text-center' : chartTitleLayout.text,
              )}
            >
              {subtitle}
            </p>
          ) : null}
        </CardHeader>
        <CardContent
          className={cn(
            'flex flex-col pt-0',
            viewChartType === 'trendCard'
              ? 'relative z-10 flex-none !p-0'
              : isContentSizedChart
                ? 'flex-none px-2.5 pb-0.5 pt-0 sm:px-4'
                // Do not use bare `p-4` after `pt-0` — twMerge keeps `p-4` and restores top gap.
                : 'px-2.5 pb-3 pt-0 sm:px-4 sm:pb-4',
            !isEmbedLayout && !isContentSizedChart && 'min-h-0 flex-1',
            fillHeight && 'overflow-hidden',
          )}
        >
          {/*
            minHeight (not fixed height): when the grid row stretches to a taller sibling
            (e.g. scatter 380 vs line 320), the plot fills the extra card space instead of
            leaving a white gap under the zoom slider.
            Embed layout uses explicit height so ECharts gets a definite plot box in dialogs.
            fillHeight (presentation): drop forced minHeight so the card fits the slide frame.
          */}
          <div
            style={plotSectionStyle}
            className={cn(
              'flex min-h-0 min-w-0 w-full flex-col',
              (!isContentSizedChart || viewChartType === 'trendCard') && 'flex-1',
              isAutoHeightPlot && viewChartType !== 'trendCard' ? 'overflow-visible' : 'overflow-hidden',
            )}
            {...{ [PRESENTATION_INTERACTIVE_VIEWPORT_ATTR]: '' }}
          >
            <div className="shrink-0">
            <ChartControlPanel
              chartType={viewChartType}
              currentChartType={viewChartType}
              onChartTypeChange={handleChartTypeChange}
              suppressDrillDownControls={suppressEmbeddedDrillControls}
              showCategoryDrillControls={Boolean(
                viewChartType !== 'tree' &&
                axisColumnMappingForDrill &&
                shouldShowCategoryDrillControls
              )}
              categoryLevelCount={effectiveDrillLevelCount}
              drillDepth={categoryDrillDepth}
              onDrillDepthChange={handleDrillDepthChange}
              categoryColumns={drillColumnsForMenu}
              selectedCategoryColumnIndex={selectedCategoryColumnIndex}
              onCategoryColumnIndexChange={handleCategoryColumnIndexChange}
              categoryDrillPath={categoryDrillPath}
              nestedRowExpandMode={isCalendarTimelineView}
              paretoCutoffPercent={paretoCutoff}
              paretoFilterOutAfterCutoff={paretoFilterOutAfterCutoff}
              onParetoCutoffPercentChange={setParetoCutoff}
              onParetoFilterOutAfterCutoffChange={setParetoFilterOutAfterCutoff}
              scatterClusterCount={scatterClusterCount}
              scatterRegression={scatterRegression}
              onScatterClusterCountChange={setScatterClusterCount}
              onScatterRegressionChange={setScatterRegression}
              barRacePlaying={barRacePlaying}
              barRaceIntervalMs={barRaceIntervalMs}
              onBarRacePlayingChange={setBarRacePlaying}
              onBarRaceIntervalMsChange={setBarRaceIntervalMs}
              barRaceSeriesStepCount={barRaceYearCount}
              barRaceSeriesStepIndex={barRaceYearIndex}
              onBarRaceSeriesStepIndexChange={setBarRaceYearIndex}
              barRaceCompareCategoryItems={
                chartTypeSupportsCompareMode(viewChartType) ? barRaceCompareCategoryItems : undefined
              }
              barRaceCompareSelectedIds={
                chartTypeSupportsCompareMode(viewChartType) ? barRaceCompareSelectedIds : undefined
              }
              onBarRaceCompareSelectedIdsChange={
                chartTypeSupportsCompareMode(viewChartType) ? setBarRaceCompareSelectedIds : undefined
              }
              barRaceTopN={viewChartType === 'barRace' ? barRaceTopN : undefined}
              onBarRaceTopNChange={viewChartType === 'barRace' ? setBarRaceTopN : undefined}
              isStacked={isStacked}
              isHundredPercent={isHundredPercent}
              onStackedChange={setIsStacked}
              onHundredPercentChange={setIsHundredPercent}
              showDataLabels={showDataLabels}
              onShowDataLabelsChange={setShowDataLabels}
              boxPlotShowDataPoints={boxPlotShowDataPoints}
              boxPlotShowBoxes={boxPlotShowBoxes}
              boxPlotExcludeOutliers={boxPlotExcludeOutliers}
              onBoxPlotShowDataPointsChange={setBoxPlotShowDataPoints}
              onBoxPlotShowBoxesChange={setBoxPlotShowBoxes}
              onBoxPlotExcludeOutliersChange={setBoxPlotExcludeOutliers}
              controlChartShowUclLclMean={controlChartShowUclLclMean}
              controlChartShowUslLsl={controlChartShowUslLsl}
              controlChartShowMinMax={controlChartShowMinMax}
              controlChartShowCpCpk={controlChartShowCpCpk}
              controlChartShowNelsonRules={controlChartShowNelsonRules}
              controlChartShowInsights={controlChartShowInsights}
              controlChartType={controlChartType}
              controlChartSubgroupSize={controlChartSubgroupSize}
              onControlChartShowUclLclMeanChange={setControlChartShowUclLclMean}
              onControlChartShowUslLslChange={setControlChartShowUslLsl}
              onControlChartShowMinMaxChange={setControlChartShowMinMax}
              onControlChartShowCpCpkChange={setControlChartShowCpCpk}
              onControlChartShowNelsonRulesChange={setControlChartShowNelsonRules}
              onControlChartShowInsightsChange={setControlChartShowInsights}
              onControlChartTypeChange={setControlChartType}
              onControlChartSubgroupSizeChange={setControlChartSubgroupSize}
              distributionChartShowHistogram={distributionChartShowHistogram}
              distributionChartShowUclLclMean={distributionChartShowUclLclMean}
              distributionChartShowUslLsl={distributionChartShowUslLsl}
              distributionChartBins={distributionChartBins}
              distributionChartDataCount={distributionDataCount}
              distributionChartType={distributionChartType}
              distributionChartOrientation={distributionChartOrientation}
              onDistributionChartShowHistogramChange={setDistributionChartShowHistogram}
              onDistributionChartShowUclLclMeanChange={setDistributionChartShowUclLclMean}
              onDistributionChartShowUslLslChange={setDistributionChartShowUslLsl}
              onDistributionChartBinsChange={setDistributionChartBins}
              onDistributionChartTypeChange={setDistributionChartType}
              onDistributionChartOrientationChange={setDistributionChartOrientation}
              showLegend={chartTypeHidesHeatmapLegend(viewChartType) ? undefined : showLegend}
              onShowLegendChange={chartTypeHidesHeatmapLegend(viewChartType) ? undefined : setShowLegend}
              scaleFromZero={scaleFromZero}
              onScaleFromZeroChange={setScaleFromZero}
              enableAxisZoom={
                chartSupportsEnableAxisZoomToggle(viewChartType) ? enableAxisZoom : undefined
              }
              onEnableAxisZoomChange={
                chartSupportsEnableAxisZoomToggle(viewChartType) ? setEnableAxisZoom : undefined
              }
              showDataView={tableView}
              onShowDataViewChange={setTableView}
              realtimeLastNPoints={showRealtimeLiveBadge ? realtimeLastNPoints : undefined}
              onRealtimeLastNPointsChange={
                showRealtimeLiveBadge ? handleRealtimeLastNPointsChange : undefined
              }
              sortColumns={sortColumnsForMenu}
              clientSortArray={clientSortArray}
              onClientSortArrayChange={setClientSortArray}
              onExportCsv={handleExportCsv}
              onExportExcel={handleExportExcel}
              onExportPng={handleExportPng}
              onImportDataset={canImportDataset ? openChartImportPicker : undefined}
              exportRawDataJson={dataset}
              disableExportCsv={!canExportData}
              disableExportExcel={!canExportData}
              disableExportPng={!canExportPng}
              directComponentUrl={directComponentUrl}
              onResetChartView={hasChartViewChanges ? resetChartView : undefined}
              onResetDataZoom={
                !renderFn &&
                !tableView &&
                chartSupportsCategoryAxisDataZoomReset(viewChartType) &&
                !categoryDataZoomAtInitial
                  ? resetCardDataZoom
                  : undefined
              }
              showDateAxisSettingsMenu={showDateAxisSettingsMenu}
              dateCalendarType={dateCalendarType}
              dateHierarchyId={dateHierarchyId}
              onDateCalendarTypeChange={setDateCalendarType}
              onDateHierarchyChange={setDateHierarchyId}
              showNullDateStrategyInDateMenu={showNullDateStrategyInDateMenu}
              nullDateStrategy={nullDateStrategyLocal}
              onNullDateStrategyChange={setNullDateStrategyLocal}
              showTodayLine={showTodayLineLocal}
              onShowTodayLineChange={
                showDateAxisSettingsMenu && chartTypeSupportsShowTodayLine(viewChartType)
                  ? setShowTodayLineLocal
                  : undefined
              }
              showGrowth={showGrowthLocal}
              onShowGrowthChange={
                chartTypeSupportsShowGrowth(viewChartType) && !(viewChartType === 'area' && isHundredPercent)
                  ? setShowGrowthLocal
                  : undefined
              }
              growthMode={growthModeEnabled}
              onGrowthModeChange={
                chartTypeSupportsGrowthMode(viewChartType) ? setGrowthModeEnabled : undefined
              }
              heatmapColorScale={heatmapColorScaleLocal}
              onHeatmapColorScaleChange={setHeatmapColorScaleLocal}
              heatmapViewMode={heatmapViewModeLocal}
              onHeatmapViewModeChange={setHeatmapViewModeLocal}
              calendarHighlightSelect={calendarHighlightSelectLocal}
              onCalendarHighlightSelectChange={setCalendarHighlightSelectLocal}
              calendarViewMode={calendarViewModeLocal}
              onCalendarViewModeChange={handleCalendarViewModeChange}
              mapType={mapTypeLocal}
              onMapTypeChange={setMapTypeLocal}
              mapValueMode={mapValueModeLocal}
              onMapValueModeChange={setMapValueModeLocal}
              treeCategoryLevelCount={treeCategoryLevelCount}
              treeDrillDepth={treeDrillDepth}
              onTreeDrillDepthChange={setTreeDrillDepth}
              trailingContent={
                tileFilterHasConditions(component.filter) ? (
                  <TileFilterIndicator filter={component.filter} columns={tileFilterColumns} />
                ) : undefined
              }
            />
            </div>
            {showChartSkeleton ? (
              <div className={cn(viewChartType === 'trendCard' ? 'shrink-0 w-full' : 'flex-1 min-h-0')}>
                <ChartSkeleton
                  componentType={component.componentType}
                  contentOnly={viewChartType === 'trendCard'}
                  showTargetFooter={trendCardShowTargetFooter}
                  cardRoundnessPx={cardRoundnessPx}
                  fillContainer={isEmbedLayout && viewChartType !== 'trendCard'}
                />
              </div>
            ) : (
              tableView ? (
                <ChartDataViewer dataset={dataViewDataset} tableId={`chart-card-${chartKey}`} className="h-full" />
              ) : (
                <div
                  ref={chartExportRef}
                  className={cn(
                    'min-h-0 min-w-0 w-full',
                    (!isContentSizedChart || viewChartType === 'trendCard') && 'flex-1',
                    viewChartType !== 'trendCard' && !isContentSizedChart && 'pb-1',
                  )}
                  style={isContentSizedChart && viewChartType !== 'trendCard' ? undefined : chartPlotStyle}
                >
                  {renderChart(echartsCardApiRef, 'card')}
                </div>
              )
            )}
            {!showChartSkeleton && !tableView && viewChartType === 'controlChart' && controlChartAnalysis ? (
              <div className="mt-2 max-h-[min(40dvh,20rem)] min-w-0 shrink-0 space-y-2 overflow-x-hidden overflow-y-auto overscroll-contain sm:max-h-none sm:overflow-visible">
                <ControlChartOverallStatusBadge analysis={controlChartAnalysis} />
                {controlChartShowInsights ? <ControlChartOverallInsights analysis={controlChartAnalysis} /> : null}
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>
      {isChartModalOpen ? (
        <ChartModal
          isOpen={isChartModalOpen}
          onClose={() => setIsChartModalOpen(false)}
          onMaximizeChange={setIsChartModalMaximized}
          title={title}
          description={subtitle}
          headerActions={
            <>
              {trendCardModalDrillMenu}
              {trendCardStatsControl}
              {onRefresh ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="bg-transparent hover:bg-transparent dark:hover:bg-transparent p-0 text-slate-500 dark:text-slate-300"
                  onClick={() => onRefresh?.({ optimisticClear: true })}
                  disabled={isLoading || showChartSkeleton}
                  aria-label="Refresh chart"
                >
                  <RefreshCw
                    className={`h-4 w-4${isLoading || showChartSkeleton ? ' animate-spin' : ''}`}
                  />
                </Button>
              ) : null}
              <DashboardChartAiAgentButton
                {...aiButtonCommonProps}
                contextQuery={aiContextQuery}
                dateCalendarType={dateCalendarType}
                dateHierarchyId={showDateAxisSettingsMenu ? dateHierarchyId : undefined}
                showTodayLine={
                  showDateAxisSettingsMenu && chartTypeSupportsShowTodayLine(viewChartType)
                    ? showTodayLineLocal
                    : undefined
                }
                buttonAppearance="ghost"
              />
            </>
          }
        >
          <div className="flex h-full min-h-0 min-w-0 w-full flex-1 flex-col overflow-hidden">
            {showChartSkeleton ? (
              <div className={cn(viewChartType === 'trendCard' ? 'shrink-0 w-full' : 'min-h-0 flex-1')}>
                <ChartSkeleton
                  componentType={viewChartType}
                  contentOnly={viewChartType === 'trendCard'}
                  showTargetFooter={trendCardShowTargetFooter}
                  cardRoundnessPx={cardRoundnessPx}
                />
              </div>
            ) : (
              <>
            {!tableView ? (
              <div className="shrink-0">
              <ChartControlPanel
                chartType={viewChartType}
                currentChartType={viewChartType}
                onChartTypeChange={handleChartTypeChange}
                suppressDrillDownControls={suppressEmbeddedDrillControls}
                showCategoryDrillControls={Boolean(
                  viewChartType !== 'tree' &&
                  axisColumnMappingForDrill &&
                  shouldShowCategoryDrillControls
                )}
                categoryLevelCount={effectiveDrillLevelCount}
                drillDepth={categoryDrillDepth}
                onDrillDepthChange={handleDrillDepthChange}
                categoryColumns={drillColumnsForMenu}
                selectedCategoryColumnIndex={selectedCategoryColumnIndex}
                onCategoryColumnIndexChange={handleCategoryColumnIndexChange}
                categoryDrillPath={isCalendarTimelineView ? undefined : categoryDrillPath}
                nestedRowExpandMode={isCalendarTimelineView}
                paretoCutoffPercent={paretoCutoff}
                paretoFilterOutAfterCutoff={paretoFilterOutAfterCutoff}
                onParetoCutoffPercentChange={setParetoCutoff}
                onParetoFilterOutAfterCutoffChange={setParetoFilterOutAfterCutoff}
                scatterClusterCount={scatterClusterCount}
                scatterRegression={scatterRegression}
                onScatterClusterCountChange={setScatterClusterCount}
                onScatterRegressionChange={setScatterRegression}
                barRacePlaying={barRacePlaying}
                barRaceIntervalMs={barRaceIntervalMs}
                onBarRacePlayingChange={setBarRacePlaying}
                onBarRaceIntervalMsChange={setBarRaceIntervalMs}
                barRaceSeriesStepCount={barRaceYearCount}
                barRaceSeriesStepIndex={barRaceYearIndex}
                onBarRaceSeriesStepIndexChange={setBarRaceYearIndex}
                barRaceCompareCategoryItems={
                  chartTypeSupportsCompareMode(viewChartType) ? barRaceCompareCategoryItems : undefined
                }
                barRaceCompareSelectedIds={
                  chartTypeSupportsCompareMode(viewChartType) ? barRaceCompareSelectedIds : undefined
                }
                onBarRaceCompareSelectedIdsChange={
                  chartTypeSupportsCompareMode(viewChartType) ? setBarRaceCompareSelectedIds : undefined
                }
                barRaceTopN={viewChartType === 'barRace' ? barRaceTopN : undefined}
                onBarRaceTopNChange={viewChartType === 'barRace' ? setBarRaceTopN : undefined}
                isStacked={isStacked}
                isHundredPercent={isHundredPercent}
                onStackedChange={setIsStacked}
                onHundredPercentChange={setIsHundredPercent}
                showDataLabels={showDataLabels}
                onShowDataLabelsChange={setShowDataLabels}
                boxPlotShowDataPoints={boxPlotShowDataPoints}
                boxPlotShowBoxes={boxPlotShowBoxes}
                boxPlotExcludeOutliers={boxPlotExcludeOutliers}
                onBoxPlotShowDataPointsChange={setBoxPlotShowDataPoints}
                onBoxPlotShowBoxesChange={setBoxPlotShowBoxes}
                onBoxPlotExcludeOutliersChange={setBoxPlotExcludeOutliers}
                controlChartShowUclLclMean={controlChartShowUclLclMean}
                controlChartShowUslLsl={controlChartShowUslLsl}
                controlChartShowMinMax={controlChartShowMinMax}
                controlChartShowCpCpk={controlChartShowCpCpk}
                controlChartShowNelsonRules={controlChartShowNelsonRules}
                controlChartShowInsights={controlChartShowInsights}
                controlChartType={controlChartType}
                controlChartSubgroupSize={controlChartSubgroupSize}
                onControlChartShowUclLclMeanChange={setControlChartShowUclLclMean}
                onControlChartShowUslLslChange={setControlChartShowUslLsl}
                onControlChartShowMinMaxChange={setControlChartShowMinMax}
                onControlChartShowCpCpkChange={setControlChartShowCpCpk}
                onControlChartShowNelsonRulesChange={setControlChartShowNelsonRules}
                onControlChartShowInsightsChange={setControlChartShowInsights}
                onControlChartTypeChange={setControlChartType}
                onControlChartSubgroupSizeChange={setControlChartSubgroupSize}
                distributionChartShowHistogram={distributionChartShowHistogram}
                distributionChartShowUclLclMean={distributionChartShowUclLclMean}
                distributionChartShowUslLsl={distributionChartShowUslLsl}
                distributionChartBins={distributionChartBins}
                distributionChartDataCount={distributionDataCount}
                distributionChartType={distributionChartType}
                distributionChartOrientation={distributionChartOrientation}
                onDistributionChartShowHistogramChange={setDistributionChartShowHistogram}
                onDistributionChartShowUclLclMeanChange={setDistributionChartShowUclLclMean}
                onDistributionChartShowUslLslChange={setDistributionChartShowUslLsl}
                onDistributionChartBinsChange={setDistributionChartBins}
                onDistributionChartTypeChange={setDistributionChartType}
                onDistributionChartOrientationChange={setDistributionChartOrientation}
                showLegend={chartTypeHidesHeatmapLegend(viewChartType) ? undefined : showLegend}
                onShowLegendChange={chartTypeHidesHeatmapLegend(viewChartType) ? undefined : setShowLegend}
                scaleFromZero={scaleFromZero}
                onScaleFromZeroChange={setScaleFromZero}
                enableAxisZoom={
                  chartSupportsEnableAxisZoomToggle(viewChartType) ? enableAxisZoom : undefined
                }
                onEnableAxisZoomChange={
                  chartSupportsEnableAxisZoomToggle(viewChartType) ? setEnableAxisZoom : undefined
                }
                showDataView={tableView}
                onShowDataViewChange={setTableView}
                realtimeLastNPoints={showRealtimeLiveBadge ? realtimeLastNPoints : undefined}
                onRealtimeLastNPointsChange={
                  showRealtimeLiveBadge ? handleRealtimeLastNPointsChange : undefined
                }
                sortColumns={sortColumnsForMenu}
                clientSortArray={clientSortArray}
                onClientSortArrayChange={setClientSortArray}
                onExportCsv={handleExportCsv}
                onExportExcel={handleExportExcel}
                onExportPng={handleExportPng}
                onImportDataset={canImportDataset ? openChartImportPicker : undefined}
                exportRawDataJson={dataset}
                disableExportCsv={!canExportData}
                disableExportExcel={!canExportData}
                disableExportPng={!canExportPng}
                directComponentUrl={directComponentUrl}
                onResetChartView={hasChartViewChanges ? resetChartView : undefined}
                onResetDataZoom={
                  !renderFn &&
                  !tableView &&
                  chartSupportsCategoryAxisDataZoomReset(viewChartType) &&
                  !categoryDataZoomAtInitialModal
                    ? resetModalDataZoom
                    : undefined
                }
                showDateAxisSettingsMenu={showDateAxisSettingsMenu}
                dateCalendarType={dateCalendarType}
                dateHierarchyId={dateHierarchyId}
                onDateCalendarTypeChange={setDateCalendarType}
                onDateHierarchyChange={setDateHierarchyId}
                showNullDateStrategyInDateMenu={showNullDateStrategyInDateMenu}
                nullDateStrategy={nullDateStrategyLocal}
                onNullDateStrategyChange={setNullDateStrategyLocal}
                showTodayLine={showTodayLineLocal}
                onShowTodayLineChange={
                  showDateAxisSettingsMenu && chartTypeSupportsShowTodayLine(viewChartType)
                    ? setShowTodayLineLocal
                    : undefined
                }
                showGrowth={showGrowthLocal}
                onShowGrowthChange={
                  chartTypeSupportsShowGrowth(viewChartType) && !(viewChartType === 'area' && isHundredPercent)
                    ? setShowGrowthLocal
                    : undefined
                }
                growthMode={growthModeEnabled}
                onGrowthModeChange={
                  chartTypeSupportsGrowthMode(viewChartType) ? setGrowthModeEnabled : undefined
                }
                heatmapColorScale={heatmapColorScaleLocal}
                onHeatmapColorScaleChange={setHeatmapColorScaleLocal}
                heatmapViewMode={heatmapViewModeLocal}
                onHeatmapViewModeChange={setHeatmapViewModeLocal}
                calendarHighlightSelect={calendarHighlightSelectLocal}
                onCalendarHighlightSelectChange={setCalendarHighlightSelectLocal}
                calendarViewMode={calendarViewModeLocal}
                onCalendarViewModeChange={handleCalendarViewModeChange}
                mapType={mapTypeLocal}
                onMapTypeChange={setMapTypeLocal}
                mapValueMode={mapValueModeLocal}
                onMapValueModeChange={setMapValueModeLocal}
                treeCategoryLevelCount={treeCategoryLevelCount}
                treeDrillDepth={treeDrillDepth}
                onTreeDrillDepthChange={setTreeDrillDepth}
                trailingContent={
                  tileFilterHasConditions(component.filter) ? (
                    <TileFilterIndicator filter={component.filter} columns={tileFilterColumns} />
                  ) : undefined
                }
              />
              </div>
            ) : null}
            {tableView ? (
              <ChartDataViewer dataset={dataViewDataset} tableId={`chart-modal-${chartKey}`} className="min-h-0 flex-1" />
            ) : viewChartType === 'trendCard' && isChartModalMaximized ? (
              <div className="box-border flex h-full min-h-0 w-full flex-1 flex-col items-center justify-center overflow-hidden p-4 sm:p-6 md:p-8">
                <div
                  className={cn(
                    'relative flex h-full max-h-[min(44rem,92vh)] w-full max-w-6xl min-h-[20rem] flex-col overflow-hidden',
                    DASHBOARD_BENTO_TILE_CLASS,
                  )}
                  style={{ borderRadius: cardRoundnessPx ?? 28 }}
                >
                  {trendCardDecorTone ? (
                    <TrendCardDecorBg tone={trendCardDecorTone} rtl={false} />
                  ) : null}
                  <div className="relative z-10 flex h-full min-h-0 flex-1 flex-col overflow-hidden">
                    {renderChart(echartsModalApiRef, 'modal')}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex min-h-0 min-w-0 w-full flex-1 flex-col gap-2 overflow-hidden">
                <div className="flex min-h-0 min-w-0 w-full flex-1 flex-col">
                  {renderChart(echartsModalApiRef, 'modal')}
                </div>
                {viewChartType === 'controlChart' && controlChartAnalysis ? (
                  <div className="max-h-[min(38dvh,22rem)] min-w-0 shrink-0 space-y-2 overflow-x-hidden overflow-y-auto overscroll-contain px-1 pb-1 sm:max-h-[min(42%,28rem)]">
                    <ControlChartOverallStatusBadge analysis={controlChartAnalysis} />
                    {controlChartShowInsights ? (
                      <ControlChartOverallInsights analysis={controlChartAnalysis} />
                    ) : null}
                  </div>
                ) : null}
              </div>
            )}
              </>
            )}
          </div>
        </ChartModal>
      ) : null}
    </ChartRoot>
  );
};