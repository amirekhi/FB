'use client';

import React, { useCallback, useMemo } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { MODERN_TABLE_SHELL_CLASS } from './modern-table-styles';
import {
  createEmptyDataTableRow,
  dataTableRowsToJson,
  normalizeDataTableRows,
} from './normalize-rows';
import type { DataTableKvRow } from './types';

export type DataTableEditorProps = {
  value?: DataTableKvRow[] | unknown;
  onChange?: (rows: DataTableKvRow[]) => void;
  disabled?: boolean;
  className?: string;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
  addLabel?: string;
};

export function DataTableEditor({
  value,
  onChange,
  disabled = false,
  className,
  keyPlaceholder = 'Key',
  valuePlaceholder = 'Value',
  addLabel = 'Add row',
}: DataTableEditorProps) {
  const rows = useMemo(() => {
    const normalized = normalizeDataTableRows(value);
    return normalized.length
      ? normalized
      : [{ id: '__empty_row__', key: '', value: '' }];
  }, [value]);

  const commit = useCallback(
    (next: DataTableKvRow[]) => {
      onChange?.(dataTableRowsToJson(next));
    },
    [onChange],
  );

  const updateRow = (id: string, patch: Partial<DataTableKvRow>) => {
    commit(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const moveRow = (id: string, direction: -1 | 1) => {
    const index = rows.findIndex((row) => row.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= rows.length) return;
    const next = [...rows];
    [next[index], next[target]] = [next[target], next[index]];
    commit(next);
  };

  const removeRow = (id: string) => {
    if (rows.length <= 1) {
      commit([createEmptyDataTableRow()]);
      return;
    }
    commit(rows.filter((row) => row.id !== id));
  };

  const addRow = () => {
    commit([...rows, createEmptyDataTableRow()]);
  };

  return (
    <div className={cn('space-y-3', className)}>
      <div className={cn(MODERN_TABLE_SHELL_CLASS, 'divide-y divide-slate-100 dark:divide-slate-800')}>
        {rows.map((row, index) => (
          <div
            key={row.id}
            className="grid gap-2 p-3 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.2fr)_auto]"
          >
            <Input
              disabled={disabled}
              value={row.key}
              placeholder={keyPlaceholder}
              onChange={(e) => updateRow(row.id, { key: e.target.value })}
              className="h-9 text-xs"
            />
            <Textarea
              disabled={disabled}
              value={row.value}
              placeholder={valuePlaceholder}
              rows={2}
              onChange={(e) => updateRow(row.id, { value: e.target.value })}
              className="min-h-9 resize-y text-xs"
            />
            <div className="flex items-start justify-end gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                disabled={disabled || index === 0}
                aria-label="Move up"
                onClick={() => moveRow(row.id, -1)}
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                disabled={disabled || index >= rows.length - 1}
                aria-label="Move down"
                onClick={() => moveRow(row.id, 1)}
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-rose-600 hover:text-rose-700"
                disabled={disabled}
                aria-label="Remove row"
                onClick={() => removeRow(row.id)}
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
        onClick={addRow}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden />
        {addLabel}
      </Button>
    </div>
  );
}
