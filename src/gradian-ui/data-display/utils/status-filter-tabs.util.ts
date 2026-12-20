import type { FilterGroup } from '../types';
import { cloneFilterGroup, createFilterId } from './filter-group.util';

export const STATUS_TAB_ALL = 'all';

export function extractStatusIdFromFilterValue(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim();
  if (Array.isArray(value) && value[0] != null) return extractStatusIdFromFilterValue(value[0]);
  if (typeof value === 'object' && value && 'id' in value) {
    return String((value as { id?: unknown }).id ?? '').trim();
  }
  return '';
}

/** Active status tab from the root filter group. Nested status filters stay as "all". */
export function getActiveStatusTabId(group: FilterGroup | null | undefined): string {
  if (!group) return STATUS_TAB_ALL;
  const ids = group.conditions
    .filter((condition) => condition.column === 'status' && Boolean(condition.column.trim()))
    .map((condition) => extractStatusIdFromFilterValue(condition.value))
    .filter(Boolean);
  if (ids.length === 1) return ids[0]!;
  return STATUS_TAB_ALL;
}

export function applyStatusTabToFilterGroup(
  group: FilterGroup,
  statusId: string,
  option?: { id: string; label?: string },
): FilterGroup {
  const next = cloneFilterGroup(group);
  next.conditions = next.conditions.filter((condition) => condition.column !== 'status');
  const selected = statusId.trim();
  if (!selected || selected === STATUS_TAB_ALL || !option?.id) {
    return next;
  }
  next.conditions.push({
    id: createFilterId('status-tab'),
    column: 'status',
    operator: 'eq',
    value: [{ id: option.id, label: option.label || option.id }],
  });
  return next;
}
