// Table Viewer Hook

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { TableConfig, TableState } from '../types';
import { processTableData } from '../utils';
import { DEFAULT_LIMIT } from '@/gradian-ui/shared/utils/pagination-utils';

export interface UseTableOptions<T = any> {
  config: TableConfig<T>;
  onStateChange?: (state: TableState) => void;
}

function rowEntityId<T>(row: T, index: number): string {
  const id = (row as { id?: unknown })?.id;
  if (id != null && String(id).trim() !== '') return String(id);
  return `idx:${index}`;
}

export function useTable<T = any>({ config, onStateChange }: UseTableOptions<T>) {
  const [state, setState] = useState<TableState>(() => {
    const initialState: TableState = {
      page: 1,
      pageSize: config.pagination?.pageSize || DEFAULT_LIMIT,
      sortBy: config.sorting?.defaultSort?.columnId || null,
      sortDirection: config.sorting?.defaultSort?.direction || 'asc',
      selectedRows: new Set(),
      globalFilter: '',
      columnFilters: {},
    };
    return initialState;
  });

  // Process data with current state
  const processedData = useMemo(() => {
    const result = processTableData(config.data, config, state);
    return result;
  }, [config.data, config, state]);

  const emitSelection = useCallback(
    (selectedIndexes: Set<number>, rows: T[]) => {
      const selectedRows = Array.from(selectedIndexes)
        .map((i) => rows[i])
        .filter(Boolean);
      const selectedIds = selectedRows.map((row, i) =>
        rowEntityId(row, Array.from(selectedIndexes)[i] ?? i),
      );
      config.selection?.onSelectionChange?.(selectedRows);
      config.selection?.onSelectedIdsChange?.(selectedIds, selectedRows);
    },
    [config.selection],
  );

  // Sync controlled selectedIds → index set for current page/view
  const controlledIdsKey = (config.selection?.selectedIds ?? []).join('|');
  const lastControlledKey = useRef<string | null>(null);
  useEffect(() => {
    if (!config.selection?.enabled || config.selection.selectedIds == null) return;
    if (lastControlledKey.current === controlledIdsKey) return;
    lastControlledKey.current = controlledIdsKey;
    const idSet = new Set(config.selection.selectedIds);
    const next = new Set<number>();
    processedData.processedData.forEach((row, index) => {
      if (idSet.has(rowEntityId(row, index))) next.add(index);
    });
    setState((prev) => ({ ...prev, selectedRows: next }));
  }, [controlledIdsKey, config.selection?.enabled, config.selection?.selectedIds, processedData.processedData]);

  // Update state helper
  const updateState = useCallback(
    (updates: Partial<TableState>) => {
      setState(prev => {
        const newState = { ...prev, ...updates };
        onStateChange?.(newState);
        return newState;
      });
    },
    [onStateChange]
  );

  // Sorting handlers
  const handleSort = useCallback(
    (columnId: string) => {
      setState(prev => {
        const newSortBy = prev.sortBy === columnId ? prev.sortBy : columnId;
        const newDirection: 'asc' | 'desc' =
          prev.sortBy === columnId && prev.sortDirection === 'asc' ? 'desc' : 'asc';
        const newState = {
          ...prev,
          sortBy: newSortBy,
          sortDirection: newDirection,
        };
        onStateChange?.(newState);
        return newState;
      });
    },
    [onStateChange]
  );

  // Pagination handlers
  const goToPage = useCallback(
    (page: number) => {
      updateState({ page });
    },
    [updateState]
  );

  const setPageSize = useCallback(
    (pageSize: number | 'all') => {
      updateState({ pageSize, page: 1 });
    },
    [updateState]
  );

  // Selection handlers
  const toggleRowSelection = useCallback(
    (index: number) => {
      setState(prev => {
        const newSelected = new Set(prev.selectedRows);
        if (newSelected.has(index)) {
          newSelected.delete(index);
        } else {
          if (config.selection?.multiple) {
            newSelected.add(index);
          } else {
            const single = new Set([index]);
            const newState = { ...prev, selectedRows: single };
            onStateChange?.(newState);
            emitSelection(single, processedData.processedData);
            return newState;
          }
        }
        const newState = { ...prev, selectedRows: newSelected };
        onStateChange?.(newState);
        emitSelection(newSelected, processedData.processedData);
        return newState;
      });
    },
    [config.selection?.multiple, emitSelection, onStateChange, processedData.processedData]
  );

  const selectAll = useCallback(() => {
    setState(prev => {
      const allSelected = new Set(processedData.processedData.map((_, idx) => idx));
      const newState = { ...prev, selectedRows: allSelected };
      onStateChange?.(newState);
      emitSelection(allSelected, processedData.processedData);
      return newState;
    });
  }, [emitSelection, processedData.processedData, onStateChange]);

  const clearSelection = useCallback(() => {
    updateState({ selectedRows: new Set() });
    emitSelection(new Set(), processedData.processedData);
  }, [emitSelection, processedData.processedData, updateState]);

  // Filter handlers
  const setGlobalFilter = useCallback(
    (filter: string) => {
      updateState({ globalFilter: filter, page: 1 });
    },
    [updateState]
  );

  const setColumnFilter = useCallback(
    (columnId: string, value: any) => {
      setState(prev => {
        const newFilters = { ...prev.columnFilters, [columnId]: value };
        const newState = { ...prev, columnFilters: newFilters, page: 1 };
        onStateChange?.(newState);
        return newState;
      });
    },
    [onStateChange]
  );

  const clearFilters = useCallback(() => {
    updateState({ globalFilter: '', columnFilters: {}, page: 1 });
  }, [updateState]);

  return {
    state,
    processedData: processedData.processedData,
    totalPages: processedData.totalPages,
    totalItems: processedData.totalItems,
    handleSort,
    goToPage,
    setPageSize,
    toggleRowSelection,
    selectAll,
    clearSelection,
    setGlobalFilter,
    setColumnFilter,
    clearFilters,
  };
}

