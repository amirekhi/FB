import { createSequenceItemsParser } from '../../shared/parse-sequence-items-config.util';
import { INFOGRAPHIC_SEQUENCE_FUNNEL_SIMPLE_ID } from '../types';

const parser = createSequenceItemsParser({
  canonicalId: INFOGRAPHIC_SEQUENCE_FUNNEL_SIMPLE_ID,
  acceptedIds: [
    INFOGRAPHIC_SEQUENCE_FUNNEL_SIMPLE_ID,
    'sequence-funnel-simple',
  ],
});

export const parseSequenceFunnelSimpleFromRecord = parser.fromRecord;
export const parseSequenceFunnelSimpleYaml = parser.fromYaml;
