import { createSequenceItemsParser } from '../../shared/parse-sequence-items-config.util';
import { INFOGRAPHIC_SEQUENCE_TIMELINE_SIMPLE_ID } from '../types';

const parser = createSequenceItemsParser({
  canonicalId: INFOGRAPHIC_SEQUENCE_TIMELINE_SIMPLE_ID,
  acceptedIds: [
    INFOGRAPHIC_SEQUENCE_TIMELINE_SIMPLE_ID,
    'sequence-timeline-simple',
  ],
});

export const parseSequenceTimelineSimpleFromRecord = parser.fromRecord;
export const parseSequenceTimelineSimpleYaml = parser.fromYaml;
