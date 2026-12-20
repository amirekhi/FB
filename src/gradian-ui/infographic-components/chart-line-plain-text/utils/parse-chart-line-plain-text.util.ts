import { createChartValuesParser } from '../../shared/parse-chart-values-config.util';
import { INFOGRAPHIC_CHART_LINE_PLAIN_TEXT_ID } from '../types';

const parser = createChartValuesParser({
  canonicalId: INFOGRAPHIC_CHART_LINE_PLAIN_TEXT_ID,
  acceptedIds: [
    INFOGRAPHIC_CHART_LINE_PLAIN_TEXT_ID,
    'chart-line-plain-text',
  ],
});

export const parseChartLinePlainTextFromRecord = parser.fromRecord;
export const parseChartLinePlainTextYaml = parser.fromYaml;
