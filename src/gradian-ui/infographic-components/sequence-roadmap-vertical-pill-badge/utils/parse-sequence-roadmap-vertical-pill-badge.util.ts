import { createSequenceItemsParser } from '../../shared/parse-sequence-items-config.util';
import { INFOGRAPHIC_SEQUENCE_ROADMAP_VERTICAL_PILL_BADGE_ID } from '../types';

const parser = createSequenceItemsParser({
  canonicalId: INFOGRAPHIC_SEQUENCE_ROADMAP_VERTICAL_PILL_BADGE_ID,
  acceptedIds: [
    INFOGRAPHIC_SEQUENCE_ROADMAP_VERTICAL_PILL_BADGE_ID,
    'sequence-roadmap-vertical-pill-badge',
  ],
});

export const parseSequenceRoadmapVerticalPillBadgeFromRecord = parser.fromRecord;
export const parseSequenceRoadmapVerticalPillBadgeYaml = parser.fromYaml;
