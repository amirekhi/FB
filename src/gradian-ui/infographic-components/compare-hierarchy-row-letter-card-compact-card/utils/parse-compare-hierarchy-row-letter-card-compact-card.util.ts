import {
  loadInfographicComponentRecord,
  normalizeInfographicComponentId,
  parseInfographicCompareColumns,
  readInfographicString,
} from '../../shared/parse-infographic-component-syntax.util';
import type { InfographicParseResult } from '../../shared/types';
import {
  INFOGRAPHIC_COMPARE_HIERARCHY_ROW_LETTER_CARD_COMPACT_CARD_ID,
  type InfographicCompareHierarchyRowLetterCardCompactCardConfig,
} from '../types';

const ACCEPTED = new Set([
  INFOGRAPHIC_COMPARE_HIERARCHY_ROW_LETTER_CARD_COMPACT_CARD_ID,
  'compare-hierarchy-row-letter-card-compact-card',
]);

export function parseCompareHierarchyRowLetterCardCompactCardFromRecord(
  root: Record<string, unknown>,
): InfographicParseResult<InfographicCompareHierarchyRowLetterCardCompactCardConfig> {
  const errors: string[] = [];
  const rawType =
    readInfographicString(root.componentType) ??
    INFOGRAPHIC_COMPARE_HIERARCHY_ROW_LETTER_CARD_COMPACT_CARD_ID;
  const normalized = normalizeInfographicComponentId(rawType);
  if (
    !ACCEPTED.has(rawType.toLowerCase()) &&
    normalized !== INFOGRAPHIC_COMPARE_HIERARCHY_ROW_LETTER_CARD_COMPACT_CARD_ID
  ) {
    errors.push(
      `componentType must be ${INFOGRAPHIC_COMPARE_HIERARCHY_ROW_LETTER_CARD_COMPACT_CARD_ID}`,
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
      componentType: INFOGRAPHIC_COMPARE_HIERARCHY_ROW_LETTER_CARD_COMPACT_CARD_ID,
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

export function parseCompareHierarchyRowLetterCardCompactCardYaml(
  source: string,
): InfographicParseResult<InfographicCompareHierarchyRowLetterCardCompactCardConfig> {
  const loaded = loadInfographicComponentRecord(source);
  if (!loaded.root) return { errors: loaded.errors };
  return parseCompareHierarchyRowLetterCardCompactCardFromRecord(loaded.root);
}
