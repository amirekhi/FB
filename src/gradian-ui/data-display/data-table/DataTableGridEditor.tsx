'use client';

import React, { useCallback } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  MODERN_TABLE_CLASS,
  MODERN_TABLE_ROW_ZEBRA_CLASS,
  MODERN_TABLE_SHELL_CLASS,
  MODERN_TABLE_TD_CLASS,
  MODERN_TABLE_TH_CLASS,
} from './modern-table-styles';
import { createEmptyDataTableDataRow } from './normalize-model';
import type { DataTableColumn, DataTableDataRow, DataTableModel } from './types';

export type DataTableGridEditorProps = {
  columns: DataTableColumn[];
  data: DataTableDataRow[];
  onChange: (next: DataTableModel) => void;
  disabled?: boolean;
  className?: string;
  resolveLabel?: (label: unknown) => string;
  addRowLabel?: string;
  emptyColumnsLabel?: string;
};

export function DataTableGridEditor({
  columns,
  data,
  onChange,
  disabled = false,
  className,
  resolveLabel = (label) => String(label ?? ''),
  addRowLabel = 'Add row',
  emptyColumnsLabel = 'Add columns first',
}: DataTableGridEditorProps) {
  const commitData = useCallback(
    (nextData: DataTableDataRow[]) => {
      onChange({ columns, data: nextData });
    },
    [columns, onChange],
  );

  const updateCell = (rowId: string, columnId: string, value: string) => {
    commitData(
      data.map((row) =>
        row.id === rowId
          ? { ...row, cells: { ...row.cells, [columnId]: value } }
          : row,
      ),
    );
  };

  const addRow = () => {
    commitData([...data, createEmptyDataTableDataRow(columns)]);
  };

  const removeRow = (rowId: string) => {
    if (data.length <= 1) {
      commitData([createEmptyDataTableDataRow(columns)]);
      return;
    }
    commitData(data.filter((row) => row.id !== rowId));
  };

  if (!columns.length) {
    return (
      <div
        className={cn(
          MODERN_TABLE_SHELL_CLASS,
          'px-4 py-8 text-center text-xs text-muted-foreground',
          className,
        )}
      >
        {emptyColumnsLabel}
      </div>
    );
  }

  const rows = data.length ? data : [createEmptyDataTableDataRow(columns)];

  return (
    <div className={cn('space-y-3', className)}>
      <div className={cn(MODERN_TABLE_SHELL_CLASS, 'overflow-x-auto')}>
        <table className={MODERN_TABLE_CLASS}>
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.id} className={MODERN_TABLE_TH_CLASS}>
                  <span dir="auto">{resolveLabel(col.label) || '—'}</span>
                </th>
              ))}
              <th className={cn(MODERN_TABLE_TH_CLASS, 'w-12 print:hidden')} />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr
                key={row.id}
                className={index % 2 === 1 ? MODERN_TABLE_ROW_ZEBRA_CLASS : undefined}
              >
                {columns.map((col) => (
                  <td key={col.id} className={cn(MODERN_TABLE_TD_CLASS, 'p-1.5')}>
                    <Input
                      disabled={disabled}
                      value={row.cells?.[col.id] ?? ''}
                      onChange={(e) => updateCell(row.id, col.id, e.target.value)}
                      className="h-9 border-transparent bg-transparent text-xs shadow-none focus-visible:border-slate-200 focus-visible:bg-white dark:focus-visible:bg-slate-950"
                    />
                  </td>
                ))}
                <td className={cn(MODERN_TABLE_TD_CLASS, 'p-1.5 print:hidden')}>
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
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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
        {addRowLabel}
      </Button>
    </div>
  );
}
