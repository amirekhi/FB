import {
  createEmptyFilterGroup,
  createFilterId,
  isFilterGroupEmpty,
  toGenoraFilterPayload,
} from '@/gradian-ui/data-display/utils/filter-group.util';
import type { FilterCondition, FilterGroup, GenoraFilterPayload } from '@/gradian-ui/data-display/types';

export interface BuildNotebookFilterInput {
  entityTypeId?: string;
  entityCategoryIds?: string[];
  additionalConditions?: FilterCondition[];
  /** Extra filter group from DataFilterDialog (AND-merged). */
  additionalGroup?: FilterGroup | null;
}

/**
 * Build a Genora-compatible filter for notebook type/category selection.
 */
export function buildNotebookFilter(
  input: BuildNotebookFilterInput,
): FilterGroup | null {
  const conditions: FilterCondition[] = [];

  const typeId = String(input.entityTypeId ?? '').trim();
  if (typeId) {
    conditions.push({
      id: createFilterId('cond'),
      column: 'entityType',
      operator: 'eq',
      value: [typeId],
      valueType: 'array',
    });
  }

  const categoryIds = (input.entityCategoryIds ?? [])
    .map((id) => String(id ?? '').trim())
    .filter(Boolean);
  if (categoryIds.length > 0) {
    conditions.push({
      id: createFilterId('cond'),
      column: 'entityCategory',
      operator: 'eq',
      value: categoryIds,
      valueType: 'array',
    });
  }

  for (const extra of input.additionalConditions ?? []) {
    if (extra?.column) conditions.push(extra);
  }

  const groups: FilterGroup[] = [];
  if (conditions.length > 0) {
    groups.push({
      id: createFilterId('group'),
      logicalOperator: 'and',
      conditions,
      groups: [],
    });
  }
  if (input.additionalGroup && !isFilterGroupEmpty(input.additionalGroup)) {
    groups.push(input.additionalGroup);
  }
  if (groups.length === 0) return null;

  const root = createEmptyFilterGroup('and');
  root.groups = groups;
  return root;
}

export function buildNotebookGenoraFilter(
  input: BuildNotebookFilterInput,
): GenoraFilterPayload | null {
  return toGenoraFilterPayload(buildNotebookFilter(input));
}
