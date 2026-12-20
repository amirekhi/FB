'use client';

import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { useLatestRef } from '@/gradian-ui/shared/hooks/use-latest-ref';
import { normalizeOptionArray, NormalizedOption } from '../utils/option-normalizer';
import { SortType } from '@/gradian-ui/shared/utils/sort-utils';
import { useCompanyStore } from '@/stores/company.store';
import { fetchOptionsFromSchemaOrUrl } from '../utils/fetch-options-utils';
import { ColumnMapConfig } from '@/gradian-ui/shared/utils/column-mapper';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import { replaceDynamicContextInObject } from '../../utils/dynamic-context-replacer';
import { useResolvedSourceUrl } from './useResolvedSourceUrl';
import { useLookupContextQueryParams } from './useLookupContextQueryParams';
import { parseLookupIdFromOptionsUrl } from '../../utils/lookup-context-query-params.util';
import type { LookupContextQueryParams } from '../../utils/lookup-context-query-params.util';

export interface UseOptionsFromSchemaOrUrlOptions {
  /**
   * Schema ID to fetch options from (e.g., 'users', 'companies')
   * If provided, will fetch from /api/data/{schemaId}
   */
  schemaId?: string;
  
  /**
   * URL to fetch options from (alternative to schemaId)
   * If both schemaId and sourceUrl are provided, sourceUrl takes precedence
   */
  sourceUrl?: string;
  
  /**
   * Whether to enable fetching
   * @default true
   */
  enabled?: boolean;
  
  /**
   * Transform function to convert API response to option format
   * If not provided, assumes response is an array of objects with id, label, name, or title
   */
  transform?: (data: any) => Array<{ id?: string; label?: string; name?: string; title?: string; icon?: string; color?: string; disabled?: boolean; value?: string }>;
  
  /**
   * Query parameters to append to the URL (for sourceUrl) or API request (for schemaId).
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
   * Sort order for options: 'ASC' (ascending), 'DESC' (descending), or null (no sorting, default)
   */
  sortType?: SortType;
  
  /**
   * Whether to filter by company (only applies when using schemaId)
   * @default true (auto-detected based on schema)
   */
  filterByCompany?: boolean;
  
  /**
   * Column mapping configuration for API requests (only applies when using sourceUrl)
   */
  columnMap?: ColumnMapConfig;

  /**
   * Optional caller name used by the API client for special endpoint handling.
   */
  callerName?: string;

  /**
   * When true, queryParams are already resolved (templates + lookup context).
   */
  skipLookupContext?: boolean;
}

export interface UseOptionsFromSchemaOrUrlResult {
  /**
   * Normalized options from the schema or URL
   */
  options: NormalizedOption[];
  
  /**
   * Whether options are currently being fetched
   */
  isLoading: boolean;
  
  /**
   * Error message if fetch failed
   */
  error: string | null;
  
  /**
   * Function to refetch options
   */
  refetch: () => Promise<void>;
}

/**
 * Hook to fetch options from either a schema ID or a URL and normalize them
 * 
 * @example
 * ```tsx
 * // Fetch from schema
 * const { options, isLoading, error } = useOptionsFromSchemaOrUrl({
 *   schemaId: 'users',
 *   sortType: 'ASC',
 * });
 * 
 * // Fetch from URL
 * const { options, isLoading, error } = useOptionsFromSchemaOrUrl({
 *   sourceUrl: '/api/schemas?summary=true',
 *   transform: (data) => data.map(item => ({
 *     id: item.id,
 *     label: item.name || item.title,
 *     icon: item.icon,
 *     color: item.color,
 *   })),
 * });
 * ```
 */
export function useOptionsFromSchemaOrUrl({
  schemaId,
  sourceUrl,
  enabled = true,
  transform,
  queryParams,
  sortType = null,
  filterByCompany = true,
  columnMap,
  callerName,
  skipLookupContext = false,
}: UseOptionsFromSchemaOrUrlOptions): UseOptionsFromSchemaOrUrlResult {
  const [options, setOptions] = useState<NormalizedOption[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const formSchema = useDynamicFormContextStore((state) => state.formSchema);
  const formData = useDynamicFormContextStore((state) => state.formDataDebounced);
  const { resolvedUrl: resolvedSourceUrl, isResolving: isResolvingSourceUrl } = useResolvedSourceUrl({
    rawSourceUrl: sourceUrl,
    context: { formSchema, formData },
  });
  const effectiveSourceUrl = sourceUrl ? resolvedSourceUrl : undefined;

  const resolvedQueryParams = useMemo(() => {
    if (!queryParams) return undefined;
    return replaceDynamicContextInObject(queryParams, {
      formSchema,
      formData,
    }) as typeof queryParams;
  }, [queryParams, formSchema, formData]);

  /** Content-stable signature so sibling re-renders with identical params do not refetch. */
  const queryParamsSignature = useMemo(() => {
    if (resolvedQueryParams == null) return '';
    try {
      return JSON.stringify(resolvedQueryParams);
    } catch {
      return '';
    }
  }, [resolvedQueryParams]);

  const stableResolvedQueryParams = useMemo(() => {
    if (!queryParamsSignature) return undefined;
    try {
      return JSON.parse(queryParamsSignature) as typeof queryParams;
    } catch {
      return undefined;
    }
  }, [queryParamsSignature]);

  const lookupIdFromSourceUrl = useMemo(
    () => parseLookupIdFromOptionsUrl(effectiveSourceUrl),
    [effectiveSourceUrl],
  );

  const lookupContextBaseQueryParams = useMemo<LookupContextQueryParams | undefined>(() => {
    if (!stableResolvedQueryParams) return undefined;
    const result: LookupContextQueryParams = {};
    for (const [key, value] of Object.entries(stableResolvedQueryParams)) {
      if (
        value === null ||
        value === undefined ||
        typeof value === 'string' ||
        typeof value === 'number' ||
        typeof value === 'boolean'
      ) {
        result[key] = value;
      }
    }
    return result;
  }, [stableResolvedQueryParams]);

  const { queryParams: lookupAwareQueryParams, isLoading: isLoadingLookupContext } =
    useLookupContextQueryParams({
      lookupId: lookupIdFromSourceUrl,
      baseQueryParams: lookupContextBaseQueryParams,
      enabled: Boolean(lookupIdFromSourceUrl) && enabled && !skipLookupContext,
    });

  const lookupAwareSignature = useMemo(() => {
    if (lookupAwareQueryParams == null) return '';
    try {
      return JSON.stringify(lookupAwareQueryParams);
    } catch {
      return '';
    }
  }, [lookupAwareQueryParams]);

  const stableLookupAwareQueryParams = useMemo(() => {
    if (!lookupAwareSignature) return undefined;
    try {
      return JSON.parse(lookupAwareSignature) as typeof lookupAwareQueryParams;
    } catch {
      return undefined;
    }
  }, [lookupAwareSignature]);

  const effectiveQueryParams =
    lookupIdFromSourceUrl && !skipLookupContext
      ? stableLookupAwareQueryParams
      : stableResolvedQueryParams;

  const effectiveQueryParamsSignature =
    lookupIdFromSourceUrl && !skipLookupContext
      ? lookupAwareSignature
      : queryParamsSignature;

  // When a sourceUrl is provided, wait for resolution before falling back to schemaId.
  const awaitingSourceUrlResolution = Boolean(sourceUrl) && (isResolvingSourceUrl || !effectiveSourceUrl);
  const schemaIdForFetch = awaitingSourceUrlResolution ? undefined : schemaId;
  
  const selectedCompany = useCompanyStore((state) => state.selectedCompany);
  const activeCompanyId = selectedCompany && selectedCompany.id !== -1 ? String(selectedCompany.id) : null;
  const fetchGenerationRef = useRef(0);
  const optionsRef = useLatestRef(options);
  const transformRef = useLatestRef(transform);

  /** Content-stable signature so inline columnMap objects do not refetch on every parent render. */
  const columnMapSignature = useMemo(() => {
    if (columnMap == null) return '';
    try {
      return JSON.stringify(columnMap);
    } catch {
      return '';
    }
  }, [columnMap]);

  const stableColumnMap = useMemo(() => {
    if (!columnMapSignature) return undefined;
    try {
      return JSON.parse(columnMapSignature) as typeof columnMap;
    } catch {
      return undefined;
    }
  }, [columnMapSignature]);

  const fetchOptions = useCallback(async () => {
    if ((!effectiveSourceUrl && !schemaIdForFetch) || !enabled) {
      return;
    }

    const generation = ++fetchGenerationRef.current;
    // Keep existing labels visible while refreshing; only show loading on first load.
    if (optionsRef.current.length === 0) {
      setIsLoading(true);
    }
    setError(null);

    try {
      // Use shared utility function
      const result = await fetchOptionsFromSchemaOrUrl({
        schemaId: schemaIdForFetch,
        sourceUrl: effectiveSourceUrl,
        queryParams: effectiveQueryParams,
        sortType,
        companyId: activeCompanyId,
        filterByCompany,
        columnMap: stableColumnMap,
        callerName,
      });

      if (generation !== fetchGenerationRef.current) {
        return;
      }

      let data = result.data;
      const transformFn = transformRef.current;

      // Transform data if transform function is provided
      if (transformFn) {
        data = transformFn(data);
      } else {
        // Default transform: keep label as-is (string or localized array) so normalizeOptionArray can resolve it
        data = data.map((item: any) => {
          const id = item.id ?? item.value ?? String(item._id ?? '');
          const label = item.label ?? item.name ?? item.title ?? item.singular_name ?? item.plural_name ?? id;
          return {
            // Keep entity fields (e.g. code, calculationValue) for formulas / captions.
            ...item,
            id: String(id),
            label: label,
            icon: item.icon,
            color: item.color,
            disabled: item.disabled,
            // Select identity stays separate from scoring fields like calculationValue.
            value: item.value != null ? String(item.value) : (id != null ? String(id) : undefined),
          };
        });
      }

      // Normalize options
      const normalized = normalizeOptionArray(data);
      optionsRef.current = normalized;
      setOptions(normalized);
    } catch (err) {
      if (generation !== fetchGenerationRef.current) {
        return;
      }
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch options';
      setError(errorMessage);
      optionsRef.current = [];
      setOptions([]);
    } finally {
      if (generation === fetchGenerationRef.current) {
        setIsLoading(false);
      }
    }
  }, [
    effectiveSourceUrl,
    schemaIdForFetch,
    enabled,
    effectiveQueryParamsSignature,
    effectiveQueryParams,
    sortType,
    filterByCompany,
    activeCompanyId,
    columnMapSignature,
    stableColumnMap,
    callerName,
  ]);

  useEffect(() => {
    if (awaitingSourceUrlResolution) {
      setIsLoading(true);
      setOptions([]);
      setError(null);
      return;
    }

    if (sourceUrl && isResolvingSourceUrl) {
      setIsLoading(true);
      return;
    }

    // Wait for PASS_COMPANY_ID / PASS_USERNAME defaults before first options fetch.
    if (isLoadingLookupContext) {
      setIsLoading(true);
      return;
    }

    // Only fetch if we have a valid sourceUrl or schemaId and fetching is enabled
    // Important: This effect will trigger when sourceUrl changes from undefined/null to a valid URL
    // This is crucial for reference-based filtering where the URL is built dynamically
    if ((effectiveSourceUrl || schemaIdForFetch) && enabled) {
      void fetchOptions();
    } else if (!effectiveSourceUrl && !schemaIdForFetch) {
      // Clear options only if we don't have any source (not just when disabled)
      // This prevents clearing options when sourceUrl is temporarily undefined during context initialization
      setOptions([]);
      setError(null);
      setIsLoading(false);
    }
  }, [
    sourceUrl,
    effectiveSourceUrl,
    schemaIdForFetch,
    enabled,
    fetchOptions,
    isResolvingSourceUrl,
    awaitingSourceUrlResolution,
    isLoadingLookupContext,
  ]);

  const normalizedOptions = useMemo(() => {
    return options.map(opt => ({
      ...opt,
      label: opt.label ?? opt.id,
    }));
  }, [options]);

  // Keep ref in sync for background-refresh loading gate.

  return {
    options: normalizedOptions,
    isLoading: isLoading || isResolvingSourceUrl || awaitingSourceUrlResolution || isLoadingLookupContext,
    error,
    refetch: fetchOptions,
  };
}

