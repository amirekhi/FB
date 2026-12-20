import type { InfographicChartValuesConfig } from '../shared/parse-chart-values-config.util';

export const INFOGRAPHIC_CHART_WORDCLOUD_ID =
  'infographic-chart-wordcloud' as const;

export type InfographicChartWordcloudConfig = InfographicChartValuesConfig;

export type InfographicChartWordcloudProps = {
  config: InfographicChartWordcloudConfig;
  className?: string;
};
