import { createSequenceItemsParser } from '../../shared/parse-sequence-items-config.util';
import { INFOGRAPHIC_SEQUENCE_FILTER_MESH_SIMPLE_ID } from '../types';

const parser = createSequenceItemsParser({
  canonicalId: INFOGRAPHIC_SEQUENCE_FILTER_MESH_SIMPLE_ID,
  acceptedIds: [
    INFOGRAPHIC_SEQUENCE_FILTER_MESH_SIMPLE_ID,
    'sequence-filter-mesh-simple',
  ],
});

export const parseSequenceFilterMeshSimpleFromRecord = parser.fromRecord;
export const parseSequenceFilterMeshSimpleYaml = parser.fromYaml;
