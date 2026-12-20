export {
  extractKpiNumber,
  extractKpiPreviousNumber,
  extractKpiTargetNumber,
  extractKpiCurrentTargetNumber,
  extractKpiTimeSeries,
  extractKpiTimeSeriesLabels,
  extractKpiTimeSeriesTarget,
  kpiConfigAsChartComponent,
  kpiConfigAsTrendCardComponent,
} from './kpi-tile-utils';

export {
  IndicatorTile,
  INDICATOR_CARD_HEIGHT_WITH_TARGET_PX,
  INDICATOR_CARD_HEIGHT_NO_TARGET_PX,
} from './IndicatorTile';

export { ChartWrapper } from './ChartWrapper';

export { InsightTile, INSIGHT_CARD_HEIGHT_PX } from './InsightTile';
export { InsightCardContent } from './InsightCardContent';
export {
  componentHasStaticInsight,
  resolveInsightStaticContent,
  resolveInsightFieldText,
} from './insight-tile-utils';

export {
  useDashboardTileData,
  buildRequirementsFromTiles,
  type DashboardTileDataSource,
} from './useDashboardTileData';
