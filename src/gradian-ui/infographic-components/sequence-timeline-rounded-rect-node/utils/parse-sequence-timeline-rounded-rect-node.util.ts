import { createSequenceItemsParser } from '../../shared/parse-sequence-items-config.util';
import { INFOGRAPHIC_SEQUENCE_TIMELINE_ROUNDED_RECT_NODE_ID } from '../types';

const parser = createSequenceItemsParser({
  canonicalId: INFOGRAPHIC_SEQUENCE_TIMELINE_ROUNDED_RECT_NODE_ID,
  acceptedIds: [
    INFOGRAPHIC_SEQUENCE_TIMELINE_ROUNDED_RECT_NODE_ID,
    'sequence-timeline-rounded-rect-node',
  ],
});

export const parseSequenceTimelineRoundedRectNodeFromRecord = parser.fromRecord;
export const parseSequenceTimelineRoundedRectNodeYaml = parser.fromYaml;
