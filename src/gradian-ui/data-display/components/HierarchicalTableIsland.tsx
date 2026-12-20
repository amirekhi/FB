'use client';

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { SortConfig } from '@/gradian-ui/shared/utils/sort-utils';
import {
  capHierarchySearchResults,
  HIERARCHY_SEARCH_MAX_RESULTS,
} from '@/gradian-ui/data-display/hierarchy/hierarchy-search-limits';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { useLazyHierarchy } from '@/gradian-ui/data-display/hierarchy/useLazyHierarchy';
import { TableWrapper } from '@/gradian-ui/data-display/table/components/TableWrapper';
import type { TableColumn, TableConfig, TableInlineEditorConfig } from '@/gradian-ui/data-display/table/types';
import type { HierarchyMutation } from '@/gradian-ui/schema-manager/utils/hierarchy-mutation.util';
import type { HierarchyViewIslandHandle } from './HierarchyViewIsland';

export type HierarchicalTableIslandProps = {
  schema: FormSchema;
  companyIds?: string[];
  searchTerm: string;
  sortConfig: SortConfig[];
  fallbackItems?: any[];
  fallbackLoading?: boolean;
  tableConfig: TableConfig;
  columns: TableColumn[];
  mapRowsForInlineEditing?: (rows: any[]) => any[];
  inlineEditor?: TableInlineEditorConfig;
  onRowClick?: (row: any, index: number) => void;
  highlightQuery?: string;
  onItemsChange?: (items: any[]) => void;
  onLoadingChange?: (loading: boolean) => void;
  onReady?: () => void;
  onHandleChange?: (handle: HierarchyViewIslandHandle | null) => void;
};

/**
 * Table presentation of lazy hierarchy — loads roots first (same as HierarchyViewIsland /
 * hr-competencies), then children on expand.
 */
export const HierarchicalTableIsland = forwardRef<
  HierarchyViewIslandHandle,
  HierarchicalTableIslandProps
>(function HierarchicalTableIsland(
  {
    schema,
    companyIds,
    searchTerm,
    sortConfig,
    fallbackItems = [],
    fallbackLoading = false,
    tableConfig,
    columns,
    mapRowsForInlineEditing,
    inlineEditor,
    onRowClick,
    highlightQuery,
    onItemsChange,
    onLoadingChange,
    onReady,
    onHandleChange,
  },
  ref,
) {
  const [settledFetchKey, setSettledFetchKey] = useState<string | null>(null);

  const lazyHierarchy = useLazyHierarchy({
    schema,
    companyIds,
    enabled: true,
  });

  const {
    loadRoots,
    loadSearchResults,
    loadForest,
    applyMutation,
    items,
    isLoading,
    collapseAll: lazyCollapseAll,
    reset: lazyHierarchyReset,
  } = lazyHierarchy;

  const filtersReady =
    schema?.isNotCompanyBased === true ||
    (Array.isArray(companyIds) && companyIds.length > 0);

  const companyKey = useMemo(
    () => companyIds?.slice().sort().join(',') ?? '',
    [companyIds],
  );

  const fetchKey = useMemo(
    () =>
      JSON.stringify({
        schemaId: schema?.id ?? '',
        searchTerm,
        sortConfig,
        companyKey,
      }),
    [schema?.id, searchTerm, sortConfig, companyKey],
  );

  const loadRootsRef = useRef(loadRoots);
  const loadSearchResultsRef = useRef(loadSearchResults);
  const lazyHierarchyResetRef = useRef(lazyHierarchyReset);
  const searchTermRef = useRef(searchTerm);
  const companyIdsRef = useRef(companyIds);
  const sortConfigRef = useRef(sortConfig);
  const schemaIdRef = useRef(schema?.id);

  useEffect(() => {
    loadRootsRef.current = loadRoots;
    loadSearchResultsRef.current = loadSearchResults;
    lazyHierarchyResetRef.current = lazyHierarchyReset;
  }, [loadRoots, loadSearchResults, lazyHierarchyReset]);

  useEffect(() => {
    searchTermRef.current = searchTerm;
    companyIdsRef.current = companyIds;
    sortConfigRef.current = sortConfig;
    schemaIdRef.current = schema?.id;
  }, [searchTerm, companyIds, sortConfig, schema?.id]);

  const refresh = useCallback(async () => {
    if (!schema?.id) return;
    setSettledFetchKey(null);
    try {
      const trimmed = searchTerm.trim();
      if (trimmed) {
        lazyHierarchyReset();
        const queryParams = new URLSearchParams();
        queryParams.set('search', trimmed);
        queryParams.set('page', '1');
        queryParams.set('limit', String(HIERARCHY_SEARCH_MAX_RESULTS));
        queryParams.set('includeAncestors', 'true');
        if (companyIds?.length) {
          queryParams.set('companyIds', companyIds.join(','));
        }
        if (sortConfig.length > 0) {
          queryParams.set('sortArray', JSON.stringify(sortConfig));
        }
        const response = await apiRequest<any[]>(
          `/api/data/${encodeURIComponent(schema.id)}?${queryParams.toString()}`,
          { disableCache: true },
        );
        if (response.success && Array.isArray(response.data)) {
          const meta = (response.meta ?? {}) as {
            matchIds?: unknown;
            includeAncestors?: unknown;
          };
          const matchIds = Array.isArray(meta.matchIds)
            ? meta.matchIds.map((id) => String(id))
            : undefined;
          const rows =
            meta.includeAncestors === true
              ? response.data
              : capHierarchySearchResults(response.data);
          await loadSearchResults(rows, {
            matchIds,
            ancestorsIncluded: meta.includeAncestors === true,
          });
        } else {
          await loadSearchResults([]);
        }
        return;
      }
      lazyHierarchyReset();
      await loadRoots({ force: true });
    } finally {
      setSettledFetchKey(fetchKey);
    }
  }, [
    schema,
    searchTerm,
    companyIds,
    sortConfig,
    loadRoots,
    loadSearchResults,
    lazyHierarchyReset,
    fetchKey,
  ]);

  const expandAll = useCallback(async () => {
    await loadForest();
  }, [loadForest]);

  const collapseAll = useCallback(() => {
    lazyCollapseAll?.();
  }, [lazyCollapseAll]);

  const imperativeHandle = useMemo<HierarchyViewIslandHandle>(
    () => ({
      applyMutation,
      refresh,
      expandAll,
      collapseAll,
    }),
    [applyMutation, refresh, expandAll, collapseAll],
  );

  useImperativeHandle(ref, () => imperativeHandle, [imperativeHandle]);

  useEffect(() => {
    onHandleChange?.(imperativeHandle);
    return () => {
      onHandleChange?.(null);
    };
  }, [imperativeHandle, onHandleChange]);

  useEffect(() => {
    onReady?.();
  }, [onReady]);

  useEffect(() => {
    onItemsChange?.(items);
  }, [items, onItemsChange]);

  const fetchInFlight = Boolean(filtersReady) && settledFetchKey !== fetchKey;
  const reportLoading =
    !filtersReady || isLoading || fetchInFlight || (items.length === 0 && fallbackLoading);

  useEffect(() => {
    onLoadingChange?.(reportLoading);
  }, [reportLoading, onLoadingChange]);

  useEffect(() => {
    return () => {
      lazyHierarchyResetRef.current();
    };
  }, []);

  // Depend only on fetchKey (stable JSON identity) — not companyIds/sortConfig array
  // references, which can change every parent render and re-enter the fetch effect.
  const hierarchyFetchIdentityRef = useRef<string | null>(null);
  useEffect(() => {
    if (!filtersReady) {
      return;
    }

    const identity = fetchKey;
    if (hierarchyFetchIdentityRef.current !== identity) {
      hierarchyFetchIdentityRef.current = identity;
      lazyHierarchyResetRef.current();
    }

    let cancelled = false;

    const run = async () => {
      try {
        const trimmed = searchTermRef.current.trim();
        const ids = companyIdsRef.current;
        const sorts = sortConfigRef.current;
        const schemaId = schemaIdRef.current;
        if (trimmed) {
          const queryParams = new URLSearchParams();
          queryParams.set('search', trimmed);
          queryParams.set('page', '1');
          queryParams.set('limit', String(HIERARCHY_SEARCH_MAX_RESULTS));
          queryParams.set('includeAncestors', 'true');
          if (ids?.length) {
            queryParams.set('companyIds', ids.join(','));
          }
          if (sorts.length > 0) {
            queryParams.set('sortArray', JSON.stringify(sorts));
          }
          const listBase = schemaId
            ? `/api/data/${encodeURIComponent(schemaId)}`
            : '';
          if (!listBase) return;
          const response = await apiRequest<any[]>(
            `${listBase}?${queryParams.toString()}`,
            { disableCache: true },
          );
          if (cancelled) return;
          if (response.success && Array.isArray(response.data)) {
            const meta = (response.meta ?? {}) as {
              matchIds?: unknown;
              includeAncestors?: unknown;
            };
            const matchIds = Array.isArray(meta.matchIds)
              ? meta.matchIds.map((id) => String(id))
              : undefined;
            const rows =
              meta.includeAncestors === true
                ? response.data
                : capHierarchySearchResults(response.data);
            await loadSearchResultsRef.current(rows, {
              matchIds,
              ancestorsIncluded: meta.includeAncestors === true,
            });
          } else {
            await loadSearchResultsRef.current([]);
          }
          return;
        }
        await loadRootsRef.current();
      } finally {
        if (!cancelled) {
          setSettledFetchKey(identity);
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [filtersReady, fetchKey]);

  const displayItems = items.length > 0 ? items : fallbackItems;
  const mappedRows = mapRowsForInlineEditing
    ? mapRowsForInlineEditing(displayItems)
    : displayItems;

  return (
    <TableWrapper
      tableConfig={{ ...tableConfig, data: mappedRows, loading: reportLoading }}
      columns={columns}
      data={mappedRows}
      showCards={false}
      disableAnimation={false}
      index={0}
      isLoading={reportLoading}
      onRowClick={onRowClick}
      highlightQuery={highlightQuery}
      schema={schema}
      inlineEditor={inlineEditor}
      lazyHierarchy={lazyHierarchy}
    />
  );
});

HierarchicalTableIsland.displayName = 'HierarchicalTableIsland';
