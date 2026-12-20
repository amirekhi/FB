import { createSequenceItemsParser } from '../../shared/parse-sequence-items-config.util';
import { INFOGRAPHIC_SEQUENCE_CIRCLE_ARROWS_INDEXED_CARD_ID } from '../types';

const parser = createSequenceItemsParser({
  canonicalId: INFOGRAPHIC_SEQUENCE_CIRCLE_ARROWS_INDEXED_CARD_ID,
  acceptedIds: [
    INFOGRAPHIC_SEQUENCE_CIRCLE_ARROWS_INDEXED_CARD_ID,
    'sequence-circle-arrows-indexed-card',
  ],
});

export const parseSequenceCircleArrowsIndexedCardFromRecord = parser.fromRecord;
export const parseSequenceCircleArrowsIndexedCardYaml = parser.fromYaml;
