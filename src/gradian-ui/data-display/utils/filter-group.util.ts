/**
 * Nested list filter helpers: migrate flat FilterItem[], serialize to Genora payload, leaf counts.
 */

import type {
  FilterCondition,
  FilterGroup,
  FilterItem,
  FilterLogicalOperator,
  GenoraFilterPayload,
} from '../types';
import { formatLocalDateIso } from '@/gradian-ui/shared/utils/date-utils';
import {
  parseDynamicDateExpression,
  resolveDynamicDateExpression,
} from '@/domains/business-rule-engine/utils/business-rule-dynamic-calculations';

export function createFilterId(prefix = 'filter'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createEmptyFilterCondition(
  column = '',
  operator = 'eq',
): FilterCondition {
  return {
    id: createFilterId('cond'),
    column,
    operator,
    value: undefined,
  };
}

export function createEmptyFilterGroup(
  logicalOperator: FilterLogicalOperator = 'and',
): FilterGroup {
  return {
    id: createFilterId('group'),
    logicalOperator,
    conditions: [],
    groups: [],
  };
}

/**
 * Dialog open default: root AND with one blank condition on the first layer
 * (list/table filters — direct conditions + nested groups).
 */
export function createRootFilterGroupWithBlankCondition(
  defaultOperator = 'eq',
): FilterGroup {
  const root = createEmptyFilterGroup('and');
  root.conditions = [createEmptyFilterCondition('', defaultOperator)];
  return root;
}

/**
 * Business-rule dialog default: root AND with one empty nested group.
 * Root never holds conditions; leaves live only in nested groups.
 */
export function createRootFilterGroupWithDefaultChildGroup(
  logicalOperator: FilterLogicalOperator = 'and',
): FilterGroup {
  const root = createEmptyFilterGroup(logicalOperator);
  root.groups = [createEmptyFilterGroup('and')];
  return root;
}

/**
 * Business-rule dialog root shape: move any root conditions into a nested group
 * and ensure at least one nested group exists. Nested groups keep their own conditions.
 */
export function ensureBusinessRuleDialogRoot(group: FilterGroup): FilterGroup {
  const next: FilterGroup = {
    ...group,
    conditions: Array.isArray(group.conditions) ? [...group.conditions] : [],
    groups: Array.isArray(group.groups) ? [...group.groups] : [],
  };

  if (next.conditions.length > 0) {
    const child = createEmptyFilterGroup(next.logicalOperator || 'and');
    child.conditions = next.conditions;
    next.conditions = [];
    next.groups = [child, ...next.groups];
  }

  if (next.groups.length === 0) {
    next.groups = [createEmptyFilterGroup('and')];
  }

  return next;
}

export function isFilterGroupEmpty(group: FilterGroup | null | undefined): boolean {
  if (!group) return true;
  const hasCondition = group.conditions.some((c) => Boolean(c.column?.trim()));
  if (hasCondition) return false;
  return !group.groups.some((g) => !isFilterGroupEmpty(g));
}

export function countFilterLeaves(group: FilterGroup | null | undefined): number {
  if (!group) return 0;
  const own = group.conditions.filter((c) => Boolean(c.column?.trim())).length;
  return own + group.groups.reduce((sum, g) => sum + countFilterLeaves(g), 0);
}

/** Legacy flat FilterItem[] → root AND group. */
export function wrapFlatFilterItems(items: FilterItem[] | null | undefined): FilterGroup {
  const root = createEmptyFilterGroup('and');
  if (!Array.isArray(items) || items.length === 0) return root;
  root.conditions = items.map((item) => ({
    id: item.id || createFilterId('cond'),
    column: item.column,
    operator: normalizeOperatorToGenora(item.operator),
    value: item.value,
  }));
  return root;
}

/** Accept FilterGroup or legacy FilterItem[] from persisted/parent state. */
export function normalizeToFilterGroup(
  value: FilterGroup | FilterItem[] | null | undefined,
): FilterGroup {
  if (!value) return createEmptyFilterGroup('and');
  if (Array.isArray(value)) return wrapFlatFilterItems(value);
  if (
    typeof value === 'object' &&
    Array.isArray((value as FilterGroup).conditions) &&
    Array.isArray((value as FilterGroup).groups)
  ) {
    return value as FilterGroup;
  }
  return createEmptyFilterGroup('and');
}

/** Map legacy app operator ids → Genora ids. */
export function normalizeOperatorToGenora(operator: string): string {
  const op = String(operator || '').trim();
  const map: Record<string, string> = {
    ne: 'neq',
    neq: 'neq',
    startsWith: 'starts_with',
    endsWith: 'ends_with',
    is_empty: 'is_blank',
    is_not_empty: 'is_not_blank',
    starts_with: 'starts_with',
    ends_with: 'ends_with',
    is_blank: 'is_blank',
    is_not_blank: 'is_not_blank',
    is_null: 'is_null',
    is_not_null: 'is_not_null',
  };
  return map[op] ?? op;
}

const NO_VALUE_OPS = new Set([
  'is_null',
  'is_not_null',
  'is_blank',
  'is_not_blank',
  'is_empty',
  'is_not_empty',
]);

export function operatorRequiresValue(operator: string): boolean {
  return !NO_VALUE_OPS.has(normalizeOperatorToGenora(operator));
}

function isEmptyFilterValue(value: unknown): boolean {
  if (value == null) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'object') {
    const v = value as { from?: unknown; to?: unknown };
    if ('from' in v || 'to' in v) {
      const fromEmpty =
        v.from == null || (typeof v.from === 'string' && v.from.trim() === '');
      const toEmpty =
        v.to == null || (typeof v.to === 'string' && v.to.trim() === '');
      return fromEmpty && toEmpty;
    }
    return false;
  }
  return false;
}

/** Infer Genora valueType for a leaf value. */
export function inferGenoraValueType(value: unknown): string | undefined {
  if (value == null) return undefined;
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return 'number';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'object') return 'object';
  return 'string';
}

/** Reject accidental String(object) corruption (`"[object Object]"`). */
function isCorruptStringBound(value: unknown): boolean {
  return typeof value === 'string' && value.trim() === '[object Object]';
}

/**
 * Coerce a between/gte/lte bound to a Genora scalar (ISO date / number / id).
 * Never returns a nested object — that became `"[object Object]"` in URLs.
 */
export function scalarizeFilterRangeBound(value: unknown): unknown {
  if (value == null) return undefined;
  if (isCorruptStringBound(value)) return undefined;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'boolean') return value;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    // Local yyyy-MM-dd — UTC slice shifts the calendar day in Iran (UTC+3:30).
    return formatLocalDateIso(value);
  }
  if (typeof value === 'string') {
    const s = value.trim();
    return s.length > 0 ? s : undefined;
  }
  if (typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    if ('from' in obj || 'to' in obj) {
      return (
        scalarizeFilterRangeBound(obj.from) ?? scalarizeFilterRangeBound(obj.to)
      );
    }
    if (obj.id != null) return scalarizeFilterRangeBound(obj.id);
    if (obj.value != null) return scalarizeFilterRangeBound(obj.value);
  }
  return undefined;
}

/** Extract scalar / id from picker-like option objects for Genora. */
export function normalizeFilterValueForGenora(value: unknown): unknown {
  if (value == null) return value;
  if (isCorruptStringBound(value)) return undefined;
  if (Array.isArray(value)) {
    return value.map((item) => {
      if (item != null && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        if (obj.id != null) return obj.id;
        if (obj.value != null) return obj.value;
      }
      return item;
    });
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if ('from' in obj || 'to' in obj) {
      const from = scalarizeFilterRangeBound(obj.from);
      const to = scalarizeFilterRangeBound(obj.to);
      const range: { from?: unknown; to?: unknown } = {};
      if (from !== undefined) range.from = from;
      if (to !== undefined) range.to = to;
      return range;
    }
    if (obj.id != null) return obj.id;
    if (obj.value != null) return obj.value;
  }
  return value;
}

function conditionToGenora(
  condition: FilterCondition,
): GenoraFilterPayload['conditions'][number] | null {
  const property = String(condition.column || '').trim();
  if (!property) return null;
  const operator = normalizeOperatorToGenora(condition.operator || 'eq');
  if (operator === 'between') {
    return betweenToGenoraCondition(condition);
  }
  const row: GenoraFilterPayload['conditions'][number] = {
    property,
    operator,
  };
  if (operatorRequiresValue(operator)) {
    const looksDynamic =
      String(condition.valueType || '').toLowerCase() === 'dynamic' ||
      parseDynamicDateExpression(condition.value).isDynamic;
    if (looksDynamic) {
      // List/API filters need concrete dates; keep expression only if unresolvable (e.g. day-of-month).
      const resolved = resolveDynamicDateExpression(condition.value);
      row.value = resolved ?? condition.value;
      row.valueType = inferGenoraValueType(row.value) ?? 'string';
      return row;
    }
    const normalized = normalizeFilterValueForGenora(condition.value);
    if (
      normalized != null &&
      typeof normalized === 'object' &&
      !Array.isArray(normalized) &&
      ('from' in (normalized as object) || 'to' in (normalized as object))
    ) {
      // gte/lte widgets may still hold {from,to}; pick the bound for the operator.
      const range = normalized as { from?: unknown; to?: unknown };
      const bound =
        operator === 'lte' || operator === 'lt'
          ? (range.to ?? range.from)
          : (range.from ?? range.to);
      row.value = bound;
      row.valueType = inferGenoraValueType(bound) ?? 'string';
    } else {
      row.value = normalized;
      row.valueType = inferGenoraValueType(normalized) ?? 'string';
    }
  }
  return row;
}

/** Emit Genora BRE `between` with scalar {from,to} (matches ask_graph / CH). */
function betweenToGenoraCondition(
  condition: FilterCondition,
): GenoraFilterPayload['conditions'][number] | null {
  const property = String(condition.column || '').trim();
  if (!property) return null;
  const range =
    condition.value != null && typeof condition.value === 'object'
      ? (condition.value as { from?: unknown; to?: unknown })
      : null;
  if (!range) return null;
  const from = scalarizeFilterRangeBound(range.from);
  const to = scalarizeFilterRangeBound(range.to);
  if (from === undefined && to === undefined) return null;
  const value: { from?: unknown; to?: unknown } = {};
  if (from !== undefined) value.from = from;
  if (to !== undefined) value.to = to;
  return {
    property,
    operator: 'between',
    valueType: 'object',
    value,
  };
}

export type ToGenoraFilterPayloadOptions = {
  /**
   * Keep empty nested groups in the payload (business-rule dialog).
   * List filters still omit empty groups so `?filter=` stays compact.
   */
  preserveEmptyGroups?: boolean;
};

/** Serialize UI tree → Genora GET ?filter= JSON (recursive). */
export function toGenoraFilterPayload(
  group: FilterGroup | null | undefined,
  options?: ToGenoraFilterPayloadOptions,
): GenoraFilterPayload | null {
  if (!group) return null;
  const preserveEmptyGroups = options?.preserveEmptyGroups === true;
  if (!preserveEmptyGroups && isFilterGroupEmpty(group)) return null;

  const conditions: GenoraFilterPayload['conditions'] = [];
  const groups: GenoraFilterPayload[] = [];

  for (const c of group.conditions) {
    const row = conditionToGenora(c);
    if (row) conditions.push(row);
  }

  for (const nested of group.groups || []) {
    const payload = toGenoraFilterPayload(nested, options);
    if (payload) {
      groups.push(payload);
    } else if (preserveEmptyGroups) {
      groups.push({
        conditions: [],
        logicalOperator: nested.logicalOperator || 'and',
      });
    }
  }

  if (!preserveEmptyGroups && conditions.length === 0 && groups.length === 0) {
    return null;
  }

  const payload: GenoraFilterPayload = {
    conditions,
    logicalOperator: group.logicalOperator || 'and',
  };
  if (groups.length > 0) {
    payload.groups = groups;
  }
  return payload;
}

function genoraConditionToUi(
  condition: GenoraFilterPayload['conditions'][number],
): FilterCondition {
  const operator = normalizeOperatorToGenora(String(condition.operator ?? 'eq'));
  let value = condition.value;
  if (isCorruptStringBound(value)) {
    value = undefined;
  } else if (
    operator === 'between' &&
    value != null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  ) {
    value = normalizeFilterValueForGenora(value);
  }
  return {
    id: createFilterId('cond'),
    column: String(condition.property ?? ''),
    operator,
    value,
    valueType: condition.valueType,
  };
}

/**
 * Collapse same-property gte+lte (or gt+lt) scalars into one UI `between` row.
 * Also folds a nested AND group that is only dueDate gte+lte (legacy expand).
 */
function mergeGteLteIntoBetween(
  conditions: FilterCondition[],
): FilterCondition[] {
  if (conditions.length < 2) return conditions;
  const byProp = new Map<
    string,
    { from?: FilterCondition; to?: FilterCondition; rest: FilterCondition[] }
  >();
  const order: string[] = [];
  const passthrough: FilterCondition[] = [];

  for (const cond of conditions) {
    const prop = String(cond.column || '').trim();
    const op = normalizeOperatorToGenora(cond.operator || '');
    if (!prop || (op !== 'gte' && op !== 'gt' && op !== 'lte' && op !== 'lt')) {
      passthrough.push(cond);
      continue;
    }
    if (!byProp.has(prop)) {
      byProp.set(prop, { rest: [] });
      order.push(prop);
    }
    const slot = byProp.get(prop)!;
    if (op === 'gte' || op === 'gt') {
      if (slot.from) slot.rest.push(slot.from);
      slot.from = cond;
    } else {
      if (slot.to) slot.rest.push(slot.to);
      slot.to = cond;
    }
  }

  const merged: FilterCondition[] = [...passthrough];
  for (const prop of order) {
    const slot = byProp.get(prop)!;
    if (slot.from && slot.to) {
      const from = scalarizeFilterRangeBound(slot.from.value);
      const to = scalarizeFilterRangeBound(slot.to.value);
      merged.push({
        id: createFilterId('cond'),
        column: prop,
        operator: 'between',
        valueType: 'object',
        value: {
          ...(from !== undefined ? { from } : {}),
          ...(to !== undefined ? { to } : {}),
        },
      });
      merged.push(...slot.rest);
    } else {
      if (slot.from) merged.push(slot.from);
      if (slot.to) merged.push(slot.to);
      merged.push(...slot.rest);
    }
  }
  return merged;
}

/**
 * Legacy expand put between as a nested AND of gte+lte — fold that back to one
 * between condition when the nested group has no further nesting.
 */
function foldLegacyBetweenGroups(group: FilterGroup): FilterGroup {
  const foldedGroups: FilterGroup[] = [];
  const extraConditions: FilterCondition[] = [];

  for (const nested of group.groups || []) {
    const folded = foldLegacyBetweenGroups(nested);
    const onlyLeaves =
      folded.groups.length === 0 &&
      folded.logicalOperator === 'and' &&
      folded.conditions.length >= 1 &&
      folded.conditions.length <= 2;
    if (onlyLeaves) {
      const merged = mergeGteLteIntoBetween(folded.conditions);
      if (
        merged.length === 1 &&
        normalizeOperatorToGenora(merged[0].operator) === 'between'
      ) {
        extraConditions.push(merged[0]);
        continue;
      }
    }
    foldedGroups.push(folded);
  }

  return {
    ...group,
    conditions: mergeGteLteIntoBetween([
      ...group.conditions,
      ...extraConditions,
    ]),
    groups: foldedGroups,
  };
}

/** Hydrate Genora payload (or URL JSON) → UI FilterGroup. */
export function fromGenoraFilterPayload(
  payload: GenoraFilterPayload | null | undefined,
): FilterGroup {
  if (!payload || typeof payload !== 'object') {
    return createEmptyFilterGroup('and');
  }
  const logical = String(payload.logicalOperator || 'and').toLowerCase();
  const logicalOperator: FilterLogicalOperator =
    logical === 'or' || logical === 'not' ? logical : 'and';

  const conditions = Array.isArray(payload.conditions)
    ? payload.conditions.map(genoraConditionToUi)
    : [];
  const groups = Array.isArray(payload.groups)
    ? payload.groups.map(fromGenoraFilterPayload)
    : [];

  return foldLegacyBetweenGroups({
    id: createFilterId('group'),
    logicalOperator,
    conditions,
    groups,
  });
}

export function parseGenoraFilterFromUrlParam(
  raw: string | null | undefined,
): FilterGroup | null {
  if (!raw || !String(raw).trim()) return null;
  try {
    const parsed = JSON.parse(String(raw)) as GenoraFilterPayload;
    const group = fromGenoraFilterPayload(parsed);
    return isFilterGroupEmpty(group) ? null : group;
  } catch {
    try {
      const decoded = decodeURIComponent(String(raw));
      const parsed = JSON.parse(decoded) as GenoraFilterPayload;
      const group = fromGenoraFilterPayload(parsed);
      return isFilterGroupEmpty(group) ? null : group;
    } catch {
      return null;
    }
  }
}

/** JSON string for URLSearchParams.set('filter', ...) — do not pre-encode. */
export function encodeGenoraFilterForUrl(
  group: FilterGroup | null | undefined,
): string | null {
  const payload = toGenoraFilterPayload(group);
  if (!payload) return null;
  return JSON.stringify(payload);
}

/** Validate all leaf conditions that have a column selected. */
export function validateFilterGroup(group: FilterGroup): string[] {
  const errors: string[] = [];

  const walk = (g: FilterGroup) => {
    for (const c of g.conditions) {
      if (!c.column?.trim()) continue;
      if (!c.operator?.trim()) {
        errors.push(c.id);
        continue;
      }
      if (operatorRequiresValue(c.operator) && isEmptyFilterValue(c.value)) {
        errors.push(c.id);
      }
    }
    g.groups.forEach(walk);
  };

  walk(group);
  return errors;
}

export type GenoraFilterJsonValidation =
  | { ok: true; payload: GenoraFilterPayload }
  | { ok: false; reason: 'empty' | 'parse' | 'shape' };

function isGenoraFilterShape(value: unknown): value is GenoraFilterPayload {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const obj = value as Record<string, unknown>;
  const hasConditions = Array.isArray(obj.conditions);
  const hasGroups = Array.isArray(obj.groups);
  if (!hasConditions && !hasGroups) return false;
  if (hasConditions && !Array.isArray(obj.conditions)) return false;
  if (obj.groups != null && !Array.isArray(obj.groups)) return false;
  if (hasGroups) {
    for (const g of obj.groups as unknown[]) {
      if (!isGenoraFilterShape(g) && !(g && typeof g === 'object' && Array.isArray((g as GenoraFilterPayload).conditions))) {
        // Allow nested objects that at least look like groups (conditions array optional if nested groups)
        if (!g || typeof g !== 'object') return false;
        const nested = g as Record<string, unknown>;
        if (nested.conditions != null && !Array.isArray(nested.conditions)) return false;
        if (nested.groups != null && !Array.isArray(nested.groups)) return false;
      }
    }
  }
  return true;
}

/** Parse + shape-check Advanced JSON for Genora list filters. */
export function validateGenoraFilterJson(raw: string): GenoraFilterJsonValidation {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return { ok: false, reason: 'empty' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, reason: 'parse' };
  }
  if (!isGenoraFilterShape(parsed)) {
    return { ok: false, reason: 'shape' };
  }
  // Normalize empty conditions
  const payload = parsed as GenoraFilterPayload;
  if (!Array.isArray(payload.conditions)) {
    payload.conditions = [];
  }
  return { ok: true, payload };
}

export function cloneFilterGroup(group: FilterGroup): FilterGroup {
  if (typeof structuredClone === 'function') {
    return structuredClone(group);
  }
  return JSON.parse(JSON.stringify(group)) as FilterGroup;
}

export function updateGroupInTree(
  root: FilterGroup,
  groupId: string,
  updater: (group: FilterGroup) => FilterGroup,
): FilterGroup {
  if (root.id === groupId) return updater(root);
  return {
    ...root,
    groups: root.groups.map((g) => updateGroupInTree(g, groupId, updater)),
  };
}

export function removeGroupFromTree(root: FilterGroup, groupId: string): FilterGroup {
  return {
    ...root,
    groups: root.groups
      .filter((g) => g.id !== groupId)
      .map((g) => removeGroupFromTree(g, groupId)),
  };
}
