import { createSequenceItemsParser } from '../../shared/parse-sequence-items-config.util';
import { INFOGRAPHIC_LIST_GRID_COMPACT_CARD_ID } from '../types';

const parser = createSequenceItemsParser({
  canonicalId: INFOGRAPHIC_LIST_GRID_COMPACT_CARD_ID,
  acceptedIds: [
    INFOGRAPHIC_LIST_GRID_COMPACT_CARD_ID,
    'list-grid-compact-card',
  ],
});

export const parseListGridCompactCardFromRecord = parser.fromRecord;
export const parseListGridCompactCardYaml = parser.fromYaml;
