import { createChartValuesParser } from '../../shared/parse-chart-values-config.util';
import { INFOGRAPHIC_CHART_PIE_DONUT_COMPACT_CARD_ID } from '../types';

const parser = createChartValuesParser({
  canonicalId: INFOGRAPHIC_CHART_PIE_DONUT_COMPACT_CARD_ID,
  acceptedIds: [
    INFOGRAPHIC_CHART_PIE_DONUT_COMPACT_CARD_ID,
    'chart-pie-donut-compact-card',
  ],
});

export const parseChartPieDonutCompactCardFromRecord = parser.fromRecord;
export const parseChartPieDonutCompactCardYaml = parser.fromYaml;
