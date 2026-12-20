import { createChartValuesParser } from '../../shared/parse-chart-values-config.util';
import { INFOGRAPHIC_CHART_COLUMN_SIMPLE_ID } from '../types';

const parser = createChartValuesParser({
  canonicalId: INFOGRAPHIC_CHART_COLUMN_SIMPLE_ID,
  acceptedIds: [INFOGRAPHIC_CHART_COLUMN_SIMPLE_ID, 'chart-column-simple'],
});

export const parseChartColumnSimpleFromRecord = parser.fromRecord;
export const parseChartColumnSimpleYaml = parser.fromYaml;
