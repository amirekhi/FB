/**
 * Match entity rows against flat list query params such as `?entityType=ID`
 * (array-of-{id} fields, single {id} objects, or primitives).
 */

import { GENORA_LIST_CONTROL_QUERY_KEYS } from '@/gradian-ui/data-display/utils/fold-flat-query-params-into-genora-filter.util';

/** Extra keys used by hierarchy endpoints — never treat as instance field filters. */
export const HIERARCHY_CONTROL_QUERY_KEYS = new Set([
  'scope',
  'parentId',
  'includeHasChildren',
  'includeDeleted',
  'page',
  'limit',
  'tenantIds',
  'allTenants',
  'companyId',
  'companyIds',
]);

function splitCommaIds(raw: string): string[] {
  return raw
    .split(',')
    .map((v) => v.trim())
    .filter((v) => v.length > 0);
}

function extractComparableIds(value: unknown): string[] {
  if (value == null) return [];
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    const id = String(value).trim();
    return id ? [id] : [];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item) => extractComparableIds(item));
  }
  if (typeof value === 'object' && 'id' in (value as object)) {
    const id = (value as { id?: unknown }).id;
    if (id == null) return [];
    return [String(id)];
  }
  return [];
}

export function isFlatFieldFilterQueryKey(key: string): boolean {
  return !GENORA_LIST_CONTROL_QUERY_KEYS.has(key) && !HIERARCHY_CONTROL_QUERY_KEYS.has(key);
}

/** Keep only keys that should act as instance field filters. */
export function pickFlatFieldFilterParams(
  params?: Record<string, string | number | boolean | null | undefined> | null,
): Record<string, string> {
  if (!params || typeof params !== 'object') return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (!isFlatFieldFilterQueryKey(key)) continue;
    if (value === undefined || value === null) continue;
    const raw = String(value).trim();
    if (!raw) continue;
    out[key] = raw;
  }
  return out;
}

export function entityMatchesFlatFieldFilters(
  entity: Record<string, unknown> | null | undefined,
  filters: Record<string, string> | null | undefined,
): boolean {
  if (!filters || Object.keys(filters).length === 0) return true;
  if (!entity || typeof entity !== 'object') return false;

  for (const [key, raw] of Object.entries(filters)) {
    if (!isFlatFieldFilterQueryKey(key)) continue;
    const requested = splitCommaIds(raw);
    if (requested.length === 0) continue;

    const fieldIds = extractComparableIds(entity[key]);
    if (fieldIds.length === 0) return false;
    if (!requested.some((id) => fieldIds.includes(id))) return false;
  }
  return true;
}

export function filterEntitiesByFlatFieldFilters<T extends Record<string, unknown>>(
  entities: T[],
  filters: Record<string, string> | null | undefined,
): T[] {
  if (!filters || Object.keys(filters).length === 0) return entities;
  return entities.filter((row) => entityMatchesFlatFieldFilters(row, filters));
}
