import { createSequenceItemsParser } from '../../shared/parse-sequence-items-config.util';
import { INFOGRAPHIC_SEQUENCE_PYRAMID_SIMPLE_ID } from '../types';

const parser = createSequenceItemsParser({
  canonicalId: INFOGRAPHIC_SEQUENCE_PYRAMID_SIMPLE_ID,
  acceptedIds: [
    INFOGRAPHIC_SEQUENCE_PYRAMID_SIMPLE_ID,
    'sequence-pyramid-simple',
  ],
});

export const parseSequencePyramidSimpleFromRecord = parser.fromRecord;
export const parseSequencePyramidSimpleYaml = parser.fromYaml;
