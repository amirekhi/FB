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
import { HierarchyView } from '@/gradian-ui/data-display/hierarchy/HierarchyView';
import type { HierarchyMutation } from '@/gradian-ui/schema-manager/utils/hierarchy-mutation.util';

export type HierarchyViewIslandHandle = {
  applyMutation: (mutation: HierarchyMutation) => void;
  refresh: () => Promise<void>;
  expandAll: () => Promise<void>;
  collapseAll: () => void;
};

export type HierarchyViewIslandProps = {
  schema: FormSchema;
  companyIds?: string[];
  searchTerm: string; // debounced
  sortConfig: SortConfig[];
  /** Flat list fallback while non-lazy / initial bridge; can be [] when purely lazy */
  fallbackItems?: any[];
  fallbackLoading?: boolean;
  showUserDetails: boolean;
  relationTargetSchemasById?: Record<string, FormSchema | undefined>;
  onAddChild: (entity?: any) => void;
  onAddChildWithAi?: (entity: any) => void;
  onEdit: (entity: any) => void;
  onDelete: (entity: any) => void;
  onChangeParent: (entity: any) => void;
  onView: (entity: any) => void;
  onViewDetail: (entity: any) => void;
  onDiscussions?: (entity: any) => void;
  onAuditTrail?: (entity: any) => void;
  /** Per-entity edit loading (spinner + lock on edit button until FormModal closes). */
  isEditLoading?: Record<string, boolean>;
  /** Notify parent so useEntityHierarchyActions / listRefreshLoading stay correct */
  onItemsChange?: (items: any[]) => void;
  onLoadingChange?: (loading: boolean) => void;
  /** Fired after the imperative handle is ready (chunk mounted). */
  onReady?: () => void;
  /**
   * next/dynamic often drops refs; parent should prefer this over ref={...}
   * for refresh / expandAll / applyMutation.
   */
  onHandleChange?: (handle: HierarchyViewIslandHandle | null) => void;
};

export const HierarchyViewIsland = forwardRef<
  HierarchyViewIslandHandle,
  HierarchyViewIslandProps
>(function HierarchyViewIsland(
  {
    schema,
    companyIds,
    searchTerm,
    sortConfig,
    fallbackItems = [],
    fallbackLoading = false,
    showUserDetails,
    relationTargetSchemasById,
    onAddChild,
    onAddChildWithAi,
    onEdit,
    onDelete,
    onChangeParent,
    onView,
    onViewDetail,
    onDiscussions,
    onAuditTrail,
    isEditLoading,
    onItemsChange,
    onLoadingChange,
    onReady,
    onHandleChange,
  },
  ref,
) {
  const [hierarchyCollapseToken, setHierarchyCollapseToken] = useState(0);
  /** Last fetchKey whose roots/search request has fully settled (success or empty). */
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
    // Force skeleton until this refresh settles (even if fetchKey is unchanged).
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
      // Hard reset so coalesced/cached root flights cannot no-op a manual refresh.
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
    setHierarchyCollapseToken((prev) => prev + 1);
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

  // Prefer callback registration: next/dynamic frequently leaves ref.current null.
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

  // Derive loading during render so EmptyState never wins a frame before the effect runs.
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

  // Lazy hierarchy: load roots or hybrid search results.
  // Reset only when the fetch identity changes — not on Strict Mode's effect re-run with the
  // same key (that used to abort the first roots flight and start a second pending /hierarchy).
  // Depend only on fetchKey (stable JSON identity) — not companyIds/sortConfig array refs.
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

  // Collapse all hierarchy nodes when search is cleared
  const prevSearchRef = useRef<string>('');
  useEffect(() => {
    if (prevSearchRef.current && !searchTerm.trim()) {
      setHierarchyCollapseToken((prev) => prev + 1);
    }
    prevSearchRef.current = searchTerm;
  }, [searchTerm]);

  const displayItems = items.length > 0 ? items : fallbackItems;
  const displayLoading = reportLoading;

  return (
    <HierarchyView
      schema={schema}
      items={displayItems}
      searchTerm={searchTerm}
      onAddChild={onAddChild}
      onAddChildWithAi={onAddChildWithAi}
      onEdit={onEdit}
      onDelete={onDelete}
      onChangeParent={onChangeParent}
      onView={onView}
      onViewDetail={onViewDetail}
      onDiscussions={onDiscussions}
      onAuditTrail={onAuditTrail}
      isEditLoading={isEditLoading}
      collapseAllTrigger={hierarchyCollapseToken}
      isLoading={displayLoading}
      showUserDetails={showUserDetails}
      relationTargetSchemasById={relationTargetSchemasById}
      lazyHierarchy={lazyHierarchy}
      onExpandAllForest={() => loadForest()}
    />
  );
});
