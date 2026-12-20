'use client';

import React, { useCallback } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TextInput } from '@/gradian-ui/form-builder/form-elements';
import { cn } from '@/lib/utils';
import { MODERN_TABLE_SHELL_CLASS } from './modern-table-styles';
import {
  createEmptyDataTableColumn,
  syncDataTableDataToColumns,
} from './normalize-model';
import type {
  DataTableColumn,
  DataTableDataRow,
  DataTableLocalizedLabel,
  DataTableModel,
} from './types';

export type DataTableColumnEditorProps = {
  columns: DataTableColumn[];
  data: DataTableDataRow[];
  onChange: (next: DataTableModel) => void;
  disabled?: boolean;
  className?: string;
  addLabel?: string;
  labelPlaceholder?: string;
};

function normalizeLocalized(value: unknown): DataTableLocalizedLabel {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return value.filter(
      (item): item is Record<string, string> =>
        Boolean(item) && typeof item === 'object' && !Array.isArray(item),
    );
  }
  if (value == null) return '';
  return String(value);
}

export function DataTableColumnEditor({
  columns,
  data,
  onChange,
  disabled = false,
  className,
  addLabel = 'Add column',
  labelPlaceholder = 'Column label',
}: DataTableColumnEditorProps) {
  const commit = useCallback(
    (nextColumns: DataTableColumn[]) => {
      const safe = nextColumns.length
        ? nextColumns
        : [createEmptyDataTableColumn('')];
      onChange({
        columns: safe,
        data: syncDataTableDataToColumns(safe, data),
      });
    },
    [data, onChange],
  );

  const updateColumn = (id: string, label: DataTableLocalizedLabel) => {
    commit(columns.map((col) => (col.id === id ? { ...col, label } : col)));
  };

  const moveColumn = (id: string, direction: -1 | 1) => {
    const index = columns.findIndex((col) => col.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= columns.length) return;
    const next = [...columns];
    [next[index], next[target]] = [next[target], next[index]];
    commit(next);
  };

  const removeColumn = (id: string) => {
    if (columns.length <= 1) {
      commit([createEmptyDataTableColumn('')]);
      return;
    }
    commit(columns.filter((col) => col.id !== id));
  };

  const addColumn = () => {
    commit([...columns, createEmptyDataTableColumn('')]);
  };

  return (
    <div className={cn('space-y-3', className)}>
      <div
        className={cn(
          MODERN_TABLE_SHELL_CLASS,
          'divide-y divide-slate-100 dark:divide-slate-800',
        )}
      >
        {columns.map((col, index) => (
          <div
            key={col.id}
            className="grid gap-2 p-3 sm:grid-cols-[minmax(0,1fr)_auto]"
          >
            <TextInput
              config={{
                name: `dt-col-${col.id}`,
                label: '',
                placeholder: labelPlaceholder,
              }}
              value={col.label as any}
              disabled={disabled}
              allowTranslation
              onChange={(next) => updateColumn(col.id, normalizeLocalized(next))}
            />
            <div className="flex items-start justify-end gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                disabled={disabled || index === 0}
                aria-label="Move up"
                onClick={() => moveColumn(col.id, -1)}
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                disabled={disabled || index >= columns.length - 1}
                aria-label="Move down"
                onClick={() => moveColumn(col.id, 1)}
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-rose-600 hover:text-rose-700"
                disabled={disabled}
                aria-label="Remove column"
                onClick={() => removeColumn(col.id)}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </div>
          </div>
        ))}
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-1.5"
        disabled={disabled}
        onClick={addColumn}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden />
        {addLabel}
      </Button>
    </div>
  );
}
