import type { RelationCalculationSpec } from '@/gradian-ui/shared/types/relation-calculation-spec';
import { isAllPageSize, resolveFetchLimit } from '../utils/pagination-utils';
import type { SortConfig } from '../utils/sort-utils';

/** Filters forwarded as list query params by `useDynamicEntity`. */
export interface EntityListQueryFilters {
  search?: string;
  status?: string;
  category?: string;
  companyId?: string;
  companyIds?: string[];
  createdByIds?: string | string[];
  assignedToIds?: string | string[];
  filter?: {
    conditions: Array<{
      property?: string;
      operator?: string;
      value?: unknown;
      valueType?: string;
    }>;
    logicalOperator?: string;
    groups?: unknown[];
  };
}

/** List-fetch options that become query params. Cache and abort stay on the hook. */
export interface EntityListQueryOptions {
  page?: number;
  limit?: number | 'all';
  sortArray?: SortConfig[];
  includeRelationCalculations?: boolean;
  /**
   * When `false`, sends `includeFieldEnrichment=false`.
   * Undefined and `true` omit the param (enrichment stays on).
   */
  includeFieldEnrichment?: boolean;
  relationCalculationSpecs?: RelationCalculationSpec[] | null;
}

/**
 * Build the query string for a dynamic-entity list fetch.
 * Does not change defaults: enrichment and relation calculations are omitted unless explicitly false.
 */
export function buildEntityListQueryParams(
  filters?: EntityListQueryFilters,
  options?: EntityListQueryOptions,
): URLSearchParams {
  const queryParams = new URLSearchParams();
  if (filters?.search) queryParams.append('search', filters.search);
  if (filters?.status) queryParams.append('status', filters.status);
  if (filters?.category) queryParams.append('category', filters.category);

  // Handle companyIds - send as comma-separated string (companyIds=id1,id2)
  if (filters?.companyIds && Array.isArray(filters.companyIds) && filters.companyIds.length > 0) {
    queryParams.append('companyIds', filters.companyIds.map((id) => String(id)).join(','));
  } else if (filters?.companyId) {
    queryParams.append('companyId', filters.companyId);
  }

  if (filters?.createdByIds) {
    const createdByIds = Array.isArray(filters.createdByIds)
      ? filters.createdByIds.map((id) => String(id)).join(',')
      : String(filters.createdByIds).trim();
    if (createdByIds) queryParams.append('createdByIds', createdByIds);
  }

  if (filters?.assignedToIds) {
    const assignedToIds = Array.isArray(filters.assignedToIds)
      ? filters.assignedToIds.map((id) => String(id)).join(',')
      : String(filters.assignedToIds).trim();
    if (assignedToIds) queryParams.append('assignedToIds', assignedToIds);
  }

  if (filters?.filter && Array.isArray(filters.filter.conditions)) {
    const hasLeaves =
      filters.filter.conditions.length > 0 ||
      (Array.isArray(filters.filter.groups) && filters.filter.groups.length > 0);
    if (hasLeaves) {
      queryParams.append('filter', JSON.stringify(filters.filter));
    }
  }

  if (options?.sortArray && options.sortArray.length > 0) {
    queryParams.append('sortArray', JSON.stringify(options.sortArray));
  }

  // Pagination: `'all'` must send an explicit high limit. Omitting limit makes
  // Genora default to 50, which is why "All" previously showed only 50 rows.
  if (options?.limit !== undefined) {
    if (isAllPageSize(options.limit)) {
      queryParams.append('page', '1');
      queryParams.append('limit', String(resolveFetchLimit('all')));
    } else {
      if (options.page !== undefined) {
        queryParams.append('page', String(options.page));
      }
      queryParams.append('limit', String(options.limit));
    }
  } else if (options?.page !== undefined) {
    queryParams.append('page', String(options.page));
  }

  if (options?.includeRelationCalculations === false) {
    queryParams.append('includeRelationCalculations', 'false');
  }

  if (options?.includeFieldEnrichment === false) {
    queryParams.append('includeFieldEnrichment', 'false');
  }

  if (options?.relationCalculationSpecs && options.relationCalculationSpecs.length > 0) {
    queryParams.append('calculationArray', JSON.stringify(options.relationCalculationSpecs));
  }

  return queryParams;
}
