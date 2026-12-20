/**
 * Demo/local JSON lists accept flat field query params (`?entityType=ID`).
 * Genora GET /api/data/:schema only applies field filters via `?filter=` JSON.
 * Fold unknown flat keys into Genora filter conditions before proxying.
 */

import type { GenoraFilterPayload } from '@/gradian-ui/data-display/types';
import { parseGenoraFilterParam } from '@/gradian-ui/data-display/utils/matches-genora-filter.util';

/**
 * BFF-only cache controls (see shouldBypassCatalogCache).
 * Never fold into Genora `filter`, and strip before proxying upstream —
 * Genora does not use them; freshness comes from skipping Redis on the BFF.
 */
export const BFF_ONLY_CACHE_QUERY_KEYS = new Set([
  'nocache',
  'skipCache',
  'skip-cache',
  'cacheBust',
  'refresh',
  '_t',
]);

/** Query keys that are list/API controls — never treat as instance field filters. */
export const GENORA_LIST_CONTROL_QUERY_KEYS = new Set([
  'search',
  'page',
  'limit',
  'sortBy',
  'sortOrder',
  'sortArray',
  'includeIds',
  'excludeIds',
  'companyId',
  'companyIds',
  'createdByIds',
  'assignedToIds',
  'tenantIds',
  'allowDataRelatedTenants',
  'allowDataRelatedCompanies',
  'allTenants',
  'includeDeleted',
  'fromDueDate',
  'toDueDate',
  'calendarOverlap',
  'calendarStartField',
  'calendarDueField',
  'filter',
  'filterArray',
  'vertices',
  'includeAuditTrail',
  'includeAllFields',
  'includeRelationCalculations',
  'includeListRelationCalculations',
  'includeFieldEnrichment',
  'includeAncestors',
  'calculationArray',
  'includeEngagementCounts',
  'parameterType',
  'direction',
  'locale',
  ...BFF_ONLY_CACHE_QUERY_KEYS,
]);

/** Cap when bumping `limit` for includeIds hydrate so URLs stay bounded. */
const INCLUDE_IDS_LIMIT_CAP = 500;

function splitCommaIds(raw: string): string[] {
  return raw
    .split(',')
    .map((v) => v.trim())
    .filter((v) => v.length > 0);
}

function conditionFromFlatParam(
  property: string,
  rawValue: string,
): GenoraFilterPayload['conditions'][number] | null {
  const ids = splitCommaIds(rawValue);
  if (ids.length === 0) return null;
  return {
    property,
    operator: 'eq',
    value: ids,
    valueType: 'array',
  };
}

function parseIncludeIdsFromSearchParams(params: URLSearchParams): string[] {
  const fromCsv = params.get('includeIds');
  const fromCsvIds = fromCsv ? splitCommaIds(fromCsv) : [];
  const fromArray = params
    .getAll('includeIds[]')
    .flatMap((v) => splitCommaIds(v))
    .filter(Boolean);
  return [...new Set([...fromCsvIds, ...fromArray])];
}

function mergeConditionsIntoFilter(
  existing: GenoraFilterPayload | null,
  folded: NonNullable<GenoraFilterPayload['conditions']>,
): GenoraFilterPayload {
  if (!existing) {
    return {
      conditions: folded,
      logicalOperator: 'and',
    };
  }
  if (
    (!existing.conditions || existing.conditions.length === 0) &&
    (!existing.groups || existing.groups.length === 0)
  ) {
    return {
      conditions: folded,
      logicalOperator: existing.logicalOperator || 'and',
    };
  }
  // Preserve existing tree as a nested group; AND with new conditions.
  return {
    conditions: folded,
    logicalOperator: 'and',
    groups: [existing],
  };
}

function applyFoldedConditions(
  params: URLSearchParams,
  folded: NonNullable<GenoraFilterPayload['conditions']>,
): void {
  if (folded.length === 0) return;
  const existing = parseGenoraFilterParam(params.get('filter'));
  const merged = mergeConditionsIntoFilter(existing, folded);
  params.set('filter', JSON.stringify(merged));
}

/**
 * Mutates/copies search params: moves flat field filters into `filter` JSON
 * (AND-merged with any existing filter). Strips BFF-only cache keys so they
 * are not forwarded to Genora. Also folds `includeIds` into an `id` filter
 * (Genora ignores the flat includeIds control key). Returns a new URLSearchParams.
 */
export function foldFlatFieldQueryParamsIntoGenoraFilter(
  searchParams: URLSearchParams | Record<string, string>,
): URLSearchParams {
  const next =
    searchParams instanceof URLSearchParams
      ? new URLSearchParams(searchParams)
      : new URLSearchParams(Object.entries(searchParams));

  // Drop before fold/proxy — Redis bypass already read the original request.
  for (const key of BFF_ONLY_CACHE_QUERY_KEYS) {
    next.delete(key);
  }

  const folded: NonNullable<GenoraFilterPayload['conditions']> = [];
  const keysToDelete: string[] = [];

  next.forEach((value, key) => {
    if (GENORA_LIST_CONTROL_QUERY_KEYS.has(key)) return;
    const condition = conditionFromFlatParam(key, value);
    if (!condition) return;
    folded.push(condition);
    keysToDelete.push(key);
  });

  for (const key of keysToDelete) {
    next.delete(key);
  }

  applyFoldedConditions(next, folded);

  // includeIds is a list-control key (not a schema field). Genora ignores it
  // unless folded into filter on business `id` — same contract as demo BaseRepository.
  const includeIds = parseIncludeIdsFromSearchParams(next);
  if (includeIds.length > 0) {
    next.delete('includeIds');
    next.delete('includeIds[]');
    applyFoldedConditions(next, [
      {
        property: 'id',
        operator: 'eq',
        value: includeIds,
        valueType: 'array',
      },
    ]);

    const currentLimit = Number.parseInt(next.get('limit') ?? '', 10);
    const needed = Math.min(includeIds.length, INCLUDE_IDS_LIMIT_CAP);
    if (!Number.isFinite(currentLimit) || currentLimit < needed) {
      next.set('limit', String(needed));
    }
  }

  return next;
}

/** Rewrite `?a=1&entityType=X` → `?a=1&filter={...}` for a path+query string. */
export function rewriteDataListTargetPathWithGenoraFilter(targetPathWithQuery: string): string {
  const q = targetPathWithQuery.indexOf('?');
  if (q < 0) return targetPathWithQuery;
  const path = targetPathWithQuery.slice(0, q);
  const folded = foldFlatFieldQueryParamsIntoGenoraFilter(
    new URLSearchParams(targetPathWithQuery.slice(q + 1)),
  );
  const qs = folded.toString();
  return qs ? `${path}?${qs}` : path;
}
