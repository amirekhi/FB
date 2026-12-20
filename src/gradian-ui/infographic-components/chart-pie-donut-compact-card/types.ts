import type { InfographicChartValuesConfig } from '../shared/parse-chart-values-config.util';

export const INFOGRAPHIC_CHART_PIE_DONUT_COMPACT_CARD_ID =
  'infographic-chart-pie-donut-compact-card' as const;

export type InfographicChartPieDonutCompactCardConfig =
  InfographicChartValuesConfig;

export type InfographicChartPieDonutCompactCardProps = {
  config: InfographicChartPieDonutCompactCardConfig;
  className?: string;
};
