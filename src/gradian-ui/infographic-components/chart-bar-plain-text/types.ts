import type { InfographicChartValuesConfig } from '../shared/parse-chart-values-config.util';

export const INFOGRAPHIC_CHART_BAR_PLAIN_TEXT_ID =
  'infographic-chart-bar-plain-text' as const;

export type InfographicChartBarPlainTextConfig = InfographicChartValuesConfig;

export type InfographicChartBarPlainTextProps = {
  config: InfographicChartBarPlainTextConfig;
  className?: string;
};
