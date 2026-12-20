'use client';

import { useCallback, useMemo, useRef, useState, useEffect } from 'react';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  buildHierarchyTree,
  compareEntitiesByCode,
  getAncestorIds,
  getParentIdFromEntity,
  HierarchyNode,
} from '@/gradian-ui/schema-manager/utils/hierarchy-utils';
import type { HierarchyMutation } from '@/gradian-ui/schema-manager/utils/hierarchy-mutation.util';
import type { HierarchyLazyResult } from '@/gradian-ui/shared/domain/utils/hierarchy-lazy.util';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { HIERARCHY_FOREST_MAX_NODES } from '@/gradian-ui/data-display/hierarchy/hierarchy-search-limits';
import {
  entityMatchesFlatFieldFilters,
  pickFlatFieldFilterParams,
} from '@/gradian-ui/data-display/utils/match-flat-field-query-filters.util';

export type LazyHierarchyMode = 'lazy' | 'forest' | 'search';

export interface UseLazyHierarchyOptions {
  schema: FormSchema | null | undefined;
  /** Optional explicit schema id (falls back to `schema.id`). */
  schemaId?: string | null;
  companyIds?: string[];
  enabled?: boolean;
  queryExtras?: Record<string, string>;
}

const ROOT_KEY = '__root__';

function normalizeId(input: unknown): string {
  return String(input ?? '').trim();
}

function collectDescendantIds(
  parentId: string,
  childrenMap: Map<string, string[]>,
): string[] {
  const result: string[] = [];
  const stack = [...(childrenMap.get(parentId) ?? [])];
  while (stack.length > 0) {
    const id = stack.pop()!;
    result.push(id);
    const kids = childrenMap.get(id);
    if (kids?.length) stack.push(...kids);
  }
  return result;
}

function nodeIsExpandable(
  id: string,
  childrenMap: Map<string, string[]>,
  hasChildrenById: Map<string, boolean>,
): boolean {
  if (hasChildrenById.get(id) === true) return true;
  return (childrenMap.get(id)?.length ?? 0) > 0;
}

/** This node plus loaded descendants that still have children. */
function collectExpandableIds(
  rootId: string,
  childrenMap: Map<string, string[]>,
  hasChildrenById: Map<string, boolean>,
): string[] {
  const ids: string[] = [];
  const walk = (id: string) => {
    if (!nodeIsExpandable(id, childrenMap, hasChildrenById)) return;
    ids.push(id);
    for (const kid of childrenMap.get(id) ?? []) {
      walk(kid);
    }
  };
  walk(rootId);
  return ids;
}

function buildHierarchyUrl(
  schemaId: string,
  params: Record<string, string | undefined>,
): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      sp.set(key, value);
    }
  }
  const qs = sp.toString();
  return `/api/data/${encodeURIComponent(schemaId)}/hierarchy${qs ? `?${qs}` : ''}`;
}

export interface UseLazyHierarchyReturn {
  items: any[];
  roots: HierarchyNode[];
  nodeMap: Map<string, HierarchyNode>;
  isLoading: boolean;
  mode: LazyHierarchyMode;
  loadedParents: Set<string>;
  loadingParents: Set<string>;
  loadingSubtrees: Set<string>;
  hasChildrenById: Map<string, boolean>;
  expandedIds: Set<string>;
  setExpandedIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  loadRoots: (options?: { force?: boolean }) => Promise<void>;
  loadChildren: (parentId: string) => Promise<void>;
  expandSubtree: (nodeId: string) => Promise<void>;
  loadForest: () => Promise<void>;
  collapseSubtree: (nodeId: string) => void;
  collapseAll: () => void;
  mergeSearchResults: (matches: any[]) => void;
  loadSearchResults: (
    matches: any[],
    options?: { matchIds?: string[]; ancestorsIncluded?: boolean },
  ) => Promise<void>;
  /** Fetch ancestor chains for pre-selected rows and merge into the current lazy tree. */
  loadSelectionContext: (seeds: any[]) => Promise<void>;
  mergeExtraItems: (items: any[]) => void;
  applyMutation: (mutation: HierarchyMutation) => void;
  reset: () => void;
  nodeHasChildren: (nodeId: string, node?: HierarchyNode) => boolean;
  isParentLoading: (parentId: string) => boolean;
  isSubtreeLoading: (nodeId: string) => boolean;
  isParentLoaded: (parentId: string) => boolean;
  isSubtreeDeepExpanded: (nodeId: string) => boolean;
}

export function useLazyHierarchy(
  options: UseLazyHierarchyOptions,
): UseLazyHierarchyReturn {
  const { schema, companyIds, enabled = true, queryExtras } = options;
  const schemaId =
    (typeof options.schemaId === 'string' && options.schemaId.trim()
      ? options.schemaId.trim()
      : undefined) || schema?.id;

  const [nodesById, setNodesById] = useState<Map<string, any>>(new Map());
  const [childrenByParentId, setChildrenByParentId] = useState<
    Map<string, string[]>
  >(new Map());
  const [hasChildrenById, setHasChildrenById] = useState<Map<string, boolean>>(
    new Map(),
  );
  const [loadedParents, setLoadedParents] = useState<Set<string>>(new Set());
  const [loadingParents, setLoadingParents] = useState<Set<string>>(new Set());
  const [loadingSubtrees, setLoadingSubtrees] = useState<Set<string>>(
    new Set(),
  );
  const [isLoading, setIsLoading] = useState(false);
  const [mode, setMode] = useState<LazyHierarchyMode>('lazy');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [deepExpandedIds, setDeepExpandedIds] = useState<Set<string>>(new Set());

  const inFlightRef = useRef<Set<string>>(new Set());
  /** Coalesce concurrent loadRoots callers (picker effect races) onto one flight. */
  const rootsFlightRef = useRef<Promise<void> | null>(null);
  const rootsLoadedRef = useRef(false);
  const childrenByParentIdRef = useRef<Map<string, string[]>>(new Map());
  const nodesByIdRef = useRef<Map<string, any>>(new Map());
  const mountedRef = useRef(true);
  const abortControllersRef = useRef<Set<AbortController>>(new Set());
  /**
   * Latest user-driven level/subtree expand. Starting another expand aborts the previous
   * so only one hierarchy expand request runs at a time.
   */
  const interactiveExpandRef = useRef<{
    controller: AbortController;
    flightKey: string;
  } | null>(null);
  const companyKey = companyIds?.slice().sort().join(',') ?? '';
  const fieldFilters = useMemo(
    () => pickFlatFieldFilterParams(queryExtras ?? undefined),
    [queryExtras],
  );
  const fieldFiltersKey = useMemo(
    () =>
      Object.entries(fieldFilters)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, value]) => `${key}=${value}`)
        .join('&'),
    [fieldFilters],
  );

  const abortAllFetches = useCallback(() => {
    for (const controller of abortControllersRef.current) {
      controller.abort();
    }
    abortControllersRef.current.clear();
    interactiveExpandRef.current = null;
  }, []);

  const beginFetch = useCallback(() => {
    const controller = new AbortController();
    abortControllersRef.current.add(controller);
    return controller;
  }, []);

  const endFetch = useCallback((controller: AbortController) => {
    abortControllersRef.current.delete(controller);
  }, []);

  const beginInteractiveExpand = useCallback(
    (flightKey: string) => {
      const previous = interactiveExpandRef.current;
      if (previous) {
        previous.controller.abort();
        inFlightRef.current.delete(previous.flightKey);
        // Leave endFetch to the aborted request's finally so unmount tracking stays accurate.
        setLoadingParents(new Set());
        setLoadingSubtrees(new Set());
      }
      const controller = beginFetch();
      interactiveExpandRef.current = { controller, flightKey };
      inFlightRef.current.add(flightKey);
      return controller;
    },
    [beginFetch],
  );

  const endInteractiveExpand = useCallback(
    (flightKey: string, controller: AbortController) => {
      if (interactiveExpandRef.current?.controller === controller) {
        interactiveExpandRef.current = null;
      }
      inFlightRef.current.delete(flightKey);
      endFetch(controller);
    },
    [endFetch],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortAllFetches();
    };
  }, [abortAllFetches]);

  useEffect(() => {
    nodesByIdRef.current = nodesById;
  }, [nodesById]);

  const baseParams = useMemo(() => {
    const p: Record<string, string | undefined> = {
      includeHasChildren: 'true',
      ...fieldFilters,
    };
    if (companyKey) {
      p.companyIds = companyKey;
    }
    return p;
  }, [companyKey, fieldFilters]);

  // Field filters (e.g. entityType) change the visible tree — force a fresh roots load.
  useEffect(() => {
    rootsLoadedRef.current = false;
  }, [fieldFiltersKey, companyKey, schemaId]);

  const mergeNodes = useCallback(
    (incoming: any[], parentId?: string | null) => {
      const usable = incoming.filter(
        (row) =>
          row &&
          row.inactive !== true &&
          row.deleted !== true &&
          entityMatchesFlatFieldFilters(row as Record<string, unknown>, fieldFilters),
      );
      setNodesById((prev) => {
        const next = new Map(prev);
        for (const row of usable) {
          const id = normalizeId(row?.id);
          if (!id) continue;
          next.set(id, { ...next.get(id), ...row });
        }
        return next;
      });

      setHasChildrenById((prev) => {
        const next = new Map(prev);
        for (const row of usable) {
          const id = normalizeId(row?.id);
          if (!id) continue;
          if (typeof row?.hasChildren === 'boolean') {
            next.set(id, row.hasChildren);
          }
        }
        return next;
      });

      if (parentId !== undefined) {
        const pid = parentId ? normalizeId(parentId) : ROOT_KEY;
        const childIds = usable
          .map((row) => normalizeId(row?.id))
          .filter(Boolean);
        const entityById = new Map<string, unknown>(nodesByIdRef.current);
        for (const row of usable) {
          const id = normalizeId(row?.id);
          if (!id) continue;
          entityById.set(id, { ...(entityById.get(id) as object | undefined), ...row });
        }
        setChildrenByParentId((prev) => {
          const next = new Map(prev);
          const existing = next.get(pid) ?? [];
          const merged = [...new Set([...existing, ...childIds])];
          merged.sort((a, b) =>
            compareEntitiesByCode(entityById.get(a), entityById.get(b)),
          );
          next.set(pid, merged);
          childrenByParentIdRef.current = next;
          return next;
        });
      }
    },
    [fieldFilters],
  );

  const fetchLevel = useCallback(
    async (
      params: Record<string, string | undefined>,
      signal?: AbortSignal,
    ): Promise<HierarchyLazyResult | null> => {
      if (!schemaId || !mountedRef.current) return null;
      const ownsController = !signal;
      const controller = ownsController ? beginFetch() : null;
      const effectiveSignal = signal ?? controller!.signal;
      try {
        const url = buildHierarchyUrl(schemaId, { ...baseParams, ...params });
        const response = await apiRequest<HierarchyLazyResult>(url, {
          disableCache: true,
          signal: effectiveSignal,
        });
        if (effectiveSignal.aborted || !mountedRef.current) return null;
        if (response.success && response.data) {
          return response.data;
        }
        return null;
      } catch (err) {
        if (
          (err instanceof DOMException && err.name === 'AbortError') ||
          (err instanceof Error && err.name === 'AbortError') ||
          effectiveSignal.aborted
        ) {
          return null;
        }
        throw err;
      } finally {
        if (controller) endFetch(controller);
      }
    },
    [schemaId, baseParams, beginFetch, endFetch],
  );

  const reset = useCallback(() => {
    abortAllFetches();
    setNodesById(new Map());
    const emptyChildren = new Map<string, string[]>();
    setChildrenByParentId(emptyChildren);
    childrenByParentIdRef.current = emptyChildren;
    setHasChildrenById(new Map());
    setLoadedParents(new Set());
    setLoadingParents(new Set());
    setLoadingSubtrees(new Set());
    setExpandedIds(new Set());
    setDeepExpandedIds(new Set());
    setMode('lazy');
    inFlightRef.current.clear();
    rootsFlightRef.current = null;
    rootsLoadedRef.current = false;
  }, [abortAllFetches]);

  const collapseSubtree = useCallback((nodeId: string) => {
    const nid = normalizeId(nodeId);
    if (!nid) return;
    const childrenMap = childrenByParentIdRef.current;
    const descendantIds = collectDescendantIds(nid, childrenMap);

    setChildrenByParentId((prev) => {
      const next = new Map(prev);
      next.delete(nid);
      for (const id of descendantIds) {
        next.delete(id);
      }
      childrenByParentIdRef.current = next;
      return next;
    });

    if (descendantIds.length > 0) {
      setNodesById((prev) => {
        const next = new Map(prev);
        for (const id of descendantIds) {
          next.delete(id);
        }
        return next;
      });
    }

    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.delete(nid);
      for (const id of descendantIds) {
        next.delete(id);
      }
      return next;
    });

    setLoadedParents((prev) => {
      const next = new Set(prev);
      next.delete(nid);
      for (const id of descendantIds) {
        next.delete(id);
      }
      return next;
    });

    setDeepExpandedIds((prev) => {
      const next = new Set(prev);
      next.delete(nid);
      for (const id of descendantIds) {
        next.delete(id);
      }
      return next;
    });
  }, []);

  const collapseAll = useCallback(() => {
    const rootIds = childrenByParentIdRef.current.get(ROOT_KEY) ?? [];

    setExpandedIds(new Set());
    setDeepExpandedIds(new Set());
    setLoadingParents(new Set());
    setLoadingSubtrees(new Set());
    setMode('lazy');

    setChildrenByParentId(() => {
      const next = new Map<string, string[]>();
      if (rootIds.length > 0) {
        next.set(ROOT_KEY, [...rootIds]);
      }
      childrenByParentIdRef.current = next;
      return next;
    });

    setNodesById((prev) => {
      const next = new Map<string, any>();
      for (const id of rootIds) {
        const node = prev.get(id);
        if (node) next.set(id, node);
      }
      return next;
    });

    setLoadedParents(new Set([ROOT_KEY]));
  }, []);

  const loadRoots = useCallback(async (options?: { force?: boolean }) => {
    if (!enabled || !schemaId) return;
    const force = options?.force === true;

    if (force) {
      // Manual refresh must always hit the network, even if roots were already loaded
      // or a coalesced flight just finished.
      rootsLoadedRef.current = false;
      if (rootsFlightRef.current) {
        // Drop coalescing pointer; in-flight request is aborted below via abortAllFetches
        // only for interactive controllers — abort roots by aborting all tracked controllers.
        abortAllFetches();
        rootsFlightRef.current = null;
        inFlightRef.current.delete('roots');
        inFlightRef.current.delete('forest');
      }
    }

    // Picker open effects often remount/re-run while a roots fetch is in flight.
    // A hard early-return left Change-parent on an empty list until manual refresh.
    for (let attempt = 0; attempt < 2; attempt++) {
      if (!enabled || !schemaId) return;

      if (rootsFlightRef.current) {
        await rootsFlightRef.current;
        if (!enabled || !schemaId) return;
        if (!force && rootsLoadedRef.current) return;
        if (force) {
          rootsLoadedRef.current = false;
        } else {
          // Previous flight aborted/failed before marking roots loaded — retry once.
          continue;
        }
      }

      if (!force && rootsLoadedRef.current && (childrenByParentIdRef.current.get(ROOT_KEY)?.length ?? 0) > 0) {
        return;
      }

      const flightKey = 'roots';
      const run = (async () => {
        inFlightRef.current.add(flightKey);
        inFlightRef.current.delete('forest');
        setIsLoading(true);
        setMode('lazy');
        rootsLoadedRef.current = false;
        try {
          const data = await fetchLevel({ scope: 'roots', limit: '1000' });
          // Aborted/failed requests return null — do not wipe the tree so retries can recover.
          if (!data || !mountedRef.current) return;
          setNodesById(new Map());
          const emptyChildren = new Map<string, string[]>();
          setChildrenByParentId(emptyChildren);
          childrenByParentIdRef.current = emptyChildren;
          setHasChildrenById(new Map());
          setLoadedParents(new Set());
          setExpandedIds(new Set());
          setDeepExpandedIds(new Set());
          if (Array.isArray(data.nodes)) {
            mergeNodes(data.nodes, null);
          }
          setLoadedParents(new Set([ROOT_KEY]));
          rootsLoadedRef.current = true;
        } finally {
          inFlightRef.current.delete(flightKey);
          if (mountedRef.current) {
            setIsLoading(false);
          }
        }
      })();

      rootsFlightRef.current = run;
      try {
        await run;
      } finally {
        if (rootsFlightRef.current === run) {
          rootsFlightRef.current = null;
        }
      }

      if (rootsLoadedRef.current || !enabled) return;
    }
  }, [enabled, schemaId, fetchLevel, mergeNodes, abortAllFetches]);

  const loadChildren = useCallback(
    async (parentId: string) => {
      const pid = normalizeId(parentId);
      if (!enabled || !schemaId || !pid) return;
      const flightKey = `children:${pid}`;
      if (inFlightRef.current.has(flightKey)) return;
      const controller = beginInteractiveExpand(flightKey);
      setLoadingParents((prev) => new Set(prev).add(pid));
      try {
        const data = await fetchLevel(
          { parentId: pid, limit: '1000' },
          controller.signal,
        );
        if (controller.signal.aborted || !mountedRef.current) return;
        if (data?.nodes) {
          mergeNodes(data.nodes, pid);
        }
        setLoadedParents((prev) => new Set(prev).add(pid));
      } finally {
        endInteractiveExpand(flightKey, controller);
        setLoadingParents((prev) => {
          const next = new Set(prev);
          next.delete(pid);
          return next;
        });
      }
    },
    [
      enabled,
      schemaId,
      fetchLevel,
      mergeNodes,
      beginInteractiveExpand,
      endInteractiveExpand,
    ],
  );

  const expandSubtree = useCallback(
    async (nodeId: string) => {
      const nid = normalizeId(nodeId);
      if (!enabled || !schemaId || !nid) return;
      const flightKey = `subtree:${nid}`;
      if (inFlightRef.current.has(flightKey)) return;
      const controller = beginInteractiveExpand(flightKey);
      setLoadingSubtrees((prev) => new Set(prev).add(nid));
      try {
        const extraQs = Object.entries(fieldFilters)
          .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
          .join('&');
        const companyQs = companyKey
          ? `companyIds=${encodeURIComponent(companyKey)}`
          : '';
        const qs = [companyQs, extraQs].filter(Boolean).join('&');
        let nodes: any[] = [];
        try {
          const response = await apiRequest<{ nodes: any[] }>(
            `/api/data/${encodeURIComponent(schemaId)}/${encodeURIComponent(nid)}/recursive?recursiveType=downward${qs ? `&${qs}` : ''}`,
            { disableCache: true, signal: controller.signal },
          );
          if (controller.signal.aborted || !mountedRef.current) return;
          nodes = response.success ? response.data?.nodes ?? [] : [];
        } catch (err) {
          if (
            (err instanceof DOMException && err.name === 'AbortError') ||
            (err instanceof Error && err.name === 'AbortError') ||
            controller.signal.aborted
          ) {
            return;
          }
          throw err;
        }
        if (!mountedRef.current) return;
        if (nodes.length > 0) {
          mergeNodes(nodes);
          const { nodeMap } = buildHierarchyTree(nodes);
          setChildrenByParentId((prev) => {
            const next = new Map(prev);
            for (const node of nodeMap.values()) {
              const parentId = getParentIdFromEntity(node.entity);
              const parentKey = parentId ? normalizeId(parentId) : ROOT_KEY;
              if (node.children.length > 0) {
                next.set(
                  node.id,
                  node.children.map((c) => c.id),
                );
              }
              if (parentKey !== ROOT_KEY) {
                const existing = next.get(parentKey) ?? [];
                if (!existing.includes(node.id)) {
                  next.set(parentKey, [...existing, node.id]);
                }
              } else {
                const roots = next.get(ROOT_KEY) ?? [];
                if (!roots.includes(node.id)) {
                  next.set(ROOT_KEY, [...roots, node.id]);
                }
              }
            }
            childrenByParentIdRef.current = next;
            return next;
          });
          setHasChildrenById((prev) => {
            const next = new Map(prev);
            for (const node of nodeMap.values()) {
              next.set(node.id, node.children.length > 0);
            }
            return next;
          });
          setExpandedIds((prev) => {
            const merged = new Set(prev);
            merged.add(nid);
            for (const node of nodeMap.values()) {
              if (node.children.length > 0) merged.add(node.id);
            }
            return merged;
          });
          setLoadedParents((prev) => {
            const merged = new Set(prev);
            merged.add(nid);
            for (const node of nodeMap.values()) {
              if (node.children.length > 0) merged.add(node.id);
            }
            return merged;
          });
          setDeepExpandedIds((prev) => {
            const merged = new Set(prev);
            merged.add(nid);
            for (const node of nodeMap.values()) {
              if (node.children.length > 0) merged.add(node.id);
            }
            return merged;
          });
        } else {
          setExpandedIds((prev) => new Set(prev).add(nid));
        }
      } finally {
        endInteractiveExpand(flightKey, controller);
        setLoadingSubtrees((prev) => {
          const next = new Set(prev);
          next.delete(nid);
          return next;
        });
      }
    },
    [
      enabled,
      schemaId,
      companyKey,
      fieldFilters,
      mergeNodes,
      beginInteractiveExpand,
      endInteractiveExpand,
    ],
  );

  const loadForest = useCallback(async () => {
    if (!enabled || !schemaId) return;
    const flightKey = 'forest';
    if (inFlightRef.current.has(flightKey)) return;
    inFlightRef.current.add(flightKey);
    inFlightRef.current.delete('roots');
    rootsFlightRef.current = null;
    // Keep the existing tree mounted while fetching — a full isLoading swap
    // unmounts HierarchyView rows and jumps the page scroller to the top.
    const showBlockingLoader = !rootsLoadedRef.current;
    if (showBlockingLoader) {
      setIsLoading(true);
    }
    setMode('forest');
    try {
      const data = await fetchLevel({ scope: 'forest', limit: String(HIERARCHY_FOREST_MAX_NODES) });
      if (!data?.nodes || !mountedRef.current) return;

      // Build the next forest locally, then commit in one batch (no empty intermediate).
      const usable = data.nodes.filter(
        (row) =>
          row &&
          row.inactive !== true &&
          row.deleted !== true &&
          entityMatchesFlatFieldFilters(row as Record<string, unknown>, fieldFilters),
      );
      const { roots: forestRoots, nodeMap } = buildHierarchyTree(usable);
      const nextNodes = new Map<string, any>();
      for (const node of nodeMap.values()) {
        nextNodes.set(node.id, node.entity);
      }
      const nextChildren = new Map<string, string[]>();
      nextChildren.set(
        ROOT_KEY,
        forestRoots.map((r) => r.id),
      );
      for (const node of nodeMap.values()) {
        if (node.children.length > 0) {
          nextChildren.set(
            node.id,
            node.children.map((c) => c.id),
          );
        }
      }
      const nextHasChildren = new Map<string, boolean>();
      nodeMap.forEach((node, id) => {
        nextHasChildren.set(id, node.children.length > 0);
      });
      const allLoaded = new Set<string>([ROOT_KEY]);
      nodeMap.forEach((node) => {
        if (node.children.length > 0) allLoaded.add(node.id);
      });
      const allExpand = new Set<string>();
      nodeMap.forEach((node) => {
        if (node.children.length > 0) allExpand.add(node.id);
      });

      nodesByIdRef.current = nextNodes;
      childrenByParentIdRef.current = nextChildren;
      setNodesById(nextNodes);
      setChildrenByParentId(nextChildren);
      setHasChildrenById(nextHasChildren);
      setLoadedParents(allLoaded);
      setExpandedIds(allExpand);
      setDeepExpandedIds(new Set());
      rootsLoadedRef.current = true;
    } finally {
      inFlightRef.current.delete(flightKey);
      if (showBlockingLoader && mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [enabled, schemaId, fetchLevel, fieldFilters]);

  const applyMutation = useCallback((mutation: HierarchyMutation) => {
    switch (mutation.type) {
      case 'upsert': {
        const entities = mutation.entities ?? [];
        if (entities.length === 0) return;

        const reparents: Array<{
          id: string;
          previousParentId: string | null;
          newParentId: string | null;
          entity: any;
        }> = [];

        for (const row of entities) {
          const id = normalizeId(row?.id);
          if (!id) continue;
          const existing = nodesByIdRef.current.get(id);
          const merged = { ...existing, ...row };
          if (existing) {
            const previousParentId = getParentIdFromEntity(existing);
            const newParentId = getParentIdFromEntity(merged);
            if (previousParentId !== newParentId) {
              reparents.push({
                id,
                previousParentId,
                newParentId,
                entity: merged,
              });
            }
          }
        }

        setNodesById((prev) => {
          const next = new Map(prev);
          for (const row of entities) {
            const id = normalizeId(row?.id);
            if (!id) continue;
            next.set(id, { ...next.get(id), ...row });
          }
          nodesByIdRef.current = next;
          return next;
        });

        setHasChildrenById((prev) => {
          const next = new Map(prev);
          const parentsWithNewChildren = new Set<string>();
          for (const row of entities) {
            const id = normalizeId(row?.id);
            if (!id) continue;
            if (typeof row?.hasChildren === 'boolean') {
              next.set(id, row.hasChildren);
            }
            const parentId = getParentIdFromEntity({ ...nodesByIdRef.current.get(id), ...row });
            if (parentId) {
              parentsWithNewChildren.add(normalizeId(parentId));
            }
          }
          for (const parentId of parentsWithNewChildren) {
            next.set(parentId, true);
          }
          for (const reparent of reparents) {
            if (reparent.previousParentId) {
              const oldKey = normalizeId(reparent.previousParentId);
              const remaining = (childrenByParentIdRef.current.get(oldKey) ?? []).filter(
                (childId) => childId !== reparent.id,
              );
              next.set(oldKey, remaining.length > 0);
            }
            if (reparent.newParentId) {
              next.set(normalizeId(reparent.newParentId), true);
            }
          }
          if (mutation.expandParentId) {
            next.set(normalizeId(mutation.expandParentId), true);
          }
          return next;
        });

        setChildrenByParentId((prev) => {
          const next = new Map(prev);
          for (const row of entities) {
            const id = normalizeId(row?.id);
            if (!id) continue;
            const parentId = getParentIdFromEntity({ ...nodesByIdRef.current.get(id), ...row });
            const parentKey = parentId ? normalizeId(parentId) : ROOT_KEY;
            const existing = next.get(parentKey) ?? [];
            if (!existing.includes(id)) {
              next.set(parentKey, [...existing, id]);
            }
          }
          for (const reparent of reparents) {
            const oldParentKey = reparent.previousParentId
              ? normalizeId(reparent.previousParentId)
              : ROOT_KEY;
            const newParentKey = reparent.newParentId
              ? normalizeId(reparent.newParentId)
              : ROOT_KEY;
            const oldChildren = next.get(oldParentKey) ?? [];
            next.set(
              oldParentKey,
              oldChildren.filter((childId) => childId !== reparent.id),
            );
            const newChildren = next.get(newParentKey) ?? [];
            if (!newChildren.includes(reparent.id)) {
              next.set(newParentKey, [...newChildren, reparent.id]);
            }
          }
          childrenByParentIdRef.current = next;
          return next;
        });

        const expandParentId = mutation.expandParentId
          ? normalizeId(mutation.expandParentId)
          : null;
        if (expandParentId) {
          setExpandedIds((prev) => new Set(prev).add(expandParentId));
          setLoadedParents((prev) => new Set(prev).add(expandParentId));
        }
        break;
      }
      case 'remove': {
        const includeDescendants = mutation.includeDescendants !== false;
        const childrenMap = childrenByParentIdRef.current;
        const idsToRemove = new Set(
          mutation.ids.map((id) => normalizeId(id)).filter(Boolean),
        );

        if (includeDescendants) {
          for (const id of [...idsToRemove]) {
            collectDescendantIds(id, childrenMap).forEach((descendantId) =>
              idsToRemove.add(descendantId),
            );
          }
        }

        if (idsToRemove.size === 0) return;

        const affectedParents = new Set<string>();
        for (const [parentId, childIds] of childrenMap.entries()) {
          if (childIds.some((childId) => idsToRemove.has(childId))) {
            affectedParents.add(parentId);
          }
        }

        setNodesById((prev) => {
          const next = new Map(prev);
          for (const id of idsToRemove) {
            next.delete(id);
          }
          return next;
        });

        setChildrenByParentId((prev) => {
          const next = new Map(prev);
          for (const [parentId, childIds] of next.entries()) {
            const filtered = childIds.filter((childId) => !idsToRemove.has(childId));
            if (filtered.length !== childIds.length) {
              next.set(parentId, filtered);
            }
          }
          for (const id of idsToRemove) {
            next.delete(id);
          }
          childrenByParentIdRef.current = next;
          return next;
        });

        setHasChildrenById((prev) => {
          const next = new Map(prev);
          for (const id of idsToRemove) {
            next.delete(id);
          }
          for (const parentId of affectedParents) {
            if (parentId === ROOT_KEY) continue;
            const remaining = childrenByParentIdRef.current.get(parentId) ?? [];
            next.set(parentId, remaining.length > 0);
          }
          return next;
        });

        setExpandedIds((prev) => {
          const next = new Set(prev);
          for (const id of idsToRemove) {
            next.delete(id);
          }
          return next;
        });

        setLoadedParents((prev) => {
          const next = new Set(prev);
          for (const id of idsToRemove) {
            next.delete(id);
          }
          return next;
        });

        setDeepExpandedIds((prev) => {
          const next = new Set(prev);
          for (const id of idsToRemove) {
            next.delete(id);
          }
          return next;
        });
        break;
      }
      case 'reparent': {
        const id = normalizeId(mutation.entityId);
        if (!id) return;

        const oldParentKey = mutation.previousParentId
          ? normalizeId(mutation.previousParentId)
          : ROOT_KEY;
        const newParentKey = mutation.newParentId
          ? normalizeId(mutation.newParentId)
          : ROOT_KEY;

        setNodesById((prev) => {
          const next = new Map(prev);
          next.set(id, { ...next.get(id), ...mutation.entity });
          return next;
        });

        setChildrenByParentId((prev) => {
          const next = new Map(prev);
          const oldChildren = next.get(oldParentKey) ?? [];
          next.set(
            oldParentKey,
            oldChildren.filter((childId) => childId !== id),
          );
          const newChildren = next.get(newParentKey) ?? [];
          if (!newChildren.includes(id)) {
            next.set(newParentKey, [...newChildren, id]);
          }
          childrenByParentIdRef.current = next;
          return next;
        });

        setHasChildrenById((prev) => {
          const next = new Map(prev);
          if (mutation.previousParentId) {
            const oldKey = normalizeId(mutation.previousParentId);
            const remaining = (childrenByParentIdRef.current.get(oldKey) ?? []).filter(
              (childId) => childId !== id,
            );
            next.set(oldKey, remaining.length > 0);
          }
          if (mutation.newParentId) {
            next.set(normalizeId(mutation.newParentId), true);
          }
          return next;
        });

        const expandParentId = mutation.expandParentId
          ? normalizeId(mutation.expandParentId)
          : mutation.newParentId
            ? normalizeId(mutation.newParentId)
            : null;
        if (expandParentId) {
          setExpandedIds((prev) => new Set(prev).add(expandParentId));
          setLoadedParents((prev) => new Set(prev).add(expandParentId));
        }
        break;
      }
      default:
        break;
    }
  }, []);

  const mergeExtraItems = useCallback(
    (incoming: any[]) => {
      if (!incoming?.length) return;
      applyMutation({ type: 'upsert', entities: incoming });
    },
    [applyMutation],
  );

  const fetchEntityById = useCallback(
    async (entityId: string): Promise<any | null> => {
      if (!schemaId || !entityId || !mountedRef.current) return null;
      const controller = beginFetch();
      try {
        const response = await apiRequest<Record<string, unknown>>(
          `/api/data/${encodeURIComponent(schemaId)}/${encodeURIComponent(entityId)}`,
          { disableCache: true, signal: controller.signal },
        );
        if (controller.signal.aborted || !mountedRef.current) return null;
        return response.success && response.data ? response.data : null;
      } catch (err) {
        if (
          (err instanceof DOMException && err.name === 'AbortError') ||
          (err instanceof Error && err.name === 'AbortError') ||
          controller.signal.aborted
        ) {
          return null;
        }
        throw err;
      } finally {
        endFetch(controller);
      }
    },
    [schemaId, beginFetch, endFetch],
  );

  const fetchEntitiesByIds = useCallback(
    async (ids: string[]): Promise<any[]> => {
      if (!schemaId || ids.length === 0 || !mountedRef.current) return [];
      const unique = [...new Set(ids.map(normalizeId).filter(Boolean))];
      if (unique.length === 0) return [];

      const controller = beginFetch();
      try {
        const qp = new URLSearchParams();
        qp.set('includeIds', unique.join(','));
        qp.set('includeAncestors', 'true');
        qp.set('page', '1');
        qp.set('limit', String(Math.max(unique.length * 8, unique.length)));
        qp.set('includeFieldEnrichment', 'false');
        if (companyIds?.length) {
          qp.set('companyIds', companyIds.join(','));
        }
        if (queryExtras) {
          for (const [key, value] of Object.entries(queryExtras)) {
            if (value) qp.set(key, value);
          }
        }
        const response = await apiRequest<any[]>(
          `/api/data/${encodeURIComponent(schemaId)}?${qp.toString()}`,
          { disableCache: true, signal: controller.signal },
        );
        if (controller.signal.aborted || !mountedRef.current) return [];
        return response.success && Array.isArray(response.data)
          ? response.data
          : [];
      } catch (err) {
        if (
          (err instanceof DOMException && err.name === 'AbortError') ||
          (err instanceof Error && err.name === 'AbortError') ||
          controller.signal.aborted
        ) {
          return [];
        }
        throw err;
      } finally {
        endFetch(controller);
      }
    },
    [schemaId, companyIds, queryExtras, beginFetch, endFetch],
  );

  const fetchAncestorChain = useCallback(
    async (byId: Map<string, any>) => {
      const pendingParents = new Set<string>();
      for (const row of byId.values()) {
        const pid = getParentIdFromEntity(row);
        if (!pid) continue;
        const parentKey = normalizeId(pid);
        if (!parentKey) continue;
        if (byId.has(parentKey) || nodesByIdRef.current.has(parentKey)) continue;
        pendingParents.add(parentKey);
      }

      if (pendingParents.size === 0) return;

      // One Genora call: hydrate missing parents + their ancestors.
      const rows = await fetchEntitiesByIds([...pendingParents]);
      for (const row of rows) {
        const id = normalizeId(row?.id);
        if (id) byId.set(id, row);
      }

      // Rare fallback if a parent ref still cannot be resolved via includeIds.
      for (const row of [...byId.values()]) {
        const pid = getParentIdFromEntity(row);
        if (!pid) continue;
        const parentKey = normalizeId(pid);
        if (
          !parentKey ||
          byId.has(parentKey) ||
          nodesByIdRef.current.has(parentKey)
        ) {
          continue;
        }
        const fetched = await fetchEntityById(parentKey);
        if (fetched) byId.set(parentKey, fetched);
      }
    },
    [fetchEntitiesByIds, fetchEntityById],
  );

  const loadSelectionContext = useCallback(
    async (seeds: any[]) => {
      if (!schemaId || !seeds?.length) return;

      applyMutation({ type: 'upsert', entities: seeds });

      const byId = new Map<string, any>();
      for (const seed of seeds) {
        const id = normalizeId(seed?.id);
        if (!id) continue;
        byId.set(id, { ...nodesByIdRef.current.get(id), ...seed });
      }

      try {
        for (const [id, row] of [...byId.entries()]) {
          if (getParentIdFromEntity(row)) continue;
          const fetched = await fetchEntityById(id);
          if (fetched) {
            byId.set(id, { ...row, ...fetched });
          }
        }

        await fetchAncestorChain(byId);

        const mergedRows: any[] = [];
        for (const row of byId.values()) {
          mergedRows.push(row);
        }
        if (mergedRows.length > 0) {
          applyMutation({ type: 'upsert', entities: mergedRows });
        }

        const combinedById = new Map<string, any>(nodesByIdRef.current);
        for (const row of byId.values()) {
          const id = normalizeId(row?.id);
          if (!id) continue;
          combinedById.set(id, { ...combinedById.get(id), ...row });
        }
        const { nodeMap } = buildHierarchyTree([...combinedById.values()]);
        const toExpand = new Set<string>();
        for (const seed of seeds) {
          const id = normalizeId(seed?.id);
          if (!id) continue;
          getAncestorIds(nodeMap, id).forEach((ancestorId) => toExpand.add(ancestorId));
          toExpand.add(id);
        }
        if (toExpand.size > 0) {
          setExpandedIds((prev) => {
            const next = new Set(prev);
            toExpand.forEach((id) => next.add(id));
            return next;
          });
          setLoadedParents((prev) => {
            const next = new Set(prev);
            toExpand.forEach((id) => next.add(id));
            return next;
          });
        }
      } catch {
        // Seeds were already merged; keep them visible even when ancestor fetch fails.
      }
    },
    [schemaId, applyMutation, fetchEntityById, fetchAncestorChain],
  );

  const applySearchClosure = useCallback((allNodes: any[], matches: any[]) => {
    const byId = new Map<string, any>();
    for (const row of allNodes) {
      const id = normalizeId(row?.id);
      if (id) byId.set(id, row);
    }
    setNodesById(byId);
    setMode('search');

    const itemsList = [...byId.values()];
    const { roots: searchRoots, nodeMap } = buildHierarchyTree(itemsList);
    const nextChildren = new Map<string, string[]>();
    nextChildren.set(
      ROOT_KEY,
      searchRoots.map((r) => r.id),
    );
    for (const node of nodeMap.values()) {
      if (node.children.length > 0) {
        nextChildren.set(
          node.id,
          node.children.map((c) => c.id),
        );
      }
    }
    setChildrenByParentId(nextChildren);
    childrenByParentIdRef.current = nextChildren;

    const nextHasChildren = new Map<string, boolean>();
    nodeMap.forEach((node, id) => {
      nextHasChildren.set(id, node.children.length > 0);
    });
    setHasChildrenById(nextHasChildren);

    const matchedIds = new Set(
      matches.map((m) => normalizeId(m?.id)).filter(Boolean),
    );
    const toExpand = new Set<string>();
    matchedIds.forEach((id) => {
      getAncestorIds(nodeMap, id).forEach((a) => toExpand.add(a));
      toExpand.add(id);
    });
    setExpandedIds(toExpand);
    setDeepExpandedIds(new Set());
  }, []);

  const loadSearchResults = useCallback(
    async (
      matches: any[],
      options?: { matchIds?: string[]; ancestorsIncluded?: boolean },
    ) => {
      if (!schemaId) return;
      setIsLoading(true);
      try {
        const filteredRows = (matches ?? []).filter((row) =>
          entityMatchesFlatFieldFilters(row as Record<string, unknown>, fieldFilters),
        );
        if (!filteredRows.length) {
          applySearchClosure([], []);
          return;
        }

        const byId = new Map<string, any>();
        for (const row of filteredRows) {
          const id = normalizeId(row?.id);
          if (!id) continue;
          byId.set(id, row);
        }

        const matchIdSet =
          options?.matchIds && options.matchIds.length > 0
            ? new Set(options.matchIds.map(normalizeId).filter(Boolean))
            : null;
        const highlightMatches = matchIdSet
          ? filteredRows.filter((row) => matchIdSet.has(normalizeId(row?.id)))
          : filteredRows;

        if (!options?.ancestorsIncluded) {
          const pendingParents = new Set<string>();
          for (const row of byId.values()) {
            const pid = getParentIdFromEntity(row);
            if (pid && !byId.has(normalizeId(pid))) {
              pendingParents.add(normalizeId(pid));
            }
          }
          if (pendingParents.size > 0) {
            const rows = await fetchEntitiesByIds([...pendingParents]);
            for (const row of rows) {
              const id = normalizeId(row?.id);
              if (id) byId.set(id, row);
            }
          }
        }

        if (!mountedRef.current) return;
        applySearchClosure(
          [...byId.values()],
          highlightMatches.length > 0 ? highlightMatches : filteredRows,
        );
      } finally {
        if (mountedRef.current) {
          setIsLoading(false);
        }
      }
    },
    [schemaId, fieldFilters, applySearchClosure, fetchEntitiesByIds],
  );

  const mergeSearchResults = useCallback(
    (matches: any[]) => {
      void loadSearchResults(matches);
    },
    [loadSearchResults],
  );

  const items = useMemo(() => [...nodesById.values()], [nodesById]);

  const { roots, nodeMap } = useMemo(() => {
    if (mode === 'lazy' && childrenByParentId.has(ROOT_KEY)) {
      const tree = buildHierarchyTree(items);
      const rootIds = childrenByParentId.get(ROOT_KEY) ?? [];
      // Lazy mode follows childrenByParentId load order (API insert order).
      // Always re-sort by code so CoA roots start at 11 and siblings stay numeric.
      const byCode = (a: HierarchyNode, b: HierarchyNode) =>
        compareEntitiesByCode(a.entity, b.entity);
      const lazyRoots = rootIds
        .map((id) => tree.nodeMap.get(id))
        .filter((n): n is HierarchyNode => Boolean(n))
        .sort(byCode);

      const attachLazyChildren = (node: HierarchyNode): HierarchyNode => {
        const childIds = childrenByParentId.get(node.id) ?? [];
        const loadedChildren = childIds
          .map((id) => tree.nodeMap.get(id))
          .filter((n): n is HierarchyNode => Boolean(n))
          .sort(byCode)
          .map(attachLazyChildren);
        return { ...node, children: loadedChildren };
      };

      if (lazyRoots.length > 0) {
        return {
          roots: lazyRoots.map(attachLazyChildren),
          nodeMap: tree.nodeMap,
        };
      }
    }
    return buildHierarchyTree(items);
  }, [items, mode, childrenByParentId]);

  const nodeHasChildren = useCallback(
    (nodeId: string, node?: HierarchyNode) => {
      const fromMap = hasChildrenById.get(nodeId);
      if (fromMap !== undefined) return fromMap;
      if (node) return node.children.length > 0;
      return false;
    },
    [hasChildrenById],
  );

  const isParentLoading = useCallback(
    (parentId: string) => loadingParents.has(normalizeId(parentId)),
    [loadingParents],
  );

  const isSubtreeLoading = useCallback(
    (nodeId: string) => loadingSubtrees.has(normalizeId(nodeId)),
    [loadingSubtrees],
  );

  const isParentLoaded = useCallback(
    (parentId: string) => loadedParents.has(normalizeId(parentId)),
    [loadedParents],
  );

  const isSubtreeDeepExpanded = useCallback(
    (nodeId: string) => {
      const nid = normalizeId(nodeId);
      if (!nid) return false;
      const expandableIds = collectExpandableIds(nid, childrenByParentId, hasChildrenById);
      if (expandableIds.length === 0) return false;
      return expandableIds.every((id) => expandedIds.has(id));
    },
    [childrenByParentId, hasChildrenById, expandedIds],
  );

  return useMemo(
    () => ({
      items,
      roots,
      nodeMap,
      isLoading,
      mode,
      loadedParents,
      loadingParents,
      loadingSubtrees,
      hasChildrenById,
      expandedIds,
      setExpandedIds,
      loadRoots,
      loadChildren,
      expandSubtree,
      loadForest,
      collapseSubtree,
      collapseAll,
      mergeSearchResults,
      loadSearchResults,
      loadSelectionContext,
      mergeExtraItems,
      applyMutation,
      reset,
      nodeHasChildren,
      isParentLoading,
      isSubtreeLoading,
      isParentLoaded,
      isSubtreeDeepExpanded,
    }),
    [
      items,
      roots,
      nodeMap,
      isLoading,
      mode,
      loadedParents,
      loadingParents,
      loadingSubtrees,
      hasChildrenById,
      expandedIds,
      setExpandedIds,
      loadRoots,
      loadChildren,
      expandSubtree,
      loadForest,
      collapseSubtree,
      collapseAll,
      mergeSearchResults,
      loadSearchResults,
      loadSelectionContext,
      mergeExtraItems,
      applyMutation,
      reset,
      nodeHasChildren,
      isParentLoading,
      isSubtreeLoading,
      isParentLoaded,
      isSubtreeDeepExpanded,
    ],
  );
}
