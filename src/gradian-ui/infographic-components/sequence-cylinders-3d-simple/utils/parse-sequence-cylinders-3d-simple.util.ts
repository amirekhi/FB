import { createSequenceItemsParser } from '../../shared/parse-sequence-items-config.util';
import { INFOGRAPHIC_SEQUENCE_CYLINDERS_3D_SIMPLE_ID } from '../types';

const parser = createSequenceItemsParser({
  canonicalId: INFOGRAPHIC_SEQUENCE_CYLINDERS_3D_SIMPLE_ID,
  acceptedIds: [
    INFOGRAPHIC_SEQUENCE_CYLINDERS_3D_SIMPLE_ID,
    'sequence-cylinders-3d-simple',
  ],
});

export const parseSequenceCylinders3dSimpleFromRecord = parser.fromRecord;
export const parseSequenceCylinders3dSimpleYaml = parser.fromYaml;
