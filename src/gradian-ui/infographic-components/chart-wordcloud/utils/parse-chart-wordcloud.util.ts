import { createChartValuesParser } from '../../shared/parse-chart-values-config.util';
import { INFOGRAPHIC_CHART_WORDCLOUD_ID } from '../types';

const parser = createChartValuesParser({
  canonicalId: INFOGRAPHIC_CHART_WORDCLOUD_ID,
  acceptedIds: [INFOGRAPHIC_CHART_WORDCLOUD_ID, 'chart-wordcloud'],
});

export const parseChartWordcloudFromRecord = parser.fromRecord;
export const parseChartWordcloudYaml = parser.fromYaml;
