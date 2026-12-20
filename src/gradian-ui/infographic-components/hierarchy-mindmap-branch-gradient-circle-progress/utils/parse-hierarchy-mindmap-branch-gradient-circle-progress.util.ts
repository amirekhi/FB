import { createHierarchyMindmapParser } from '../../shared/parse-hierarchy-mindmap-config.util';
import { INFOGRAPHIC_HIERARCHY_MINDMAP_BRANCH_GRADIENT_CIRCLE_PROGRESS_ID } from '../types';

const parser = createHierarchyMindmapParser({
  canonicalId: INFOGRAPHIC_HIERARCHY_MINDMAP_BRANCH_GRADIENT_CIRCLE_PROGRESS_ID,
  acceptedIds: [
    INFOGRAPHIC_HIERARCHY_MINDMAP_BRANCH_GRADIENT_CIRCLE_PROGRESS_ID,
    'hierarchy-mindmap-branch-gradient-circle-progress',
  ],
});

export const parseHierarchyMindmapBranchGradientCircleProgressFromRecord =
  parser.fromRecord;
export const parseHierarchyMindmapBranchGradientCircleProgressYaml =
  parser.fromYaml;
