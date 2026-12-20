import type { InfographicChartValuesConfig } from '../shared/parse-chart-values-config.util';

export const INFOGRAPHIC_CHART_LINE_PLAIN_TEXT_ID =
  'infographic-chart-line-plain-text' as const;

export type InfographicChartLinePlainTextConfig = InfographicChartValuesConfig;

export type InfographicChartLinePlainTextProps = {
  config: InfographicChartLinePlainTextConfig;
  className?: string;
};
