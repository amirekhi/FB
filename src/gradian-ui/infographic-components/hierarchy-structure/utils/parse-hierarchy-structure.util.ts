import { createHierarchyMindmapParser } from '../../shared/parse-hierarchy-mindmap-config.util';
import { INFOGRAPHIC_HIERARCHY_STRUCTURE_ID } from '../types';

const parser = createHierarchyMindmapParser({
  canonicalId: INFOGRAPHIC_HIERARCHY_STRUCTURE_ID,
  acceptedIds: [INFOGRAPHIC_HIERARCHY_STRUCTURE_ID, 'hierarchy-structure'],
});

export const parseHierarchyStructureFromRecord = parser.fromRecord;
export const parseHierarchyStructureYaml = parser.fromYaml;
