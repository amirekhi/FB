import { apiRequest } from '@/gradian-ui/shared/utils/api';
import {
  buildEntityListQueryParams,
  type EntityListQueryFilters,
  type EntityListQueryOptions,
} from '@/gradian-ui/shared/hooks/build-entity-list-query-params';
import {
  MAX_LIMIT,
  normalizePaginationMeta,
} from '@/gradian-ui/shared/utils/pagination-utils';
import type { ApiResponse } from '@/gradian-ui/shared/types/common';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { getListBaseEndpoint } from '@/gradian-ui/shared/utils/external-base-url';

/** Safety cap so a runaway hasMore cannot loop forever (MAX_LIMIT rows per page). */
export const ENTITY_LIST_EXPORT_MAX_PAGES = 50;

export type FetchEntityListForExportParams = {
  schema: FormSchema;
  filters?: EntityListQueryFilters | null;
  /** Current list page snapshot; used when it already covers totalItems. */
  loadedEntities?: unknown[];
  /** Known total from list pagination meta (avoids an extra round-trip when already complete). */
  totalItems?: number | null;
  listOptions?: Omit<EntityListQueryOptions, 'page' | 'limit'>;
  /**
   * Page size for each export fetch. Defaults to {@link MAX_LIMIT}.
   * Export always starts at page 1 and walks until hasMore is false.
   */
  pageLimit?: number;
  maxPages?: number;
};

/**
 * Side-fetch matching list rows for export without mutating the on-screen page.
 * Walks server pages at {@link MAX_LIMIT} so exports are not capped by UI pageSize.
 */
export async function fetchEntityListForExport(
  params: FetchEntityListForExportParams,
): Promise<unknown[]> {
  const loaded = Array.isArray(params.loadedEntities) ? params.loadedEntities : [];
  const knownTotal =
    typeof params.totalItems === 'number' && Number.isFinite(params.totalItems)
      ? Math.max(0, Math.floor(params.totalItems))
      : null;

  if (knownTotal !== null && loaded.length >= knownTotal) {
    return loaded;
  }

  const listBaseEndpoint = getListBaseEndpoint(params.schema);
  const pageLimit = Math.max(
    1,
    Math.min(Math.floor(params.pageLimit ?? MAX_LIMIT), MAX_LIMIT),
  );
  const maxPages = Math.max(1, Math.floor(params.maxPages ?? ENTITY_LIST_EXPORT_MAX_PAGES));

  const all: unknown[] = [];
  let page = 1;

  while (page <= maxPages) {
    const queryParams = buildEntityListQueryParams(params.filters ?? undefined, {
      ...params.listOptions,
      page,
      limit: pageLimit,
    });
    const sep = listBaseEndpoint.includes('?') ? '&' : '?';
    const url = queryParams.toString()
      ? `${listBaseEndpoint}${sep}${queryParams.toString()}`
      : listBaseEndpoint;

    const response = await apiRequest<unknown[]>(url, { disableCache: true });
    if (!response.success || !Array.isArray(response.data)) {
      if (all.length > 0) {
        return all;
      }
      return loaded;
    }

    all.push(...response.data);

    const responseWithMeta = response as ApiResponse<unknown[]>;
    const meta = normalizePaginationMeta(
      responseWithMeta.meta as Parameters<typeof normalizePaginationMeta>[0],
      { page, limit: pageLimit },
    );

    const reachedKnownTotal = knownTotal !== null && all.length >= knownTotal;
    const noMore =
      !meta?.hasMore ||
      response.data.length === 0 ||
      response.data.length < pageLimit ||
      reachedKnownTotal;

    if (noMore) {
      break;
    }
    page += 1;
  }

  return all.length > 0 ? all : loaded;
}
