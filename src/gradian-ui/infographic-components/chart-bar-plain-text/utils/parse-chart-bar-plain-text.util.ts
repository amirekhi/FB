import { createChartValuesParser } from '../../shared/parse-chart-values-config.util';
import { INFOGRAPHIC_CHART_BAR_PLAIN_TEXT_ID } from '../types';

const parser = createChartValuesParser({
  canonicalId: INFOGRAPHIC_CHART_BAR_PLAIN_TEXT_ID,
  acceptedIds: [
    INFOGRAPHIC_CHART_BAR_PLAIN_TEXT_ID,
    'chart-bar-plain-text',
  ],
});

export const parseChartBarPlainTextFromRecord = parser.fromRecord;
export const parseChartBarPlainTextYaml = parser.fromYaml;
