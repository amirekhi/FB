'use client';

import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { useLatestRef } from '@/gradian-ui/shared/hooks/use-latest-ref';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { normalizeOptionArray, NormalizedOption } from '../utils/option-normalizer';
import { ColumnMapConfig } from '@/gradian-ui/shared/utils/column-mapper';
import { extractItemsFromPayload } from '@/gradian-ui/shared/utils/column-mapper';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import { replaceDynamicContextInObject } from '../../utils/dynamic-context-replacer';
import { useLookupContextQueryParams } from './useLookupContextQueryParams';
import {
  parseLookupIdFromOptionsUrl,
  type LookupContextQueryParams,
} from '../../utils/lookup-context-query-params.util';

export interface UseOptionsFromUrlOptions {
  /**
   * URL to fetch options from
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
  transform?: (data: any) => Array<{ id?: string; label?: unknown; name?: unknown; title?: unknown; icon?: string; color?: string; disabled?: boolean; value?: string }>;
  
  /**
   * Query parameters to append to the URL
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
   * Column mapping configuration for API requests
   */
  columnMap?: ColumnMapConfig;

  /**
   * When true, queryParams are already resolved (templates + lookup context).
   * Skips duplicate lookup-parameter metadata fetch.
   */
  skipLookupContext?: boolean;
}

export interface UseOptionsFromUrlResult {
  /**
   * Normalized options from the URL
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

// Simple in-memory cache to avoid duplicate network requests for the same URL.
// Caches the raw API response per fully-resolved URL, so each hook instance can
// still apply its own columnMap/transform on top of the shared payload.
const optionsResponseCache = new Map<string, Promise<any>>();

/**
 * Hook to fetch options from a URL and normalize them
 * 
 * @example
 * ```tsx
 * const { options, isLoading, error } = useOptionsFromUrl({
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
export function useOptionsFromUrl({
  sourceUrl,
  enabled = true,
  transform,
  queryParams,
  columnMap,
  skipLookupContext = false,
}: UseOptionsFromUrlOptions): UseOptionsFromUrlResult {
  const [options, setOptions] = useState<NormalizedOption[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const formSchema = useDynamicFormContextStore((state) => state.formSchema);
  const formData = useDynamicFormContextStore((state) => state.formDataDebounced);

  const resolvedQueryParams = useMemo(() => {
    if (!queryParams) return undefined;
    return replaceDynamicContextInObject(queryParams, { formSchema, formData }) as typeof queryParams;
  }, [queryParams, formSchema, formData]);

  const lookupIdFromSourceUrl = useMemo(
    () => parseLookupIdFromOptionsUrl(sourceUrl),
    [sourceUrl],
  );

  const lookupContextBaseQueryParams = useMemo<LookupContextQueryParams | undefined>(() => {
    if (!resolvedQueryParams) return undefined;
    const result: LookupContextQueryParams = {};
    for (const [key, value] of Object.entries(resolvedQueryParams)) {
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
  }, [resolvedQueryParams]);

  const { queryParams: lookupAwareQueryParams, isLoading: isLoadingLookupContext } =
    useLookupContextQueryParams({
      lookupId: lookupIdFromSourceUrl,
      baseQueryParams: lookupContextBaseQueryParams,
      enabled: Boolean(lookupIdFromSourceUrl) && enabled && !skipLookupContext,
    });

  const effectiveQueryParams =
    lookupIdFromSourceUrl && !skipLookupContext ? lookupAwareQueryParams : resolvedQueryParams;

  // Inline `transform` props are often unstable references; including them in
  // fetchOptions deps caused effects to re-run every render → infinite refetch.
  const transformRef = useLatestRef(transform);

  const appendQueryParam = (params: URLSearchParams, key: string, value: unknown) => {
    if (value === undefined || value === null) return;

    if (key === 'filterArray' && Array.isArray(value)) {
      params.append('filterArray', JSON.stringify(value));
      return;
    }

    if (Array.isArray(value)) {
      value.forEach((v) => params.append(key, String(v)));
      return;
    }

    params.append(key, String(value));
  };

  const buildResolvedUrl = useCallback((): string | null => {
    if (!sourceUrl || !enabled) {
      return null;
    }
    // Build URL with query parameters
    // Ensure 'id' parameter is added last
    let url = sourceUrl;
    if (effectiveQueryParams && Object.keys(effectiveQueryParams).length > 0) {
      const params = new URLSearchParams();
      let idValue: string | string[] | undefined = undefined;

      Object.entries(effectiveQueryParams).forEach(([key, value]) => {
        if (key === 'id') {
          // Store id to add it last
          if (Array.isArray(value)) {
            idValue = value.map(v => String(v));
          } else if (value !== undefined && value !== null) {
            idValue = String(value);
          }
        } else {
          // Add all other parameters first
          appendQueryParam(params, key, value);
        }
      });

      // Add 'id' as the last parameter if it exists.
      // If an array is provided, join into a single comma-separated value so the
      // backend can resolve all ids in one pass: id=ID1,ID2,ID3
      if (idValue !== undefined && idValue !== null) {
        if (Array.isArray(idValue)) {
          const csv = (idValue as string[])
            .map((v: string) => v.trim())
            .filter((v: string) => v.length > 0)
            .join(',');
          if (csv) {
            params.append('id', csv);
          }
        } else if (typeof idValue === 'string') {
          params.append('id', idValue);
        }
      }

      const separator = sourceUrl.includes('?') ? '&' : '?';
      url = `${sourceUrl}${separator}${params.toString()}`;
    }

    return url;
  }, [sourceUrl, enabled, effectiveQueryParams]);

  const fetchOptions = useCallback(async (forceNetwork = false) => {
    const url = buildResolvedUrl();
    if (!url) return;

    setIsLoading(true);
    setError(null);

    try {
      if (forceNetwork) {
        optionsResponseCache.delete(url);
      }

      // Use per-URL cache so multiple hooks with the same URL share one request.
      let responsePromise = optionsResponseCache.get(url);
      if (!responsePromise) {
        responsePromise = apiRequest<any>(url, { disableCache: true });
        optionsResponseCache.set(url, responsePromise);
      }

      const response = await responsePromise;

      if (response.success && (response.data || columnMap)) {
        // Extract items using column mapping if provided
        // When columnMap is used, pass the full response object so paths like 'data.0.data' can navigate correctly
        // When columnMap is not used, extractItemsFromPayload will fall back to response.data
        let data = columnMap 
          ? extractItemsFromPayload(response, columnMap)
          : (response.data || []);

        // Transform data if transform function is provided
        const transformFn = transformRef.current;
        if (transformFn) {
          data = transformFn(data);
        } else {
          // Default transform: assume array of objects with id, label, name, or title.
          // IMPORTANT: do NOT stringify label here — many backends return translation
          // arrays (e.g. [{ en: 'HRI' }, { fa: 'HRI' }]). We must preserve the original
          // structure so downstream normalizers (normalizeOptionArray + translation
          // helpers) can resolve the correct localized string instead of "[object Object]".
          data = (Array.isArray(data) ? data : []).map((item: any) => {
            const id = item.id ?? item.value ?? String(item._id ?? '');
            const rawLabel =
              item.label ??
              item.name ??
              item.title ??
              item.singular_name ??
              item.plural_name ??
              id;

            return {
              // Keep entity fields (e.g. code, calculationValue) for formulas / captions.
              ...item,
              id: String(id),
              // Keep rawLabel as-is (string, translation array, or object).
              // normalizeOptionArray/resolveDisplayLabel will convert it to the
              // correct localized display string later.
              label: rawLabel,
              icon: item.icon,
              color: item.color,
              disabled: item.disabled,
              // Select identity stays separate from scoring fields like calculationValue.
              value: item.value != null ? String(item.value) : id,
            };
          });
        }

        // Normalize options
        const normalized = normalizeOptionArray(data);
        setOptions(normalized);
      } else {
        // Do not keep failed responses in the in-memory cache (transient 502/50x).
        optionsResponseCache.delete(url);
        setError(response.error || 'Failed to fetch options');
        setOptions([]);
      }
    } catch (err) {
      optionsResponseCache.delete(url);
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch options';
      setError(errorMessage);
      setOptions([]);
    } finally {
      setIsLoading(false);
    }
  }, [buildResolvedUrl, columnMap]);

  useEffect(() => {
    if (isLoadingLookupContext) {
      setIsLoading(true);
      return;
    }

    // Only fetch if we have a valid sourceUrl and fetching is enabled
    // Important: This effect will trigger when sourceUrl changes from undefined/null to a valid URL
    // This is crucial for reference-based filtering where the URL is built dynamically
    if (sourceUrl && enabled) {
      void fetchOptions();
    } else if (!sourceUrl) {
      // Clear options only if we don't have a sourceUrl (not just when disabled)
      // This prevents clearing options when sourceUrl is temporarily undefined during context initialization
      setOptions([]);
      setError(null);
      setIsLoading(false);
    }
  }, [sourceUrl, enabled, fetchOptions, isLoadingLookupContext]);

  const normalizedOptions = useMemo(() => {
    return options.map(opt => ({
      ...opt,
      label: opt.label ?? opt.id,
    }));
  }, [options]);

  return {
    options: normalizedOptions,
    isLoading: isLoading || isLoadingLookupContext,
    error,
    refetch: () => fetchOptions(true),
  };
}

