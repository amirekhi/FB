'use client';

import React, { useEffect, useRef } from 'react';
import { DrillDownControls } from '@/gradian-ui/analytics/charts/shared/components/DrillDownControls';
import { ParetoControlPanel } from '@/gradian-ui/analytics/charts/pareto/components/ParetoControlPanel';
import { ScatterControlPanel } from '@/gradian-ui/analytics/charts/scatter/components/ScatterControlPanel';
import { Scatter3DControlPanel } from '@/gradian-ui/analytics/charts/scatter3d/components/Scatter3DControlPanel';
import { BoxPlotControlPanel } from '@/gradian-ui/analytics/charts/boxplot/components/BoxPlotControlPanel';
import { BarRaceControlPanel } from '@/gradian-ui/analytics/charts/bar-race';
import { HeatmapControlPanel } from '@/gradian-ui/analytics/charts/heatmap/components/HeatmapControlPanel';
import {
  chartTypeSupportsHeatmapViewMode,
  chartTypeUsesHeatmapColorScale,
} from '@/gradian-ui/analytics/charts/heatmap/utils/heatmap-view-mode';
import { MapControlPanel } from '@/gradian-ui/analytics/charts/globe-map/components/MapControlPanel';
import { ControlChartControlPanel } from '@/gradian-ui/analytics/charts/controlchart';
import { DistributionChartControlPanel } from '@/gradian-ui/analytics/charts/distributionchart';
import type { DashboardChartComponentType } from '@/gradian-ui/data-display/types/dashboard-schema';
import type { DashboardSortConfig } from '@/gradian-ui/data-display/types/dashboard-schema';
import type { ControlChartType } from '@/gradian-ui/data-display/types/dashboard-schema';
import type { ScatterRegressionMode } from '@/gradian-ui/analytics/charts/scatter/types/scatter-regression-mode';
import type {
  DistributionOrientation,
  SupportedDistributionId,
} from '@/gradian-ui/analytics/charts/distributionchart/types';
import type { SemanticColumnDataType } from '@/gradian-ui/analytics/semantic-model/types/semantic-data-model';
import type {
  CalendarHighlightSelect,
  CalendarViewMode,
  DashboardDateCalendarType,
  HeatmapColorScale,
  HeatmapViewMode,
  MapType,
  MapValueMode,
} from '@/gradian-ui/data-display/types/dashboard-schema';
import type { NullDateStrategy } from '@/gradian-ui/analytics/charts/shared/utils/chart-date-utils';
import { getChartColumnMappingFamilyId } from '@/gradian-ui/analytics/charts/shared/column-mapping/chart-column-role-registry';
import { chartTypeSupportsShowTodayLine } from '@/gradian-ui/analytics/charts/shared/utils/chart-show-today-line';
import { chartTypeSupportsCompareMode } from '@/gradian-ui/analytics/charts/shared/utils/chart-compare-mode';
import { ChartCompareControls } from '@/gradian-ui/analytics/charts/shared/components/ChartCompareControls';
import type { TrendCardChartMode } from '@/gradian-ui/analytics/charts/trend-card/types';
import { cn } from '@/gradian-ui/shared/utils';
import { getDefaultLanguage, isRTL } from '@/gradian-ui/shared/utils/language-utils';
import { useLanguageStore } from '@/stores/language.store';

/**
 * Map trackpad / mouse wheel onto horizontal scroll (including vertical two-finger
 * gestures when the strip can still scroll). Uses a non-passive listener so
 * preventDefault can stop the parent page from swallowing the gesture.
 * Uses `scrollBy` so LTR and RTL scroll containers stay consistent.
 */
function useHorizontalToolbarScroll(ref: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let touchStartX = 0;
    let touchStartY = 0;

    const onWheel = (event: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 1) return;

      const delta =
        Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (delta === 0) return;

      const prev = el.scrollLeft;
      el.scrollBy({ left: delta });
      if (el.scrollLeft === prev) return;

      event.preventDefault();
      event.stopPropagation();
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
    };

    // Keep horizontal pans on this strip so parent vertical scrollers don't steal them.
    const onTouchMove = (event: TouchEvent) => {
      if (el.scrollWidth <= el.clientWidth + 1) return;
      if (event.touches.length !== 1) return;
      const dx = Math.abs(event.touches[0].clientX - touchStartX);
      const dy = Math.abs(event.touches[0].clientY - touchStartY);
      if (dx > dy && dx > 6) {
        event.stopPropagation();
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: true });
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
    };
  }, [ref]);
}

export type ChartControlPanelProps = {
  chartType?: DashboardChartComponentType;
  currentChartType?: DashboardChartComponentType;
  onChartTypeChange?: (chartType: DashboardChartComponentType) => void;
  sortColumns?: Array<{ id: string; label: string }>;
  clientSortArray?: DashboardSortConfig[];
  onClientSortArrayChange?: (next: DashboardSortConfig[]) => void;
  onResetChartView?: () => void;
  onResetDataZoom?: () => void;
  showCategoryDrillControls: boolean;
  categoryLevelCount: number;
  drillDepth: number;
  onDrillDepthChange: (depth: number) => void;
  categoryColumns: Array<{ id: string; label?: string; dataType?: SemanticColumnDataType }>;
  selectedCategoryColumnIndex?: number;
  onCategoryColumnIndexChange: (index: number | undefined) => void;
  categoryDrillPath?: string[];
  nestedRowExpandMode?: boolean;
  paretoCutoffPercent?: number;
  paretoFilterOutAfterCutoff?: boolean;
  onParetoCutoffPercentChange?: (value: number) => void;
  onParetoFilterOutAfterCutoffChange?: (value: boolean) => void;
  scatterClusterCount?: number;
  scatterRegression?: ScatterRegressionMode;
  onScatterClusterCountChange?: (value: number) => void;
  onScatterRegressionChange?: (value: ScatterRegressionMode) => void;
  barRacePlaying?: boolean;
  barRaceIntervalMs?: number;
  onBarRacePlayingChange?: (playing: boolean) => void;
  onBarRaceIntervalMsChange?: (ms: number) => void;
  barRaceSeriesStepCount?: number;
  barRaceSeriesStepIndex?: number;
  onBarRaceSeriesStepIndexChange?: (index: number) => void;
  barRaceCompareCategoryItems?: Array<{ id: string; label: string }>;
  barRaceCompareSelectedIds?: string[];
  onBarRaceCompareSelectedIdsChange?: (ids: string[]) => void;
  barRaceTopN?: number;
  onBarRaceTopNChange?: (n: number) => void;
  isStacked?: boolean;
  isHundredPercent?: boolean;
  onStackedChange?: (value: boolean) => void;
  onHundredPercentChange?: (value: boolean) => void;
  showDataLabels?: boolean;
  onShowDataLabelsChange?: (value: boolean) => void;
  showLegend?: boolean;
  onShowLegendChange?: (value: boolean) => void;
  scaleFromZero?: boolean;
  onScaleFromZeroChange?: (value: boolean) => void;
  enableAxisZoom?: boolean;
  onEnableAxisZoomChange?: (value: boolean) => void;
  showDataView?: boolean;
  onShowDataViewChange?: (value: boolean) => void;
  realtimeLastNPoints?: number;
  onRealtimeLastNPointsChange?: (value: number) => void;
  normalizeData?: boolean;
  onNormalizeDataChange?: (value: boolean) => void;
  onExportCsv?: () => void;
  onExportExcel?: () => void;
  onExportPng?: () => void;
  /** CSV/Excel picker. The panel does not read the file; the tile owns session state. */
  onImportDataset?: () => void;
  exportRawDataJson?: unknown;
  disableExportCsv?: boolean;
  disableExportExcel?: boolean;
  disableExportPng?: boolean;
  directComponentUrl?: string;
  trailingContent?: React.ReactNode;
  className?: string;
  /** When true, drill/settings toolbar is rendered elsewhere (e.g. trend card chart column). */
  suppressDrillDownControls?: boolean;
  /** Tree chart: hierarchy drill (up / down / down all); shown when tree has more than one level. */
  treeCategoryLevelCount?: number;
  treeDrillDepth?: number;
  onTreeDrillDepthChange?: (depth: number) => void;
  /** Category axis is date/datetime: Chart Setting → Date settings submenu. */
  showDateAxisSettingsMenu?: boolean;
  dateCalendarType?: DashboardDateCalendarType;
  dateHierarchyId?: string;
  onDateCalendarTypeChange?: (next: DashboardDateCalendarType) => void;
  onDateHierarchyChange?: (next: string) => void;
  showNullDateStrategyInDateMenu?: boolean;
  nullDateStrategy?: NullDateStrategy | null;
  onNullDateStrategyChange?: (next: NullDateStrategy | null) => void;
  /** Date category axis: vertical line at "today" (when chart type supports it). */
  showTodayLine?: boolean;
  onShowTodayLineChange?: (value: boolean) => void;
  /** Line / area: period-over-period growth % on a secondary axis. */
  showGrowth?: boolean;
  onShowGrowthChange?: (value: boolean) => void;
  /** Line / area / bar: growth comparison between two clicked markers. */
  growthMode?: boolean;
  onGrowthModeChange?: (value: boolean) => void;
  /** Trend card sparkline mode (line vs bar), shown under Chart Type in drill menu. */
  trendMiniChartMode?: TrendCardChartMode;
  onTrendMiniChartModeChange?: (mode: TrendCardChartMode) => void;
  heatmapColorScale?: HeatmapColorScale;
  onHeatmapColorScaleChange?: (next: HeatmapColorScale) => void;
  heatmapViewMode?: HeatmapViewMode;
  onHeatmapViewModeChange?: (next: HeatmapViewMode) => void;
  calendarHighlightSelect?: CalendarHighlightSelect;
  onCalendarHighlightSelectChange?: (next: CalendarHighlightSelect) => void;
  calendarViewMode?: CalendarViewMode;
  onCalendarViewModeChange?: (next: CalendarViewMode) => void;
  mapType?: MapType;
  onMapTypeChange?: (next: MapType) => void;
  mapValueMode?: MapValueMode;
  onMapValueModeChange?: (next: MapValueMode) => void;
  boxPlotShowDataPoints?: boolean;
  boxPlotShowBoxes?: boolean;
  boxPlotExcludeOutliers?: boolean;
  onBoxPlotShowDataPointsChange?: (value: boolean) => void;
  onBoxPlotShowBoxesChange?: (value: boolean) => void;
  onBoxPlotExcludeOutliersChange?: (value: boolean) => void;
  controlChartShowUclLclMean?: boolean;
  controlChartShowUslLsl?: boolean;
  controlChartShowMinMax?: boolean;
  controlChartShowCpCpk?: boolean;
  controlChartShowNelsonRules?: boolean;
  controlChartShowInsights?: boolean;
  controlChartType?: ControlChartType;
  controlChartSubgroupSize?: number;
  onControlChartShowUclLclMeanChange?: (value: boolean) => void;
  onControlChartShowUslLslChange?: (value: boolean) => void;
  onControlChartShowMinMaxChange?: (value: boolean) => void;
  onControlChartShowCpCpkChange?: (value: boolean) => void;
  onControlChartShowNelsonRulesChange?: (value: boolean) => void;
  onControlChartShowInsightsChange?: (value: boolean) => void;
  onControlChartTypeChange?: (value: ControlChartType) => void;
  onControlChartSubgroupSizeChange?: (value: number) => void;
  distributionChartShowHistogram?: boolean;
  distributionChartShowUclLclMean?: boolean;
  distributionChartShowUslLsl?: boolean;
  distributionChartBins?: number;
  distributionChartDataCount?: number;
  distributionChartType?: SupportedDistributionId;
  distributionChartOrientation?: DistributionOrientation;
  onDistributionChartShowHistogramChange?: (value: boolean) => void;
  onDistributionChartShowUclLclMeanChange?: (value: boolean) => void;
  onDistributionChartShowUslLslChange?: (value: boolean) => void;
  onDistributionChartBinsChange?: (value: number) => void;
  onDistributionChartTypeChange?: (value: SupportedDistributionId) => void;
  onDistributionChartOrientationChange?: (value: DistributionOrientation) => void;
};

export type ChartDrillDownControlsProps = Pick<
  ChartControlPanelProps,
  | 'showCategoryDrillControls'
  | 'currentChartType'
  | 'onChartTypeChange'
  | 'sortColumns'
  | 'clientSortArray'
  | 'onClientSortArrayChange'
  | 'onResetChartView'
  | 'onResetDataZoom'
  | 'categoryLevelCount'
  | 'drillDepth'
  | 'onDrillDepthChange'
  | 'categoryColumns'
  | 'selectedCategoryColumnIndex'
  | 'onCategoryColumnIndexChange'
  | 'categoryDrillPath'
  | 'nestedRowExpandMode'
  | 'isStacked'
  | 'isHundredPercent'
  | 'onStackedChange'
  | 'onHundredPercentChange'
  | 'showDataLabels'
  | 'onShowDataLabelsChange'
  | 'showLegend'
  | 'onShowLegendChange'
  | 'scaleFromZero'
  | 'onScaleFromZeroChange'
  | 'enableAxisZoom'
  | 'onEnableAxisZoomChange'
  | 'showDataView'
  | 'onShowDataViewChange'
  | 'realtimeLastNPoints'
  | 'onRealtimeLastNPointsChange'
  | 'normalizeData'
  | 'onNormalizeDataChange'
  | 'onExportCsv'
  | 'onExportExcel'
  | 'onExportPng'
  | 'onImportDataset'
  | 'exportRawDataJson'
  | 'disableExportCsv'
  | 'disableExportExcel'
  | 'disableExportPng'
  | 'directComponentUrl'
  | 'showDateAxisSettingsMenu'
  | 'dateCalendarType'
  | 'dateHierarchyId'
  | 'onDateCalendarTypeChange'
  | 'onDateHierarchyChange'
  | 'showNullDateStrategyInDateMenu'
  | 'nullDateStrategy'
  | 'onNullDateStrategyChange'
  | 'showTodayLine'
  | 'onShowTodayLineChange'
  | 'showGrowth'
  | 'onShowGrowthChange'
  | 'growthMode'
  | 'onGrowthModeChange'
  | 'chartType'
  | 'trendMiniChartMode'
  | 'onTrendMiniChartModeChange'
> & {
  className?: string;
  compact?: boolean;
};

/** Drill-down + chart settings toolbar (shared by dashboard control strip and trend card chart column). */
export function ChartDrillDownControls({
  showCategoryDrillControls,
  chartType,
  currentChartType,
  onChartTypeChange,
  sortColumns,
  clientSortArray,
  onClientSortArrayChange,
  onResetChartView,
  onResetDataZoom,
  categoryLevelCount,
  drillDepth,
  onDrillDepthChange,
  categoryColumns,
  selectedCategoryColumnIndex,
  onCategoryColumnIndexChange,
  categoryDrillPath,
  nestedRowExpandMode,
  isStacked,
  isHundredPercent,
  onStackedChange,
  onHundredPercentChange,
  showDataLabels,
  onShowDataLabelsChange,
  showLegend,
  onShowLegendChange,
  scaleFromZero,
  onScaleFromZeroChange,
  enableAxisZoom,
  onEnableAxisZoomChange,
  showDataView,
  onShowDataViewChange,
  realtimeLastNPoints,
  onRealtimeLastNPointsChange,
  normalizeData,
  onNormalizeDataChange,
  onExportCsv,
  onExportExcel,
  onExportPng,
  onImportDataset,
  exportRawDataJson,
  disableExportCsv,
  disableExportExcel,
  disableExportPng,
  directComponentUrl,
  showDateAxisSettingsMenu = false,
  dateCalendarType = 'gregorian',
  dateHierarchyId = 'date',
  onDateCalendarTypeChange,
  onDateHierarchyChange,
  showNullDateStrategyInDateMenu = false,
  nullDateStrategy = null,
  onNullDateStrategyChange,
  showTodayLine = false,
  onShowTodayLineChange,
  showGrowth = false,
  onShowGrowthChange,
  growthMode = false,
  onGrowthModeChange,
  trendMiniChartMode,
  onTrendMiniChartModeChange,
  className,
  compact = false,
}: ChartDrillDownControlsProps) {
  const columnMappingFamily =
    chartType != null ? getChartColumnMappingFamilyId(chartType) : 'none';
  const isGraphLinkFamily = columnMappingFamily === 'graphLink';
  const isAxisFamilyChart = columnMappingFamily === 'axis';
  const showChartSettingsButton =
    typeof onChartTypeChange === 'function' ||
    (chartType === 'trendCard' && typeof onTrendMiniChartModeChange === 'function') ||
    (!isGraphLinkFamily && Boolean(sortColumns && clientSortArray && onClientSortArrayChange)) ||
    typeof onResetChartView === 'function' ||
    (isAxisFamilyChart && (categoryColumns?.length ?? 0) > 0) ||
    typeof onShowDataLabelsChange === 'function' ||
    typeof onShowLegendChange === 'function' ||
    typeof onScaleFromZeroChange === 'function' ||
    typeof onShowGrowthChange === 'function' ||
    typeof onEnableAxisZoomChange === 'function' ||
    typeof onShowDataViewChange === 'function' ||
    (chartType === 'covarianceMatrix' && typeof onNormalizeDataChange === 'function') ||
    (showDateAxisSettingsMenu &&
      typeof onDateCalendarTypeChange === 'function' &&
      typeof onDateHierarchyChange === 'function' &&
      (!showNullDateStrategyInDateMenu || typeof onNullDateStrategyChange === 'function') &&
      (!chartTypeSupportsShowTodayLine(chartType) || typeof onShowTodayLineChange === 'function'));
  const supportsStackingToggles =
    chartType === 'bar' || chartType === 'horizontalBar' || chartType === 'area';
  const showStackingControls =
    supportsStackingToggles &&
    typeof isStacked === 'boolean' &&
    typeof isHundredPercent === 'boolean' &&
    typeof onStackedChange === 'function' &&
    typeof onHundredPercentChange === 'function';
  const showDrillDownAndSettings = showCategoryDrillControls || showChartSettingsButton;

  if (!showDrillDownAndSettings) return null;

  const effectiveCompact = compact || !showCategoryDrillControls;

  return (
    <DrillDownControls
      drillDepth={drillDepth}
      onDrillDepthChange={onDrillDepthChange}
      categoryLevelCount={showCategoryDrillControls ? categoryLevelCount : 1}
      categoryColumns={showCategoryDrillControls ? categoryColumns : undefined}
      selectedCategoryColumnIndex={
        showCategoryDrillControls ? selectedCategoryColumnIndex : undefined
      }
      onCategoryColumnIndexChange={
        showCategoryDrillControls ? onCategoryColumnIndexChange : undefined
      }
      categoryDrillPath={showCategoryDrillControls ? categoryDrillPath : undefined}
      nestedRowExpandMode={nestedRowExpandMode}
      chartType={currentChartType}
      onChartTypeChange={onChartTypeChange}
      sortColumns={sortColumns}
      clientSortArray={clientSortArray}
      onClientSortArrayChange={onClientSortArrayChange}
      onResetChartView={onResetChartView}
      onResetDataZoom={onResetDataZoom}
      isStacked={showStackingControls ? isStacked : undefined}
      isHundredPercent={showStackingControls ? isHundredPercent : undefined}
      onStackedChange={showStackingControls ? onStackedChange : undefined}
      onHundredPercentChange={showStackingControls ? onHundredPercentChange : undefined}
      showDataLabels={showDataLabels}
      onShowDataLabelsChange={onShowDataLabelsChange}
      showLegend={showLegend}
      onShowLegendChange={onShowLegendChange}
      scaleFromZero={scaleFromZero}
      onScaleFromZeroChange={onScaleFromZeroChange}
      enableAxisZoom={enableAxisZoom}
      onEnableAxisZoomChange={onEnableAxisZoomChange}
      showDataView={showDataView}
      onShowDataViewChange={onShowDataViewChange}
      realtimeLastNPoints={realtimeLastNPoints}
      onRealtimeLastNPointsChange={onRealtimeLastNPointsChange}
      normalizeData={normalizeData}
      onNormalizeDataChange={onNormalizeDataChange}
      onExportCsv={onExportCsv}
      onExportExcel={onExportExcel}
      onExportPng={onExportPng}
      onImportDataset={onImportDataset}
      exportRawDataJson={exportRawDataJson}
      disableExportCsv={disableExportCsv}
      disableExportExcel={disableExportExcel}
      disableExportPng={disableExportPng}
      directComponentUrl={directComponentUrl}
      showDateAxisSettingsMenu={showDateAxisSettingsMenu}
      dateCalendarType={dateCalendarType}
      dateHierarchyId={dateHierarchyId}
      onDateCalendarTypeChange={onDateCalendarTypeChange}
      onDateHierarchyChange={onDateHierarchyChange}
      showNullDateStrategyInDateMenu={showNullDateStrategyInDateMenu}
      nullDateStrategy={nullDateStrategy}
      onNullDateStrategyChange={onNullDateStrategyChange}
      showTodayLine={showTodayLine}
      onShowTodayLineChange={onShowTodayLineChange}
      showGrowth={showGrowth}
      onShowGrowthChange={onShowGrowthChange}
      growthMode={growthMode}
      onGrowthModeChange={onGrowthModeChange}
      trendMiniChartMode={trendMiniChartMode}
      onTrendMiniChartModeChange={onTrendMiniChartModeChange}
      compact={effectiveCompact}
      className={cn('static shrink-0', className)}
    />
  );
}

export function ChartControlPanel({
  showCategoryDrillControls,
  chartType,
  currentChartType,
  onChartTypeChange,
  sortColumns,
  clientSortArray,
  onClientSortArrayChange,
  onResetChartView,
  onResetDataZoom,
  categoryLevelCount,
  drillDepth,
  onDrillDepthChange,
  categoryColumns,
  selectedCategoryColumnIndex,
  onCategoryColumnIndexChange,
  categoryDrillPath,
  nestedRowExpandMode,
  paretoCutoffPercent,
  paretoFilterOutAfterCutoff,
  onParetoCutoffPercentChange,
  onParetoFilterOutAfterCutoffChange,
  scatterClusterCount,
  scatterRegression,
  onScatterClusterCountChange,
  onScatterRegressionChange,
  barRacePlaying,
  barRaceIntervalMs,
  onBarRacePlayingChange,
  onBarRaceIntervalMsChange,
  barRaceSeriesStepCount,
  barRaceSeriesStepIndex,
  onBarRaceSeriesStepIndexChange,
  barRaceCompareCategoryItems,
  barRaceCompareSelectedIds,
  onBarRaceCompareSelectedIdsChange,
  barRaceTopN,
  onBarRaceTopNChange,
  isStacked,
  isHundredPercent,
  onStackedChange,
  onHundredPercentChange,
  showDataLabels,
  onShowDataLabelsChange,
  showLegend,
  onShowLegendChange,
  scaleFromZero,
  onScaleFromZeroChange,
  enableAxisZoom,
  onEnableAxisZoomChange,
  showDataView,
  onShowDataViewChange,
  realtimeLastNPoints,
  onRealtimeLastNPointsChange,
  normalizeData,
  onNormalizeDataChange,
  onExportCsv,
  onExportExcel,
  onExportPng,
  onImportDataset,
  exportRawDataJson,
  disableExportCsv,
  disableExportExcel,
  disableExportPng,
  directComponentUrl,
  trailingContent,
  className,
  suppressDrillDownControls = false,
  treeCategoryLevelCount = 0,
  treeDrillDepth,
  onTreeDrillDepthChange,
  showDateAxisSettingsMenu = false,
  dateCalendarType = 'gregorian',
  dateHierarchyId = 'date',
  onDateCalendarTypeChange,
  onDateHierarchyChange,
  showNullDateStrategyInDateMenu = false,
  nullDateStrategy = null,
  onNullDateStrategyChange,
  showTodayLine = false,
  onShowTodayLineChange,
  showGrowth = false,
  onShowGrowthChange,
  growthMode = false,
  onGrowthModeChange,
  trendMiniChartMode,
  onTrendMiniChartModeChange,
  heatmapColorScale,
  onHeatmapColorScaleChange,
  heatmapViewMode,
  onHeatmapViewModeChange,
  calendarHighlightSelect,
  onCalendarHighlightSelectChange,
  calendarViewMode,
  onCalendarViewModeChange,
  mapType,
  onMapTypeChange,
  mapValueMode,
  onMapValueModeChange,
  boxPlotShowDataPoints,
  boxPlotShowBoxes,
  boxPlotExcludeOutliers,
  onBoxPlotShowDataPointsChange,
  onBoxPlotShowBoxesChange,
  onBoxPlotExcludeOutliersChange,
  controlChartShowUclLclMean,
  controlChartShowUslLsl,
  controlChartShowMinMax,
  controlChartShowCpCpk,
  controlChartShowNelsonRules,
  controlChartShowInsights,
  controlChartType,
  controlChartSubgroupSize,
  onControlChartShowUclLclMeanChange,
  onControlChartShowUslLslChange,
  onControlChartShowMinMaxChange,
  onControlChartShowCpCpkChange,
  onControlChartShowNelsonRulesChange,
  onControlChartShowInsightsChange,
  onControlChartTypeChange,
  onControlChartSubgroupSizeChange,
  distributionChartShowHistogram,
  distributionChartShowUclLclMean,
  distributionChartShowUslLsl,
  distributionChartBins,
  distributionChartDataCount,
  distributionChartType,
  distributionChartOrientation,
  onDistributionChartShowHistogramChange,
  onDistributionChartShowUclLclMeanChange,
  onDistributionChartShowUslLslChange,
  onDistributionChartBinsChange,
  onDistributionChartTypeChange,
  onDistributionChartOrientationChange,
}: ChartControlPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  useHorizontalToolbarScroll(scrollRef);
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const rtl = isRTL(language);
  const toolbarDir = rtl ? 'rtl' : 'ltr';

  const isGraphLinkFamily =
    chartType != null && getChartColumnMappingFamilyId(chartType) === 'graphLink';
  const showParetoControls =
    chartType === 'pareto' &&
    typeof paretoCutoffPercent === 'number' &&
    typeof paretoFilterOutAfterCutoff === 'boolean' &&
    typeof onParetoCutoffPercentChange === 'function' &&
    typeof onParetoFilterOutAfterCutoffChange === 'function';
  const showScatterControls =
    (chartType === 'scatter' || chartType === 'quadrant') &&
    typeof scatterClusterCount === 'number' &&
    typeof scatterRegression === 'string' &&
    typeof onScatterClusterCountChange === 'function' &&
    typeof onScatterRegressionChange === 'function';
  const showScatter3DControls =
    chartType === '3dScatter' &&
    typeof scatterClusterCount === 'number' &&
    typeof onScatterClusterCountChange === 'function';
  const showBarRaceControls =
    chartType === 'barRace' &&
    typeof barRacePlaying === 'boolean' &&
    typeof barRaceIntervalMs === 'number' &&
    typeof onBarRacePlayingChange === 'function' &&
    typeof onBarRaceIntervalMsChange === 'function' &&
    typeof barRaceSeriesStepCount === 'number' &&
    typeof barRaceSeriesStepIndex === 'number' &&
    typeof onBarRaceSeriesStepIndexChange === 'function';
  /** Compare for parallel / ranking / radar / box / quadrant / network (bar race keeps Compare inside its panel). */
  const showStandaloneCompareControls =
    chartTypeSupportsCompareMode(chartType) &&
    chartType !== 'barRace' &&
    (barRaceCompareCategoryItems?.length ?? 0) > 0 &&
    typeof onBarRaceCompareSelectedIdsChange === 'function';
  const showBoxPlotControls =
    chartType === 'boxPlot' &&
    typeof boxPlotShowDataPoints === 'boolean' &&
    typeof boxPlotShowBoxes === 'boolean' &&
    typeof boxPlotExcludeOutliers === 'boolean' &&
    typeof onBoxPlotShowDataPointsChange === 'function' &&
    typeof onBoxPlotShowBoxesChange === 'function' &&
    typeof onBoxPlotExcludeOutliersChange === 'function';
  const showHeatmapFamilyControls =
    Boolean(chartType) &&
    (chartTypeUsesHeatmapColorScale(chartType!) || chartTypeSupportsHeatmapViewMode(chartType!)) &&
    ((chartTypeUsesHeatmapColorScale(chartType!) &&
      heatmapColorScale != null &&
      typeof onHeatmapColorScaleChange === 'function') ||
      (chartTypeSupportsHeatmapViewMode(chartType!) &&
        heatmapViewMode != null &&
        typeof onHeatmapViewModeChange === 'function'));
  const showMapControls =
    chartType === 'globeMap' &&
    typeof mapType === 'string' &&
    typeof mapValueMode === 'string' &&
    typeof onMapTypeChange === 'function' &&
    typeof onMapValueModeChange === 'function' &&
    heatmapColorScale != null &&
    typeof onHeatmapColorScaleChange === 'function';
  const showControlChartControls =
    chartType === 'controlChart' &&
    typeof controlChartShowUclLclMean === 'boolean' &&
    typeof controlChartShowUslLsl === 'boolean' &&
    typeof controlChartShowMinMax === 'boolean' &&
    typeof controlChartShowCpCpk === 'boolean' &&
    typeof controlChartShowNelsonRules === 'boolean' &&
    typeof controlChartShowInsights === 'boolean' &&
    typeof controlChartType === 'string' &&
    typeof controlChartSubgroupSize === 'number' &&
    typeof onControlChartShowUclLclMeanChange === 'function' &&
    typeof onControlChartShowUslLslChange === 'function' &&
    typeof onControlChartShowMinMaxChange === 'function' &&
    typeof onControlChartShowCpCpkChange === 'function' &&
    typeof onControlChartShowNelsonRulesChange === 'function' &&
    typeof onControlChartShowInsightsChange === 'function' &&
    typeof onControlChartTypeChange === 'function' &&
    typeof onControlChartSubgroupSizeChange === 'function';
  const showDistributionChartControls =
    chartType === 'distributionChart' &&
    typeof distributionChartShowHistogram === 'boolean' &&
    typeof distributionChartShowUclLclMean === 'boolean' &&
    typeof distributionChartShowUslLsl === 'boolean' &&
    typeof distributionChartBins === 'number' &&
    typeof distributionChartDataCount === 'number' &&
    typeof distributionChartType === 'string' &&
    typeof distributionChartOrientation === 'string' &&
    typeof onDistributionChartShowHistogramChange === 'function' &&
    typeof onDistributionChartShowUclLclMeanChange === 'function' &&
    typeof onDistributionChartShowUslLslChange === 'function' &&
    typeof onDistributionChartBinsChange === 'function' &&
    typeof onDistributionChartTypeChange === 'function' &&
    typeof onDistributionChartOrientationChange === 'function';
  const showChartSettingsButton =
    typeof onChartTypeChange === 'function' ||
      (chartType === 'trendCard' && typeof onTrendMiniChartModeChange === 'function') ||
      (!isGraphLinkFamily && Boolean(sortColumns && clientSortArray && onClientSortArrayChange)) ||
      typeof onResetChartView === 'function' ||
      (!isGraphLinkFamily && (categoryColumns?.length ?? 0) > 0) ||
      typeof onShowDataLabelsChange === 'function' ||
      typeof onShowLegendChange === 'function' ||
      typeof onScaleFromZeroChange === 'function' ||
      typeof onEnableAxisZoomChange === 'function' ||
      typeof onShowDataViewChange === 'function' ||
      (chartType === 'covarianceMatrix' && typeof onNormalizeDataChange === 'function') ||
      (showDateAxisSettingsMenu &&
        typeof onDateCalendarTypeChange === 'function' &&
        typeof onDateHierarchyChange === 'function' &&
        (!showNullDateStrategyInDateMenu || typeof onNullDateStrategyChange === 'function') &&
        (!chartTypeSupportsShowTodayLine(chartType) || typeof onShowTodayLineChange === 'function'));
  const supportsStackingToggles =
    chartType === 'bar' || chartType === 'horizontalBar' || chartType === 'area';
  const showStackingControls =
    supportsStackingToggles &&
    typeof isStacked === 'boolean' &&
    typeof isHundredPercent === 'boolean' &&
    typeof onStackedChange === 'function' &&
    typeof onHundredPercentChange === 'function';
  const showDrillDownAndSettings = showCategoryDrillControls || showChartSettingsButton;
  const showEmbeddedDrillToolbar = showDrillDownAndSettings && !suppressDrillDownControls;
  const showTreeDrillToolbar =
    chartType === 'tree' &&
    treeCategoryLevelCount > 1 &&
    typeof treeDrillDepth === 'number' &&
    typeof onTreeDrillDepthChange === 'function';

  if (
    !showEmbeddedDrillToolbar &&
    !showParetoControls &&
    !showScatterControls &&
    !showBarRaceControls &&
    !showStandaloneCompareControls &&
    !showBoxPlotControls &&
    !showHeatmapFamilyControls &&
    !showMapControls &&
    !showControlChartControls &&
    !showDistributionChartControls &&
    !showStackingControls &&
    !showTreeDrillToolbar &&
    !trailingContent
  ) {
    return null;
  }

  return (
    <div className={cn('mb-0 max-w-full min-w-0 w-full no-print', className)} dir={toolbarDir}>
      <div
        ref={scrollRef}
        className={cn(
          // Swipeable horizontal toolbar with modern scrollbar on narrow screens.
          'chart-toolbar-scroll modern-scrollbar',
          'max-w-full min-w-0 w-full overflow-x-auto overflow-y-hidden overscroll-x-contain',
          'touch-pan-x [-webkit-overflow-scrolling:touch]',
          'py-0.5',
        )}
        dir={toolbarDir}
      >
        <div
          className={cn(
            // Natural width track: inline-end aligned when short, fully scrollable when wide.
            'ms-auto flex w-max max-w-none flex-nowrap items-center justify-end gap-1',
            'whitespace-nowrap pe-0.5 ps-0.5 [&>*]:shrink-0',
          )}
        >
      {showParetoControls ? (
        <ParetoControlPanel
          cutoffPercent={paretoCutoffPercent}
          filterOutAfterCutoff={paretoFilterOutAfterCutoff}
          onCutoffPercentChange={onParetoCutoffPercentChange}
          onFilterOutAfterCutoffChange={onParetoFilterOutAfterCutoffChange}
        />
      ) : null}
      {showScatterControls ? (
        <ScatterControlPanel
          clusterCount={scatterClusterCount}
          regression={scatterRegression}
          onClusterCountChange={onScatterClusterCountChange}
          onRegressionChange={onScatterRegressionChange}
        />
      ) : null}
      {showScatter3DControls ? (
        <Scatter3DControlPanel
          clusterCount={scatterClusterCount}
          onClusterCountChange={onScatterClusterCountChange}
        />
      ) : null}
      {showBarRaceControls ? (
        <BarRaceControlPanel
          isPlaying={barRacePlaying}
          onPlayingChange={onBarRacePlayingChange}
          intervalMs={barRaceIntervalMs}
          onIntervalMsChange={onBarRaceIntervalMsChange}
          seriesStepCount={barRaceSeriesStepCount}
          seriesStepIndex={barRaceSeriesStepIndex}
          onSeriesStepIndexChange={onBarRaceSeriesStepIndexChange}
          barRaceCompareCategoryItems={barRaceCompareCategoryItems}
          barRaceCompareSelectedIds={barRaceCompareSelectedIds}
          onBarRaceCompareSelectedIdsChange={onBarRaceCompareSelectedIdsChange}
          topN={barRaceTopN}
          onTopNChange={onBarRaceTopNChange}
        />
      ) : null}
      {showStandaloneCompareControls ? (
        <ChartCompareControls
          variant="toolbar"
          items={barRaceCompareCategoryItems}
          selectedIds={barRaceCompareSelectedIds}
          onSelectedIdsChange={onBarRaceCompareSelectedIdsChange}
        />
      ) : null}
      {showBoxPlotControls ? (
        <BoxPlotControlPanel
          showDataPoints={boxPlotShowDataPoints}
          showBoxPlot={boxPlotShowBoxes}
          excludeOutliers={boxPlotExcludeOutliers}
          onShowDataPointsChange={onBoxPlotShowDataPointsChange}
          onShowBoxPlotChange={onBoxPlotShowBoxesChange}
          onExcludeOutliersChange={onBoxPlotExcludeOutliersChange}
        />
      ) : null}
      {showHeatmapFamilyControls ? (
        <HeatmapControlPanel
          heatmapColorScale={
            chartType && chartTypeUsesHeatmapColorScale(chartType) ? heatmapColorScale ?? 'default' : undefined
          }
          onHeatmapColorScaleChange={
            chartType && chartTypeUsesHeatmapColorScale(chartType) ? onHeatmapColorScaleChange : undefined
          }
          heatmapViewMode={
            chartType && chartTypeSupportsHeatmapViewMode(chartType) ? heatmapViewMode : undefined
          }
          onHeatmapViewModeChange={
            chartType && chartTypeSupportsHeatmapViewMode(chartType) ? onHeatmapViewModeChange : undefined
          }
          calendarHighlightSelect={
            chartType === 'calendar' ? calendarHighlightSelect : undefined
          }
          onCalendarHighlightSelectChange={
            chartType === 'calendar' ? onCalendarHighlightSelectChange : undefined
          }
          calendarViewMode={chartType === 'calendar' ? calendarViewMode : undefined}
          onCalendarViewModeChange={chartType === 'calendar' ? onCalendarViewModeChange : undefined}
        />
      ) : null}
      {showMapControls ? (
        <MapControlPanel
          mapType={mapType!}
          onMapTypeChange={onMapTypeChange!}
          mapValueMode={mapValueMode!}
          onMapValueModeChange={onMapValueModeChange!}
          heatmapColorScale={heatmapColorScale ?? 'default'}
          onHeatmapColorScaleChange={onHeatmapColorScaleChange!}
        />
      ) : null}
      {showControlChartControls ? (
        <ControlChartControlPanel
          showUclLclMean={controlChartShowUclLclMean}
          showUslLsl={controlChartShowUslLsl}
          showMinMax={controlChartShowMinMax}
          showInsights={controlChartShowInsights}
          chartType={controlChartType}
          subgroupSize={controlChartSubgroupSize}
          onShowUclLclMeanChange={onControlChartShowUclLclMeanChange}
          onShowUslLslChange={onControlChartShowUslLslChange}
          onShowMinMaxChange={onControlChartShowMinMaxChange}
          onShowInsightsChange={onControlChartShowInsightsChange}
          onChartTypeChange={onControlChartTypeChange}
          onSubgroupSizeChange={onControlChartSubgroupSizeChange}
        />
      ) : null}
      {showDistributionChartControls ? (
        <DistributionChartControlPanel
          showHistogram={distributionChartShowHistogram}
          showUclLclMean={distributionChartShowUclLclMean}
          showUslLsl={distributionChartShowUslLsl}
          bins={distributionChartBins}
          dataCount={distributionChartDataCount}
          distributionType={distributionChartType}
          orientation={distributionChartOrientation}
          onShowHistogramChange={onDistributionChartShowHistogramChange}
          onShowUclLclMeanChange={onDistributionChartShowUclLclMeanChange}
          onShowUslLslChange={onDistributionChartShowUslLslChange}
          onBinsChange={onDistributionChartBinsChange}
          onDistributionTypeChange={onDistributionChartTypeChange}
          onOrientationChange={onDistributionChartOrientationChange}
        />
      ) : null}
      {trailingContent}
      {showTreeDrillToolbar ? (
        <DrillDownControls
          drillDepth={treeDrillDepth}
          onDrillDepthChange={onTreeDrillDepthChange}
          categoryLevelCount={treeCategoryLevelCount}
          hideHierarchyModeToggle
          hideChartSettingsDropdown
          className="static shrink-0"
        />
      ) : null}
      {showEmbeddedDrillToolbar ? (
        <ChartDrillDownControls
          showCategoryDrillControls={showCategoryDrillControls}
          chartType={chartType}
          currentChartType={currentChartType}
          onChartTypeChange={onChartTypeChange}
          sortColumns={sortColumns}
          clientSortArray={clientSortArray}
          onClientSortArrayChange={onClientSortArrayChange}
          onResetChartView={onResetChartView}
          onResetDataZoom={onResetDataZoom}
          categoryLevelCount={categoryLevelCount}
          drillDepth={drillDepth}
          onDrillDepthChange={onDrillDepthChange}
          categoryColumns={categoryColumns}
          selectedCategoryColumnIndex={selectedCategoryColumnIndex}
          onCategoryColumnIndexChange={onCategoryColumnIndexChange}
          categoryDrillPath={categoryDrillPath}
          nestedRowExpandMode={nestedRowExpandMode}
          isStacked={isStacked}
          isHundredPercent={isHundredPercent}
          onStackedChange={onStackedChange}
          onHundredPercentChange={onHundredPercentChange}
          showDataLabels={showDataLabels}
          onShowDataLabelsChange={onShowDataLabelsChange}
          showLegend={showLegend}
          onShowLegendChange={onShowLegendChange}
          scaleFromZero={scaleFromZero}
          onScaleFromZeroChange={onScaleFromZeroChange}
          enableAxisZoom={enableAxisZoom}
          onEnableAxisZoomChange={onEnableAxisZoomChange}
          showDataView={showDataView}
          onShowDataViewChange={onShowDataViewChange}
          realtimeLastNPoints={realtimeLastNPoints}
          onRealtimeLastNPointsChange={onRealtimeLastNPointsChange}
          normalizeData={normalizeData}
          onNormalizeDataChange={onNormalizeDataChange}
          onExportCsv={onExportCsv}
          onExportExcel={onExportExcel}
          onExportPng={onExportPng}
          onImportDataset={onImportDataset}
          exportRawDataJson={exportRawDataJson}
          disableExportCsv={disableExportCsv}
          disableExportExcel={disableExportExcel}
          disableExportPng={disableExportPng}
          directComponentUrl={directComponentUrl}
          showDateAxisSettingsMenu={showDateAxisSettingsMenu}
          dateCalendarType={dateCalendarType}
          dateHierarchyId={dateHierarchyId}
          onDateCalendarTypeChange={onDateCalendarTypeChange}
          onDateHierarchyChange={onDateHierarchyChange}
          showNullDateStrategyInDateMenu={showNullDateStrategyInDateMenu}
          nullDateStrategy={nullDateStrategy}
          onNullDateStrategyChange={onNullDateStrategyChange}
          showTodayLine={showTodayLine}
          onShowTodayLineChange={onShowTodayLineChange}
          showGrowth={showGrowth}
          onShowGrowthChange={onShowGrowthChange}
          growthMode={growthMode}
          onGrowthModeChange={onGrowthModeChange}
          trendMiniChartMode={trendMiniChartMode}
          onTrendMiniChartModeChange={onTrendMiniChartModeChange}
        />
      ) : null}
        </div>
      </div>
    </div>
  );
}
