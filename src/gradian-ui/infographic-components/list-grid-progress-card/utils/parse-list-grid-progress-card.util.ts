import { createSequenceItemsParser } from '../../shared/parse-sequence-items-config.util';
import { INFOGRAPHIC_LIST_GRID_PROGRESS_CARD_ID } from '../types';

const parser = createSequenceItemsParser({
  canonicalId: INFOGRAPHIC_LIST_GRID_PROGRESS_CARD_ID,
  acceptedIds: [
    INFOGRAPHIC_LIST_GRID_PROGRESS_CARD_ID,
    'list-grid-progress-card',
  ],
});

export const parseListGridProgressCardFromRecord = parser.fromRecord;
export const parseListGridProgressCardYaml = parser.fromYaml;
