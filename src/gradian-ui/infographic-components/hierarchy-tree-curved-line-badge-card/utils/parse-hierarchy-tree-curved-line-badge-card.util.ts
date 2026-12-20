import { createHierarchyMindmapParser } from '../../shared/parse-hierarchy-mindmap-config.util';
import { INFOGRAPHIC_HIERARCHY_TREE_CURVED_LINE_BADGE_CARD_ID } from '../types';

const parser = createHierarchyMindmapParser({
  canonicalId: INFOGRAPHIC_HIERARCHY_TREE_CURVED_LINE_BADGE_CARD_ID,
  acceptedIds: [
    INFOGRAPHIC_HIERARCHY_TREE_CURVED_LINE_BADGE_CARD_ID,
    'hierarchy-tree-curved-line-badge-card',
  ],
});

export const parseHierarchyTreeCurvedLineBadgeCardFromRecord = parser.fromRecord;
export const parseHierarchyTreeCurvedLineBadgeCardYaml = parser.fromYaml;
