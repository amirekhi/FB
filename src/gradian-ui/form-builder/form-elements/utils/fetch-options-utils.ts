'use client';

import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { normalizePaginationMeta } from '@/gradian-ui/shared/utils/pagination-utils';
import { sortOptions, SortType } from '@/gradian-ui/shared/utils/sort-utils';
import { extractItemsFromPayload, extractMetaFromPayload, mapRequestParams, ColumnMapConfig } from '@/gradian-ui/shared/utils/column-mapper';
import { getDefaultLanguage, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';

export interface FetchOptionsParams {
  /**
   * Schema ID to fetch from (e.g., 'users', 'companies')
   */
  schemaId?: string;
  
  /**
   * URL to fetch from (alternative to schemaId)
   */
  sourceUrl?: string;
  
  /**
   * Query parameters to include in the request.
   * Supports filterArray in shape: [{ fieldId, op: 'eq', value }]
   */
  queryParams?: Record<
    string,
    | string
    | number
    | boolean
    | null
    | undefined
    | string[]
    | Array<{ fieldId: string; op?: string; value: unknown }>
  >;
  
  /**
   * Transform function for sourceUrl responses
   */
  transform?: (data: any) => any[];
  
  /**
   * Column mapping for sourceUrl responses
   */
  columnMap?: ColumnMapConfig;
  
  /**
   * Sort order for results
   */
  sortType?: SortType;
  
  /**
   * Company ID to filter by (for schemaId requests)
   */
  companyId?: string | null;
  
  /**
   * Whether to filter by company (for schemaId requests)
   */
  filterByCompany?: boolean;

  /**
   * Optional caller name used by the API client for special endpoint handling.
   */
  callerName?: string;

  /**
   * Optional JSON body for POST requests (e.g. `/api/lookups/options/[id]`).
   * When set for an internal API URL, the request uses POST instead of GET.
   */
  requestBody?: Record<string, unknown>;

  /**
   * Optional abort signal so callers (e.g. PopupPicker search) can cancel
   * an in-flight request when a newer fetch for the same source starts.
   */
  signal?: AbortSignal;
}

export interface FetchOptionsResult {
  /**
   * Array of fetched items
   */
  data: any[];
  
  /**
   * Pagination metadata (if available)
   */
  meta?: {
    page?: number;
    limit?: number;
    totalItems?: number;
    hasMore?: boolean;
  };
}

/**
 * Thrown when option/list fetches fail so callers can surface
 * API `error`, `message`, and `statusCode` (e.g. 403 role mapping).
 */
export class OptionsFetchError extends Error {
  readonly detail?: string;
  readonly statusCode?: number;

  constructor(
    error: string,
    options?: { message?: string | null; statusCode?: number },
  ) {
    super(error);
    this.name = 'OptionsFetchError';
    const detail = typeof options?.message === 'string' ? options.message.trim() : '';
    this.detail = detail && detail !== error ? detail : undefined;
    this.statusCode =
      typeof options?.statusCode === 'number' ? options.statusCode : undefined;
  }
}

export function isOptionsFetchError(err: unknown): err is OptionsFetchError {
  return err instanceof OptionsFetchError;
}

function throwOptionsFetchError(
  response: { error?: unknown; message?: unknown; statusCode?: number },
  fallback: string,
): never {
  const errorText =
    (typeof response.error === 'string' && response.error.trim()) ||
    (typeof response.message === 'string' && response.message.trim()) ||
    fallback;
  const messageText =
    typeof response.message === 'string' ? response.message.trim() : '';
  throw new OptionsFetchError(errorText, {
    message:
      messageText && messageText !== errorText ? messageText : undefined,
    statusCode:
      typeof response.statusCode === 'number' ? response.statusCode : undefined,
  });
}

/**
 * Shared utility to fetch options from either a schemaId or sourceUrl
 * This is the core fetching logic used by both Select and PopupPicker
 */
export async function fetchOptionsFromSchemaOrUrl(
  params: FetchOptionsParams
): Promise<FetchOptionsResult> {
  const {
    schemaId,
    sourceUrl,
    queryParams = {},
    transform,
    columnMap,
    sortType = null,
    companyId,
    filterByCompany = true,
    callerName,
    requestBody,
    signal,
  } = params;

  const resolvedCallerName =
    callerName ||
    (schemaId === 'tenants' || (sourceUrl && /\/api\/data\/tenants(?:\?|$)/.test(sourceUrl))
      ? 'TenantSelector'
      : undefined);
  const preserveRawLocalizedLabels =
    schemaId === 'tenants' ||
    schemaId === 'companies' ||
    Boolean(sourceUrl && /\/api\/data\/(tenants|companies)(?:\?|$)/.test(sourceUrl));

  // Prefer sourceUrl over schemaId if both are provided
  const useSourceUrl = Boolean(sourceUrl);
  const useSchemaId = Boolean(schemaId) && !useSourceUrl;

  if (!useSourceUrl && !useSchemaId) {
    throw new Error('Either schemaId or sourceUrl must be provided');
  }

  let data: any[] = [];
  let meta: FetchOptionsResult['meta'] = undefined;
  const currentLanguage = useLanguageStore.getState?.()?.getLanguage?.() ?? getDefaultLanguage();

  const serializeParamValue = (key: string, value: unknown): string | undefined => {
    if (value === undefined || value === null) return undefined;
    if (key === 'filterArray' && Array.isArray(value)) {
      return JSON.stringify(value);
    }
    if (Array.isArray(value)) {
      return value.map((v) => String(v)).join(',');
    }
    return String(value);
  };

  if (useSourceUrl) {
    // Fetch from sourceUrl
    // Convert queryParams to Record<string, string> for mapRequestParams
    // Extract 'id' parameter to add it last
    const stringParams: Record<string, string> = {};
    
    // Extract 'id' value first
    const idParam = queryParams.id;
    let idValue: string | undefined = undefined;
    if (idParam !== undefined) {
      if (Array.isArray(idParam)) {
        idValue = idParam.join(',');
      } else {
        idValue = String(idParam);
      }
    }
    
    // Process all other parameters
    Object.entries(queryParams).forEach(([key, value]) => {
      if (key !== 'id') {
        // Add all other parameters first
        const serialized = serializeParamValue(key, value);
        if (serialized !== undefined) {
          stringParams[key] = serialized;
        }
      }
    });

    // Lookup options: always forward selected company as CompanyID when missing.
    // PASS_COMPANY_ID / server stripUndeclared decide whether Orchid receives it.
    const isLookupOptionsUrl = /\/api\/lookups\/options\//.test(sourceUrl || '');
    if (
      isLookupOptionsUrl &&
      companyId &&
      !stringParams.CompanyID &&
      !stringParams.CompanyUID &&
      !stringParams.CompanyUIDs
    ) {
      stringParams.CompanyID = String(companyId);
    }
    
    const mappedParams = mapRequestParams(stringParams, columnMap);
    
    // Add 'id' as the last parameter if it exists
    if (idValue !== undefined && idValue.length > 0) {
      mappedParams.set('id', idValue);
    }
    
    const mergedUrl = new URL(sourceUrl!, 'http://localhost');
    mappedParams.forEach((value, key) => {
      mergedUrl.searchParams.set(key, value);
    });
    const mergedQuery = mergedUrl.searchParams.toString();
    const url = `${mergedUrl.pathname}${mergedQuery ? `?${mergedQuery}` : ''}`;

      // For internal Next.js API routes (e.g. /api/lookups/options/[id]),
      // use apiRequest so Authorization, X-Tenant-Domain, and X-Fingerprint
      // are applied consistently (same behavior as other app API calls).
    const isInternalApiEndpoint =
      url.startsWith('/api/') ||
      url.startsWith('api/');

    if (isInternalApiEndpoint) {
        const usePostBody =
          requestBody != null &&
          typeof requestBody === 'object' &&
          !Array.isArray(requestBody);
        const response = await apiRequest<any>(url, {
          method: usePostBody ? 'POST' : 'GET',
          body: usePostBody ? requestBody : undefined,
          disableCache: true,
          callerName: resolvedCallerName,
          signal,
        });

      // Treat as success when we have data and (explicit success or HTTP 200).
      // Some APIs (e.g. /api/integrations/lucide-icons) return { data, meta } without a "success" field.
      const hasData = response.data !== undefined;
      const isSuccess =
        hasData &&
        (response.success === true || response.statusCode === 200);
      if (!isSuccess) {
        throwOptionsFetchError(
          response,
          `Failed to fetch items (${response.statusCode ?? 'unknown'})`,
        );
      }

      const payload = response;

      // Extract items using column mapping if provided
      data = extractItemsFromPayload(payload, columnMap);

      // Extract metadata if available on the API response
      const responseMeta =
        (payload as {
          meta?: { page?: number; limit?: number; totalItems?: number; hasMore?: boolean };
        }).meta;
      if (responseMeta) {
        meta = responseMeta;
      } else {
        meta = extractMetaFromPayload(payload, columnMap, {
          page: queryParams.page ? Number(queryParams.page) : undefined,
          limit: queryParams.limit ? Number(queryParams.limit) : undefined,
          totalItems: undefined,
          hasMore: undefined,
        });
      }
    } else {
      // External URLs: use plain fetch (no app auth headers)
      const response = await fetch(url, { cache: 'no-store', signal });

      if (!response.ok) {
        throw new OptionsFetchError(`Failed to fetch items (${response.status})`, {
          statusCode: response.status,
        });
      }

      const payload = await response.json();

      // Extract items using column mapping if provided
      data = extractItemsFromPayload(payload, columnMap);

      // Extract metadata if available
      meta = extractMetaFromPayload(payload, columnMap, {
        page: queryParams.page ? Number(queryParams.page) : undefined,
        limit: queryParams.limit ? Number(queryParams.limit) : undefined,
        totalItems: undefined,
        hasMore: undefined,
      });
    }

    // Apply transform if provided
    if (transform) {
      data = transform(data);
    } else if (!preserveRawLocalizedLabels) {
      data = data.map((item: any) => {
        const id = item.id ?? item.value ?? String(item._id ?? '');
        const rawLabel = item.label ?? item.name ?? item.title ?? item.singular_name ?? item.plural_name ?? id;
        const label = resolveDisplayLabel(rawLabel, currentLanguage, getDefaultLanguage()) || String(id);
        return {
          ...item,
          id: id != null ? String(id) : '',
          label,
          value: item.value != null ? String(item.value) : (id != null ? String(id) : undefined),
        };
      });
    }
  } else if (useSchemaId) {
    // Fetch from schemaId
    const apiParams: Record<string, string> = {};
    
    // Add query parameters
    Object.entries(queryParams).forEach(([key, value]) => {
      const serialized = serializeParamValue(key, value);
      if (serialized !== undefined) {
        apiParams[key] = serialized;
      }
    });
    
    // Add company filter if enabled and company is selected
    if (filterByCompany && companyId) {
      apiParams.companyIds = companyId;
    }

    // Flat field filters (e.g. entityType) work in demo JSON but Genora only
    // honors ?filter= — fold before the BFF/proxy round-trip.
    const { foldFlatFieldQueryParamsIntoGenoraFilter } = await import(
      '@/gradian-ui/data-display/utils/fold-flat-query-params-into-genora-filter.util'
    );
    const foldedParams = foldFlatFieldQueryParamsIntoGenoraFilter(apiParams);
    const foldedRecord: Record<string, string> = {};
    foldedParams.forEach((value, key) => {
      foldedRecord[key] = value;
    });
    // Picker lists only need raw rows for labels; skip HAS_FIELD_VALUE / KV hydration
    // (default-on enrichment makes ?search= feel much slower than unfiltered page=1).
    if (foldedRecord.includeFieldEnrichment == null) {
      foldedRecord.includeFieldEnrichment = 'false';
    }

    const response = await apiRequest<any[]>(`/api/data/${schemaId}`, {
      params: foldedRecord,
      disableCache: true,
      callerName: resolvedCallerName,
      signal,
    });

    if (!response.success || !Array.isArray(response.data)) {
      throwOptionsFetchError(response, 'Failed to fetch items');
    }

    data = response.data;
    
    // Extract metadata from response if available
    const responseMeta = normalizePaginationMeta(response.meta as Parameters<typeof normalizePaginationMeta>[0]);
    if (responseMeta) {
      meta = responseMeta;
    } else if (queryParams.page || queryParams.limit) {
      // Infer metadata from query params if not provided
      meta = {
        page: queryParams.page ? Number(queryParams.page) : undefined,
        limit: queryParams.limit ? Number(queryParams.limit) : undefined,
      };
    }
  }

  // Sort data if sortType is specified
  if (sortType && data.length > 0) {
    data = sortOptions(data, sortType);
  }

  const excludeIdsRaw = queryParams.excludeIds;
  if (excludeIdsRaw != null && data.length > 0) {
    const excluded = new Set(
      (typeof excludeIdsRaw === 'string'
        ? excludeIdsRaw.split(',')
        : Array.isArray(excludeIdsRaw)
          ? excludeIdsRaw.map(String)
          : [String(excludeIdsRaw)]
      )
        .map((id) => id.trim())
        .filter(Boolean),
    );
    if (excluded.size > 0) {
      data = data.filter((item) => {
        const id = item?.id ?? item?.value ?? item?._id;
        return id == null || !excluded.has(String(id));
      });
    }
  }

  return {
    data,
    meta,
  };
}
