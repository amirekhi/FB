import {
  loadInfographicComponentRecord,
  normalizeInfographicComponentId,
  parseInfographicFlowRelations,
  parseInfographicInteractionLanes,
  readInfographicString,
} from '../../shared/parse-infographic-component-syntax.util';
import type { InfographicParseResult } from '../../shared/types';
import {
  INFOGRAPHIC_SEQUENCE_INTERACTION_COMPACT_ANIMATED_ROUNDED_RECT_NODE_ID,
  type InfographicSequenceInteractionCompactAnimatedRoundedRectNodeConfig,
} from '../types';

const ACCEPTED = new Set([
  INFOGRAPHIC_SEQUENCE_INTERACTION_COMPACT_ANIMATED_ROUNDED_RECT_NODE_ID,
  'sequence-interaction-compact-animated-rounded-rect-node',
]);

export function parseSequenceInteractionCompactAnimatedRoundedRectNodeFromRecord(
  root: Record<string, unknown>,
): InfographicParseResult<InfographicSequenceInteractionCompactAnimatedRoundedRectNodeConfig> {
  const errors: string[] = [];
  const rawType =
    readInfographicString(root.componentType) ??
    INFOGRAPHIC_SEQUENCE_INTERACTION_COMPACT_ANIMATED_ROUNDED_RECT_NODE_ID;
  const normalized = normalizeInfographicComponentId(rawType);
  if (
    !ACCEPTED.has(rawType.toLowerCase()) &&
    normalized !==
      INFOGRAPHIC_SEQUENCE_INTERACTION_COMPACT_ANIMATED_ROUNDED_RECT_NODE_ID
  ) {
    errors.push(
      `componentType must be ${INFOGRAPHIC_SEQUENCE_INTERACTION_COMPACT_ANIMATED_ROUNDED_RECT_NODE_ID}`,
    );
  }

  const sequences = parseInfographicInteractionLanes(
    root.sequences ?? root.lanes ?? root.actors,
    errors,
  );
  const relations = parseInfographicFlowRelations(
    root.relations ?? root.edges ?? root.links,
    errors,
  );
  if (sequences.length === 0 && errors.length === 0) {
    errors.push('sequences must include at least one lane');
  }

  if (errors.length > 0) return { errors };

  return {
    config: {
      componentType:
        INFOGRAPHIC_SEQUENCE_INTERACTION_COMPACT_ANIMATED_ROUNDED_RECT_NODE_ID,
      title: readInfographicString(root.title),
      desc:
        readInfographicString(root.desc) ??
        readInfographicString(root.description) ??
        readInfographicString(root.subtitle),
      sequences,
      relations,
    },
    errors: [],
  };
}

export function parseSequenceInteractionCompactAnimatedRoundedRectNodeYaml(
  source: string,
) {
  const loaded = loadInfographicComponentRecord(source);
  if (!loaded.root) return { errors: loaded.errors };
  return parseSequenceInteractionCompactAnimatedRoundedRectNodeFromRecord(
    loaded.root,
  );
}
