/**
 * Schema defaultViews helpers — named filter+sort+group presets for list pages.
 */

import type { FilterGroup, FilterItem } from '@/gradian-ui/data-display/types';
import type { SchemaDefaultView } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  cloneFilterGroup,
  createEmptyFilterGroup,
  countFilterLeaves,
  isFilterGroupEmpty,
  normalizeToFilterGroup,
  toGenoraFilterPayload,
} from '@/gradian-ui/data-display/utils/filter-group.util';
import { normalizeColorPickerValue } from '@/gradian-ui/form-builder/form-elements/utils/color-picker-options';

function filterPayloadKey(filter: FilterGroup | FilterItem[] | null | undefined): string {
  const group =
    filter == null ? createEmptyFilterGroup('and') : normalizeToFilterGroup(filter);
  return JSON.stringify(toGenoraFilterPayload(group) ?? null);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value);
}

export function normalizeSchemaDefaultView(raw: unknown): SchemaDefaultView | null {
  if (!isPlainObject(raw)) return null;
  const id = String(raw.id ?? '').trim();
  const name = String(raw.name ?? '').trim();
  if (!id || !name) return null;

  let filter: FilterGroup | null = null;
  if (raw.filter != null) {
    try {
      const group = normalizeToFilterGroup(raw.filter as FilterGroup);
      filter = isFilterGroupEmpty(group) ? null : group;
    } catch {
      filter = null;
    }
  }

  const sorting = Array.isArray(raw.sorting)
    ? raw.sorting
        .filter(
          (s): s is { column: string; isAscending: boolean } =>
            isPlainObject(s) && typeof s.column === 'string' && String(s.column).trim() !== '',
        )
        .map((s) => ({
          column: String(s.column),
          isAscending: typeof s.isAscending === 'boolean' ? s.isAscending : true,
        }))
    : [];

  const grouping = Array.isArray(raw.grouping)
    ? raw.grouping
        .filter(
          (g): g is { column: string } =>
            isPlainObject(g) && typeof g.column === 'string' && String(g.column).trim() !== '',
        )
        .map((g) => ({ column: String(g.column) }))
    : [];

  const iconRaw = typeof raw.icon === 'string' ? raw.icon.trim() : '';
  const colorRaw = normalizeColorPickerValue(raw.color);

  return {
    id,
    name,
    label: raw.label,
    ...(iconRaw ? { icon: iconRaw } : {}),
    ...(colorRaw ? { color: colorRaw } : {}),
    isDefault: raw.isDefault === true,
    filter,
    sorting,
    grouping,
  };
}

export function normalizeSchemaDefaultViews(raw: unknown): SchemaDefaultView[] {
  if (!Array.isArray(raw)) return [];
  const out: SchemaDefaultView[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const view = normalizeSchemaDefaultView(item);
    if (!view || seen.has(view.id)) continue;
    seen.add(view.id);
    out.push(view);
  }
  return out;
}

/** Ensure at most one isDefault (keeps first true; clears the rest). */
export function normalizeDefaultViewDefaults(
  views: SchemaDefaultView[],
): SchemaDefaultView[] {
  let sawDefault = false;
  return views.map((v) => {
    if (!v.isDefault) return { ...v, isDefault: false };
    if (sawDefault) return { ...v, isDefault: false };
    sawDefault = true;
    return { ...v, isDefault: true };
  });
}

/** Set or clear default. Pass null/undefined id to clear all defaults. */
export function setSchemaDefaultViewDefault(
  views: SchemaDefaultView[],
  viewId: string | null,
): SchemaDefaultView[] {
  const id = viewId?.trim() || null;
  return views.map((v) => ({
    ...v,
    isDefault: id != null && v.id === id,
  }));
}

export function getSchemaDefaultView(
  views: SchemaDefaultView[] | undefined,
): SchemaDefaultView | null {
  const list = normalizeSchemaDefaultViews(views);
  return list.find((v) => v.isDefault) ?? null;
}

export function createEmptySchemaDefaultView(
  id: string,
  name = 'New view',
): SchemaDefaultView {
  return {
    id,
    name,
    isDefault: false,
    filter: null,
    sorting: [],
    grouping: [],
  };
}

export function cloneSchemaDefaultView(view: SchemaDefaultView): SchemaDefaultView {
  return {
    ...view,
    filter: view.filter ? cloneFilterGroup(view.filter) : null,
    sorting: Array.isArray(view.sorting) ? view.sorting.map((s) => ({ ...s })) : [],
    grouping: Array.isArray(view.grouping) ? view.grouping.map((g) => ({ ...g })) : [],
  };
}

export function getDefaultViewFilterGroup(
  view: SchemaDefaultView | null | undefined,
): FilterGroup {
  if (!view?.filter) return createEmptyFilterGroup('and');
  return cloneFilterGroup(normalizeToFilterGroup(view.filter));
}

export function summarizeDefaultView(view: SchemaDefaultView): {
  filterCount: number;
  sortCount: number;
  groupCount: number;
} {
  return {
    filterCount: countFilterLeaves(view.filter),
    sortCount: view.sorting?.length ?? 0,
    groupCount: view.grouping?.length ?? 0,
  };
}

/**
 * Find a schema default view whose Genora filter payload matches the current filter
 * (IDs-only URL/JSON filters still match rich picker values).
 */
export function findMatchingSchemaDefaultView(
  views: SchemaDefaultView[] | undefined,
  filter: FilterGroup | FilterItem[] | null | undefined,
): SchemaDefaultView | null {
  const list = normalizeSchemaDefaultViews(views);
  if (list.length === 0) return null;
  const key = filterPayloadKey(filter);
  if (key === 'null') return null;
  const matches = list.filter((view) => view.filter && filterPayloadKey(view.filter) === key);
  if (matches.length === 0) return null;
  return matches.find((v) => v.isDefault) ?? matches[0] ?? null;
}

/**
 * When the current filter matches a schema default view, replace it with that view's
 * filter tree so picker chips keep labels (URL/Genora payloads are IDs-only).
 */
export function enrichFilterFromMatchingDefaultView(
  filter: FilterGroup | FilterItem[] | null | undefined,
  views: SchemaDefaultView[] | undefined,
): FilterGroup {
  const group =
    filter == null ? createEmptyFilterGroup('and') : normalizeToFilterGroup(filter);
  const match = findMatchingSchemaDefaultView(views, group);
  if (!match?.filter) return group;
  return getDefaultViewFilterGroup(match);
}
