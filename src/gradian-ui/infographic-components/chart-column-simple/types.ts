import type { InfographicChartValuesConfig } from '../shared/parse-chart-values-config.util';

export const INFOGRAPHIC_CHART_COLUMN_SIMPLE_ID =
  'infographic-chart-column-simple' as const;

export type InfographicChartColumnSimpleConfig = InfographicChartValuesConfig;

export type InfographicChartColumnSimpleProps = {
  config: InfographicChartColumnSimpleConfig;
  className?: string;
};
