import { createHierarchyMindmapParser } from '../../shared/parse-hierarchy-mindmap-config.util';
import { INFOGRAPHIC_HIERARCHY_TREE_LR_CURVED_LINE_CAPSULE_ITEM_ID } from '../types';

const parser = createHierarchyMindmapParser({
  canonicalId: INFOGRAPHIC_HIERARCHY_TREE_LR_CURVED_LINE_CAPSULE_ITEM_ID,
  acceptedIds: [
    INFOGRAPHIC_HIERARCHY_TREE_LR_CURVED_LINE_CAPSULE_ITEM_ID,
    'hierarchy-tree-lr-curved-line-capsule-item',
  ],
});

export const parseHierarchyTreeLrCurvedLineCapsuleItemFromRecord =
  parser.fromRecord;
export const parseHierarchyTreeLrCurvedLineCapsuleItemYaml = parser.fromYaml;
