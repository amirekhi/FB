import {
  loadInfographicComponentRecord,
  normalizeInfographicComponentId,
  parseInfographicFlowNodes,
  parseInfographicFlowRelations,
  readInfographicString,
} from '../../shared/parse-infographic-component-syntax.util';
import type { InfographicParseResult } from '../../shared/types';
import {
  INFOGRAPHIC_RELATION_DAGRE_FLOW_TB_ANIMATED_BADGE_CARD_ID,
  type InfographicRelationDagreFlowTbAnimatedBadgeCardConfig,
} from '../types';

const ACCEPTED = new Set([
  INFOGRAPHIC_RELATION_DAGRE_FLOW_TB_ANIMATED_BADGE_CARD_ID,
  'relation-dagre-flow-tb-animated-badge-card',
]);

export function parseRelationDagreFlowTbAnimatedBadgeCardFromRecord(
  root: Record<string, unknown>,
): InfographicParseResult<InfographicRelationDagreFlowTbAnimatedBadgeCardConfig> {
  const errors: string[] = [];
  const rawType =
    readInfographicString(root.componentType) ??
    INFOGRAPHIC_RELATION_DAGRE_FLOW_TB_ANIMATED_BADGE_CARD_ID;
  const normalized = normalizeInfographicComponentId(rawType);
  if (
    !ACCEPTED.has(rawType.toLowerCase()) &&
    normalized !== INFOGRAPHIC_RELATION_DAGRE_FLOW_TB_ANIMATED_BADGE_CARD_ID
  ) {
    errors.push(
      `componentType must be ${INFOGRAPHIC_RELATION_DAGRE_FLOW_TB_ANIMATED_BADGE_CARD_ID}`,
    );
  }

  const nodes = parseInfographicFlowNodes(root.nodes, errors);
  const relations = parseInfographicFlowRelations(
    root.relations ?? root.edges ?? root.links,
    errors,
  );
  if (nodes.length === 0 && errors.length === 0) {
    errors.push('nodes must include at least one node');
  }

  if (errors.length > 0) return { errors };

  return {
    config: {
      componentType: INFOGRAPHIC_RELATION_DAGRE_FLOW_TB_ANIMATED_BADGE_CARD_ID,
      title: readInfographicString(root.title),
      desc:
        readInfographicString(root.desc) ??
        readInfographicString(root.description) ??
        readInfographicString(root.subtitle),
      nodes,
      relations,
    },
    errors: [],
  };
}

export function parseRelationDagreFlowTbAnimatedBadgeCardYaml(source: string) {
  const loaded = loadInfographicComponentRecord(source);
  if (!loaded.root) return { errors: loaded.errors };
  return parseRelationDagreFlowTbAnimatedBadgeCardFromRecord(loaded.root);
}
