import { createSequenceItemsParser } from '../../shared/parse-sequence-items-config.util';
import { INFOGRAPHIC_SEQUENCE_MOUNTAIN_UNDERLINE_TEXT_ID } from '../types';

const parser = createSequenceItemsParser({
  canonicalId: INFOGRAPHIC_SEQUENCE_MOUNTAIN_UNDERLINE_TEXT_ID,
  acceptedIds: [
    INFOGRAPHIC_SEQUENCE_MOUNTAIN_UNDERLINE_TEXT_ID,
    'sequence-mountain-underline-text',
  ],
});

export const parseSequenceMountainUnderlineTextFromRecord = parser.fromRecord;
export const parseSequenceMountainUnderlineTextYaml = parser.fromYaml;
