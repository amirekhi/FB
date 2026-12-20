import { createHierarchyMindmapParser } from '../../shared/parse-hierarchy-mindmap-config.util';
import { INFOGRAPHIC_HIERARCHY_MINDMAP_BRANCH_GRADIENT_ROUNDED_RECT_ID } from '../types';

const parser = createHierarchyMindmapParser({
  canonicalId: INFOGRAPHIC_HIERARCHY_MINDMAP_BRANCH_GRADIENT_ROUNDED_RECT_ID,
  acceptedIds: [
    INFOGRAPHIC_HIERARCHY_MINDMAP_BRANCH_GRADIENT_ROUNDED_RECT_ID,
    'hierarchy-mindmap-branch-gradient-rounded-rect',
  ],
});

export const parseHierarchyMindmapBranchGradientRoundedRectFromRecord =
  parser.fromRecord;
export const parseHierarchyMindmapBranchGradientRoundedRectYaml = parser.fromYaml;
