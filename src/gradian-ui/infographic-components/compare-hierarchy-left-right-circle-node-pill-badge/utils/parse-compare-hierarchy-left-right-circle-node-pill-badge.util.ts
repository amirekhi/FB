import {
  loadInfographicComponentRecord,
  normalizeInfographicComponentId,
  parseInfographicCompareColumns,
  readInfographicString,
} from '../../shared/parse-infographic-component-syntax.util';
import type { InfographicParseResult } from '../../shared/types';
import {
  INFOGRAPHIC_COMPARE_HIERARCHY_LEFT_RIGHT_CIRCLE_NODE_PILL_BADGE_ID,
  type InfographicCompareHierarchyLeftRightCircleNodePillBadgeConfig,
} from '../types';

const ACCEPTED = new Set([
  INFOGRAPHIC_COMPARE_HIERARCHY_LEFT_RIGHT_CIRCLE_NODE_PILL_BADGE_ID,
  'compare-hierarchy-left-right-circle-node-pill-badge',
]);

export function parseCompareHierarchyLeftRightCircleNodePillBadgeFromRecord(
  root: Record<string, unknown>,
): InfographicParseResult<InfographicCompareHierarchyLeftRightCircleNodePillBadgeConfig> {
  const errors: string[] = [];
  const rawType =
    readInfographicString(root.componentType) ??
    INFOGRAPHIC_COMPARE_HIERARCHY_LEFT_RIGHT_CIRCLE_NODE_PILL_BADGE_ID;
  const normalized = normalizeInfographicComponentId(rawType);
  if (
    !ACCEPTED.has(rawType.toLowerCase()) &&
    normalized !== INFOGRAPHIC_COMPARE_HIERARCHY_LEFT_RIGHT_CIRCLE_NODE_PILL_BADGE_ID
  ) {
    errors.push(
      `componentType must be ${INFOGRAPHIC_COMPARE_HIERARCHY_LEFT_RIGHT_CIRCLE_NODE_PILL_BADGE_ID}`,
    );
  }

  const compares = parseInfographicCompareColumns(
    root.compares ?? root.columns ?? root.sides,
    errors,
  );
  if (compares.length === 0 && errors.length === 0) {
    errors.push('compares must include at least one column');
  }

  if (errors.length > 0) return { errors };

  return {
    config: {
      componentType:
        INFOGRAPHIC_COMPARE_HIERARCHY_LEFT_RIGHT_CIRCLE_NODE_PILL_BADGE_ID,
      title: readInfographicString(root.title),
      desc:
        readInfographicString(root.desc) ??
        readInfographicString(root.description) ??
        readInfographicString(root.subtitle),
      compares,
    },
    errors: [],
  };
}

export function parseCompareHierarchyLeftRightCircleNodePillBadgeYaml(
  source: string,
) {
  const loaded = loadInfographicComponentRecord(source);
  if (!loaded.root) return { errors: loaded.errors };
  return parseCompareHierarchyLeftRightCircleNodePillBadgeFromRecord(loaded.root);
}
