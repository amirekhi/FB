import { createSequenceItemsParser } from '../../shared/parse-sequence-items-config.util';
import { INFOGRAPHIC_SEQUENCE_ASCENDING_STAIRS_3D_UNDERLINE_TEXT_ID } from '../types';

const parser = createSequenceItemsParser({
  canonicalId: INFOGRAPHIC_SEQUENCE_ASCENDING_STAIRS_3D_UNDERLINE_TEXT_ID,
  acceptedIds: [
    INFOGRAPHIC_SEQUENCE_ASCENDING_STAIRS_3D_UNDERLINE_TEXT_ID,
    'sequence-ascending-stairs-3d-underline-text',
  ],
});

export const parseSequenceAscendingStairs3dUnderlineTextFromRecord = parser.fromRecord;
export const parseSequenceAscendingStairs3dUnderlineTextYaml = parser.fromYaml;
