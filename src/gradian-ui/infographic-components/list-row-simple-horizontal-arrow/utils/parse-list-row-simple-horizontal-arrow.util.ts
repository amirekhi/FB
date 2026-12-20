import {
  loadInfographicComponentRecord,
  normalizeInfographicComponentId,
  parseInfographicListItems,
  readInfographicString,
} from '../../shared/parse-infographic-component-syntax.util';
import type { InfographicParseResult } from '../../shared/types';
import {
  INFOGRAPHIC_LIST_ROW_SIMPLE_HORIZONTAL_ARROW_ID,
  type InfographicListRowSimpleHorizontalArrowConfig,
} from '../types';

const ACCEPTED_IDS = new Set([
  INFOGRAPHIC_LIST_ROW_SIMPLE_HORIZONTAL_ARROW_ID,
  'list-row-simple-horizontal-arrow',
]);

export function parseListRowSimpleHorizontalArrowFromRecord(
  root: Record<string, unknown>,
): InfographicParseResult<InfographicListRowSimpleHorizontalArrowConfig> {
  const errors: string[] = [];
  const rawType =
    readInfographicString(root.componentType) ??
    INFOGRAPHIC_LIST_ROW_SIMPLE_HORIZONTAL_ARROW_ID;
  const normalized = normalizeInfographicComponentId(rawType);
  if (
    !ACCEPTED_IDS.has(rawType.toLowerCase()) &&
    normalized !== INFOGRAPHIC_LIST_ROW_SIMPLE_HORIZONTAL_ARROW_ID
  ) {
    errors.push(
      `componentType must be ${INFOGRAPHIC_LIST_ROW_SIMPLE_HORIZONTAL_ARROW_ID}`,
    );
  }

  const lists = parseInfographicListItems(
    root.lists ?? root.items ?? root.steps ?? root.sequences,
    errors,
  );
  if (lists.length === 0 && errors.length === 0) {
    errors.push('lists must include at least one step');
  }

  if (errors.length > 0) return { errors };

  return {
    config: {
      componentType: INFOGRAPHIC_LIST_ROW_SIMPLE_HORIZONTAL_ARROW_ID,
      title: readInfographicString(root.title),
      desc:
        readInfographicString(root.desc) ??
        readInfographicString(root.description) ??
        readInfographicString(root.subtitle),
      lists,
    },
    errors: [],
  };
}

export function parseListRowSimpleHorizontalArrowYaml(
  source: string,
): InfographicParseResult<InfographicListRowSimpleHorizontalArrowConfig> {
  const loaded = loadInfographicComponentRecord(source);
  if (!loaded.root) return { errors: loaded.errors };
  return parseListRowSimpleHorizontalArrowFromRecord(loaded.root);
}
