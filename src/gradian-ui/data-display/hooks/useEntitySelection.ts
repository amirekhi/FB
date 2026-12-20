'use client';

import { useCallback, useMemo, useState } from 'react';

export type EntityWithId = { id?: string | number | null };

function resolveEntityId(entity: EntityWithId, fallbackIndex?: number): string {
  if (entity?.id != null && String(entity.id).trim() !== '') {
    return String(entity.id);
  }
  return fallbackIndex != null ? `idx:${fallbackIndex}` : '';
}

export type UseEntitySelectionOptions<T extends EntityWithId = EntityWithId> = {
  multiple?: boolean;
  initialSelectedIds?: string[];
  onChange?: (selectedIds: string[], selectedRows: T[]) => void;
};

export type UseEntitySelectionResult<T extends EntityWithId = EntityWithId> = {
  selectedIds: Set<string>;
  selectedIdList: string[];
  selectedCount: number;
  isSelected: (entity: T, index?: number) => boolean;
  toggle: (entity: T, index?: number) => void;
  selectMany: (entities: T[]) => void;
  clear: () => void;
  setSelectedIds: (ids: Iterable<string>, rows?: T[]) => void;
  getSelectedRows: (allRows: T[]) => T[];
};

/**
 * ID-based multiselect for table/card/list views. Survives sort/filter/view switches.
 */
export function useEntitySelection<T extends EntityWithId = EntityWithId>(
  options: UseEntitySelectionOptions<T> = {},
): UseEntitySelectionResult<T> {
  const multiple = options.multiple !== false;
  const [selectedIds, setSelectedIdsState] = useState<Set<string>>(
    () => new Set(options.initialSelectedIds ?? []),
  );
  const [rowCache, setRowCache] = useState<Map<string, T>>(() => new Map());

  const emit = useCallback(
    (next: Set<string>, cache: Map<string, T>) => {
      const ids = Array.from(next);
      const rows = ids.map((id) => cache.get(id)).filter(Boolean) as T[];
      options.onChange?.(ids, rows);
    },
    [options],
  );

  const setSelectedIds = useCallback(
    (ids: Iterable<string>, rows?: T[]) => {
      const next = new Set(Array.from(ids).filter(Boolean));
      setSelectedIdsState(next);
      setRowCache((prev) => {
        const cache = new Map(prev);
        if (rows) {
          for (const row of rows) {
            const id = resolveEntityId(row);
            if (id) cache.set(id, row);
          }
        }
        for (const id of Array.from(cache.keys())) {
          if (!next.has(id)) cache.delete(id);
        }
        emit(next, cache);
        return cache;
      });
    },
    [emit],
  );

  const isSelected = useCallback(
    (entity: T, index?: number) => {
      const id = resolveEntityId(entity, index);
      return id ? selectedIds.has(id) : false;
    },
    [selectedIds],
  );

  const toggle = useCallback(
    (entity: T, index?: number) => {
      const id = resolveEntityId(entity, index);
      if (!id) return;
      setSelectedIdsState((prev) => {
        const next = new Set(multiple ? prev : []);
        if (prev.has(id) && multiple) {
          next.delete(id);
        } else if (prev.has(id) && !multiple) {
          next.clear();
        } else {
          next.add(id);
        }
        setRowCache((cachePrev) => {
          const cache = new Map(cachePrev);
          if (next.has(id)) cache.set(id, entity);
          else cache.delete(id);
          if (!multiple) {
            for (const key of Array.from(cache.keys())) {
              if (key !== id) cache.delete(key);
            }
          }
          emit(next, cache);
          return cache;
        });
        return next;
      });
    },
    [emit, multiple],
  );

  const selectMany = useCallback(
    (entities: T[]) => {
      const next = new Set<string>();
      const cache = new Map<string, T>();
      for (const entity of entities) {
        const id = resolveEntityId(entity);
        if (!id) continue;
        next.add(id);
        cache.set(id, entity);
      }
      if (!multiple && next.size > 1) {
        const first = next.values().next().value as string;
        setSelectedIds([first], [cache.get(first)!].filter(Boolean));
        return;
      }
      setSelectedIdsState(next);
      setRowCache(cache);
      emit(next, cache);
    },
    [emit, multiple, setSelectedIds],
  );

  const clear = useCallback(() => {
    setSelectedIdsState(new Set());
    setRowCache(new Map());
    options.onChange?.([], []);
  }, [options]);

  const getSelectedRows = useCallback(
    (allRows: T[]) => {
      const byId = new Map(
        allRows
          .map((row) => [resolveEntityId(row), row] as const)
          .filter(([id]) => Boolean(id)),
      );
      return Array.from(selectedIds)
        .map((id) => byId.get(id) ?? rowCache.get(id))
        .filter(Boolean) as T[];
    },
    [rowCache, selectedIds],
  );

  const selectedIdList = useMemo(() => Array.from(selectedIds), [selectedIds]);

  return {
    selectedIds,
    selectedIdList,
    selectedCount: selectedIds.size,
    isSelected,
    toggle,
    selectMany,
    clear,
    setSelectedIds,
    getSelectedRows,
  };
}

export { resolveEntityId };
