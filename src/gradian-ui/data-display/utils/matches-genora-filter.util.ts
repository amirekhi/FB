/**
 * Demo / local JSON matcher for Genora GET /api/data?filter= payloads.
 * Mirrors Genora instances.service matchesFilterConditions, with extra key
 * resolution (field id → name / camelCase) so picker fields like part-id work
 * against rows that store `part` / `partId`.
 */

import type { GenoraFilterPayload } from '@/gradian-ui/data-display/types';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { resolveFieldById } from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import { toCamelCase } from '@/gradian-ui/shared/utils/text-utils';

const ISO_DATE_PREFIX_RE = /^(\d{4}-\d{2}-\d{2})/;

function isoDatePrefix(value: unknown): string | undefined {
  if (value == null || typeof value === 'object') return undefined;
  const s = String(value).trim();
  if (!s) return undefined;
  return ISO_DATE_PREFIX_RE.exec(s)?.[1];
}

function compareIsoDateAware(
  fieldValue: unknown,
  bound: unknown,
  operator: 'gt' | 'gte' | 'lt' | 'lte',
): boolean | undefined {
  const fieldDate = isoDatePrefix(fieldValue);
  const boundDate = isoDatePrefix(bound);
  if (!fieldDate || !boundDate) return undefined;
  if (operator === 'gt') return fieldDate > boundDate;
  if (operator === 'gte') return fieldDate >= boundDate;
  if (operator === 'lt') return fieldDate < boundDate;
  return fieldDate <= boundDate;
}

export function parseGenoraFilterParam(
  raw: unknown,
): GenoraFilterPayload | null {
  if (raw == null || raw === '') return null;

  if (typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as GenoraFilterPayload;
    if (Array.isArray(obj.conditions) || Array.isArray(obj.groups)) {
      return obj;
    }
    return null;
  }

  if (typeof raw !== 'string') return null;
  const tryParse = (text: string): GenoraFilterPayload | null => {
    try {
      const parsed = JSON.parse(text) as GenoraFilterPayload;
      if (
        parsed &&
        typeof parsed === 'object' &&
        (Array.isArray(parsed.conditions) || Array.isArray(parsed.groups))
      ) {
        return parsed;
      }
    } catch {
      /* ignore */
    }
    return null;
  };

  return tryParse(raw) ?? tryParse(decodeURIComponent(raw));
}

function extractIds(value: unknown): string[] {
  if (value == null) return [];
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    const id = String(value).trim();
    return id ? [id] : [];
  }
  if (Array.isArray(value)) {
    const ids: string[] = [];
    for (const item of value) ids.push(...extractIds(item));
    return ids;
  }
  if (typeof value === 'object') {
    const row = value as Record<string, unknown>;
    const ids: string[] = [];
    // Collect all identity-like keys (id may be ULID while businessId is the filter target)
    for (const key of ['id', 'businessId', 'uuid', 'userId', 'user_id']) {
      ids.push(...extractIds(row[key]));
    }
    return [...new Set(ids)];
  }
  return [];
}

function optionLabelText(item: Record<string, unknown>): string {
  for (const key of ['label', 'name', 'title', 'displayName', 'text']) {
    const v = item[key];
    if (typeof v === 'string' || typeof v === 'number') return String(v);
  }
  return '';
}

/** Prefer human labels for contains / starts_with / ends_with on option objects. */
function normalizeFieldValueForTextMatch(value: unknown): string | null | undefined {
  if (value === null || value === undefined) return value as null | undefined;
  if (Array.isArray(value)) {
    if (value.length === 0) return '';
    if (
      value.every(
        (item) => item && typeof item === 'object' && !Array.isArray(item),
      )
    ) {
      return value
        .map((item) => optionLabelText(item as Record<string, unknown>))
        .filter(Boolean)
        .join(' ')
        .trim();
    }
    return value.map((v) => String(v)).join(' ');
  }
  if (typeof value === 'object') {
    const label = optionLabelText(value as Record<string, unknown>);
    if (label) return label;
    return JSON.stringify(value);
  }
  return String(value);
}

/** Genora-style flatten for string operators (contains, starts_with, …). */
function normalizeFieldValue(value: unknown): string | null | undefined {
  if (value === null || value === undefined) return value as null | undefined;
  if (Array.isArray(value)) {
    if (value.length === 0) return '';
    if (
      value.every(
        (item) => item && typeof item === 'object' && !Array.isArray(item),
      )
    ) {
      return value
        .flatMap((item) => Object.values(item as Record<string, unknown>))
        .filter((v) => typeof v === 'string' || typeof v === 'number')
        .map((v) => String(v))
        .join(' ')
        .trim();
    }
    return value.map((v) => String(v)).join(' ');
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return String(value);
}

/**
 * Resolve entity storage key for a Genora filter property.
 * Prefer schema field `name` (e.g. part) over camelCase(id) (partId) so stale
 * sidecar keys don't win over the enriched picker value.
 */
function getPropertyValue(
  entity: Record<string, unknown>,
  property: string,
  schema?: FormSchema | null,
): unknown {
  if (!property) return undefined;

  const ordered: string[] = [];
  const push = (key: string | null | undefined) => {
    const k = String(key ?? '').trim();
    if (!k || ordered.includes(k)) return;
    ordered.push(k);
  };

  const byId = schema?.fields?.length ? resolveFieldById(schema, property) : null;
  const byName = schema?.fields?.find(
    (f) => f.name === property || toCamelCase(f.name || '') === property,
  );

  // 1) Schema field name (canonical demo/storage key after enrichment)
  if (byId?.name) {
    push(String(byId.name));
    push(toCamelCase(String(byId.name)));
  }
  if (byName?.name) {
    push(byName.name);
    push(toCamelCase(byName.name));
  }

  // 2) Exact property / field id
  push(property);
  if (byId?.id) push(String(byId.id));
  if (byName?.id) push(byName.id);

  // 3) camelCase fallbacks (e.g. part-id → partId) — last resort
  push(toCamelCase(property));
  if (byId?.id) push(toCamelCase(String(byId.id)));
  if (byName?.id) push(toCamelCase(byName.id));

  for (const key of ordered) {
    if (
      Object.prototype.hasOwnProperty.call(entity, key) &&
      entity[key] !== undefined
    ) {
      return entity[key];
    }
  }

  const path = property.split('.').filter(Boolean);
  if (path.length > 1) {
    let current: unknown = entity;
    for (const segment of path) {
      if (current && typeof current === 'object' && segment in (current as object)) {
        current = (current as Record<string, unknown>)[segment];
      } else {
        current = undefined;
        break;
      }
    }
    if (current !== undefined) return current;
  }

  return undefined;
}

function expectedAsList(expected: unknown): string[] {
  if (expected == null) return [];
  if (Array.isArray(expected)) {
    return expected.flatMap((v) => extractIds(v).map((id) => id.toLowerCase()));
  }
  return extractIds(expected).map((id) => id.toLowerCase());
}

function matchesSingleCondition(
  entity: Record<string, unknown>,
  condition: GenoraFilterPayload['conditions'][number],
  schema?: FormSchema | null,
): boolean {
  if (!condition?.property || !condition?.operator) return true;

  const operator = String(condition.operator).toLowerCase();
  const rawFieldValue = getPropertyValue(entity, condition.property, schema);
  const isTextMatch =
    operator === 'contains' ||
    operator === 'starts_with' ||
    operator === 'startswith' ||
    operator === 'ends_with' ||
    operator === 'endswith';
  const comparableFieldValue = isTextMatch
    ? normalizeFieldValueForTextMatch(rawFieldValue)
    : normalizeFieldValue(rawFieldValue);
  const expectedValue = condition.value;
  const fieldIds = extractIds(rawFieldValue).map((id) => id.toLowerCase());
  const expectedIds = expectedAsList(expectedValue);

  if (operator === 'is_null') {
    return comparableFieldValue === null || comparableFieldValue === undefined;
  }
  if (operator === 'is_not_null') {
    return comparableFieldValue !== null && comparableFieldValue !== undefined;
  }
  if (operator === 'is_blank') {
    return (
      comparableFieldValue === null ||
      comparableFieldValue === undefined ||
      String(comparableFieldValue).trim() === ''
    );
  }
  if (operator === 'is_not_blank') {
    return (
      comparableFieldValue !== null &&
      comparableFieldValue !== undefined &&
      String(comparableFieldValue).trim() !== ''
    );
  }

  if (comparableFieldValue === null || comparableFieldValue === undefined) {
    // Picker stored only as ids still counts as present
    if (fieldIds.length === 0) return false;
  }

  // Id-set aware eq / neq / in / not_in (demo picker arrays)
  if (
    (operator === 'eq' || operator === 'neq' || operator === 'in' || operator === 'not_in') &&
    fieldIds.length > 0 &&
    expectedIds.length > 0
  ) {
    const overlap = expectedIds.some((id) => fieldIds.includes(id));
    if (operator === 'eq' || operator === 'in') return overlap;
    if (operator === 'neq' || operator === 'not_in') return !overlap;
  }

  if (comparableFieldValue === null || comparableFieldValue === undefined) {
    return false;
  }

  const lhs = String(comparableFieldValue).toLowerCase();
  const rhs =
    expectedValue === null || expectedValue === undefined
      ? ''
      : Array.isArray(expectedValue) && expectedValue.length === 1
        ? String(expectedValue[0]).toLowerCase()
        : String(expectedValue).toLowerCase();

  switch (operator) {
    case 'eq':
      return lhs === rhs;
    case 'neq':
      return lhs !== rhs;
    case 'contains':
      return lhs.includes(rhs);
    case 'starts_with':
      return lhs.startsWith(rhs);
    case 'ends_with':
      return lhs.endsWith(rhs);
    case 'in': {
      const values = Array.isArray(expectedValue) ? expectedValue : [expectedValue];
      return values.map((v) => String(v).toLowerCase()).includes(lhs);
    }
    case 'not_in': {
      const values = Array.isArray(expectedValue) ? expectedValue : [expectedValue];
      return !values.map((v) => String(v).toLowerCase()).includes(lhs);
    }
    case 'between': {
      const range =
        expectedValue != null &&
        typeof expectedValue === 'object' &&
        !Array.isArray(expectedValue)
          ? (expectedValue as { from?: unknown; to?: unknown })
          : null;
      if (!range) return false;
      const fieldDate = isoDatePrefix(comparableFieldValue);
      const fromDate = isoDatePrefix(range.from);
      const toDate = isoDatePrefix(range.to);
      if (fieldDate && (fromDate || toDate)) {
        if (fromDate && fieldDate < fromDate) return false;
        if (toDate && fieldDate > toDate) return false;
        return true;
      }
      const fieldStr = String(comparableFieldValue ?? '').toLowerCase();
      if (!fieldStr.trim()) return false;
      const fromStr =
        range.from != null ? String(range.from).toLowerCase() : undefined;
      const toStr =
        range.to != null ? String(range.to).toLowerCase() : undefined;
      if (fromStr && fieldStr < fromStr) return false;
      if (toStr && fieldStr > toStr) return false;
      return true;
    }
    case 'gt':
    case 'gte':
    case 'lt':
    case 'lte': {
      let bound: unknown = Array.isArray(expectedValue)
        ? expectedValue[0]
        : expectedValue;
      if (
        bound != null &&
        typeof bound === 'object' &&
        !Array.isArray(bound)
      ) {
        const range = bound as { from?: unknown; to?: unknown };
        bound =
          operator === 'lte' || operator === 'lt'
            ? (range.to ?? range.from)
            : (range.from ?? range.to);
      }
      const dateCmp = compareIsoDateAware(
        comparableFieldValue,
        bound,
        operator,
      );
      if (dateCmp !== undefined) return dateCmp;
      const leftNumber = Number(comparableFieldValue);
      const rightNumber = Number(bound);
      if (Number.isFinite(leftNumber) && Number.isFinite(rightNumber)) {
        if (operator === 'gt') return leftNumber > rightNumber;
        if (operator === 'gte') return leftNumber >= rightNumber;
        if (operator === 'lt') return leftNumber < rightNumber;
        return leftNumber <= rightNumber;
      }
      const boundStr = String(bound ?? '').toLowerCase();
      if (!lhs.trim() || !boundStr.trim()) return false;
      if (operator === 'gt') return lhs > boundStr;
      if (operator === 'gte') return lhs >= boundStr;
      if (operator === 'lt') return lhs < boundStr;
      return lhs <= boundStr;
    }
    default:
      return false;
  }
}

export function entityMatchesGenoraFilter(
  entity: Record<string, unknown>,
  filter: GenoraFilterPayload | null | undefined,
  schema?: FormSchema | null,
): boolean {
  if (!filter) return true;

  const conditions = Array.isArray(filter.conditions) ? filter.conditions : [];
  const groups = Array.isArray(filter.groups) ? filter.groups : [];
  if (conditions.length === 0 && groups.length === 0) return true;

  const logicalOperator = String(filter.logicalOperator || 'and').toLowerCase();
  const results = [
    ...conditions.map((condition) =>
      matchesSingleCondition(entity, condition, schema),
    ),
    ...groups.map((group) => entityMatchesGenoraFilter(entity, group, schema)),
  ];

  if (results.length === 0) return true;
  if (logicalOperator === 'or') return results.some(Boolean);
  if (logicalOperator === 'not') return !results.some(Boolean);
  return results.every(Boolean);
}

export function filterEntitiesByGenoraFilter<T extends Record<string, unknown>>(
  entities: T[],
  filter: GenoraFilterPayload | null | undefined,
  schema?: FormSchema | null,
): T[] {
  if (!filter) return entities;
  return entities.filter((entity) =>
    entityMatchesGenoraFilter(entity, filter, schema),
  );
}
