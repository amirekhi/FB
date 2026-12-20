import {
  loadInfographicComponentRecord,
  normalizeInfographicComponentId,
  parseInfographicCompareItems,
  readInfographicString,
} from '../../shared/parse-infographic-component-syntax.util';
import type { InfographicParseResult } from '../../shared/types';
import {
  INFOGRAPHIC_COMPARE_QUADRANT_QUARTER_SIMPLE_CARD_ID,
  type InfographicCompareQuadrantQuarterSimpleCardConfig,
} from '../types';

const ACCEPTED = new Set([
  INFOGRAPHIC_COMPARE_QUADRANT_QUARTER_SIMPLE_CARD_ID,
  'compare-quadrant-quarter-simple-card',
]);

export function parseCompareQuadrantQuarterSimpleCardFromRecord(
  root: Record<string, unknown>,
): InfographicParseResult<InfographicCompareQuadrantQuarterSimpleCardConfig> {
  const errors: string[] = [];
  const rawType =
    readInfographicString(root.componentType) ??
    INFOGRAPHIC_COMPARE_QUADRANT_QUARTER_SIMPLE_CARD_ID;
  const normalized = normalizeInfographicComponentId(rawType);
  if (
    !ACCEPTED.has(rawType.toLowerCase()) &&
    normalized !== INFOGRAPHIC_COMPARE_QUADRANT_QUARTER_SIMPLE_CARD_ID
  ) {
    errors.push(
      `componentType must be ${INFOGRAPHIC_COMPARE_QUADRANT_QUARTER_SIMPLE_CARD_ID}`,
    );
  }

  const compares = parseInfographicCompareItems(
    root.compares ?? root.items ?? root.quadrants,
    errors,
  );
  if (compares.length === 0 && errors.length === 0) {
    errors.push('compares must include at least one quadrant');
  }

  if (errors.length > 0) return { errors };

  return {
    config: {
      componentType: INFOGRAPHIC_COMPARE_QUADRANT_QUARTER_SIMPLE_CARD_ID,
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

export function parseCompareQuadrantQuarterSimpleCardYaml(source: string) {
  const loaded = loadInfographicComponentRecord(source);
  if (!loaded.root) return { errors: loaded.errors };
  return parseCompareQuadrantQuarterSimpleCardFromRecord(loaded.root);
}
