import { createSequenceItemsParser } from '../../shared/parse-sequence-items-config.util';
import { INFOGRAPHIC_LIST_PYRAMID_BADGE_CARD_ID } from '../types';

const parser = createSequenceItemsParser({
  canonicalId: INFOGRAPHIC_LIST_PYRAMID_BADGE_CARD_ID,
  acceptedIds: [
    INFOGRAPHIC_LIST_PYRAMID_BADGE_CARD_ID,
    'list-pyramid-badge-card',
  ],
});

export const parseListPyramidBadgeCardFromRecord = parser.fromRecord;
export const parseListPyramidBadgeCardYaml = parser.fromYaml;
