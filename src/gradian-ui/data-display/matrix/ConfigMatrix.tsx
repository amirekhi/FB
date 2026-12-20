'use client';

import React from 'react';
import { Badge } from '@/gradian-ui/form-builder/form-elements/components/Badge';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { useMediaQuery } from '@/gradian-ui/shared/hooks/use-media-query';
import { cn } from '@/gradian-ui/shared/utils';

export type ConfigMatrixRow = {
  id: string;
  label: string;
  /** Optional display metadata. When `color` and/or `icon` are set, the default row label renders as a badge. */
  meta?: {
    color?: string;
    icon?: string;
    /** Nesting depth for hierarchical row labels (0 = root). */
    depth?: number;
    [key: string]: unknown;
  };
};

export type ConfigMatrixColumn = {
  id: string;
  label: string;
  meta?: Record<string, unknown>;
};

export type ConfigMatrixCellContext<TValue = unknown> = {
  row: ConfigMatrixRow;
  column: ConfigMatrixColumn;
  value: TValue;
  disabled?: boolean;
  onChange: (next: TValue) => void;
};

export type ConfigMatrixProps<TValue = unknown> = {
  rows: ConfigMatrixRow[];
  columns: ConfigMatrixColumn[];
  getCellValue: (rowId: string, columnId: string) => TValue;
  onCellChange?: (rowId: string, columnId: string, value: TValue) => void;
  renderCell: (ctx: ConfigMatrixCellContext<TValue>) => React.ReactNode;
  /**
   * Optional custom row-label renderer.
   * Default: badge with icon/color when `row.meta.color` / `row.meta.icon` are set; otherwise plain text.
   */
  renderRowLabel?: (row: ConfigMatrixRow) => React.ReactNode;
  /** Sticky first-column header label. */
  rowHeaderLabel?: string;
  /** Optional class override for sticky first-column header + row label cells. */
  rowHeaderClassName?: string;
  disabled?: boolean;
  /** Per-cell disable (combined with global `disabled`). */
  isCellDisabled?: (row: ConfigMatrixRow, column: ConfigMatrixColumn) => boolean;
  className?: string;
  emptyMessage?: string;
  /** Optional row → extra class on the row label cell. */
  getRowClassName?: (row: ConfigMatrixRow) => string | undefined;
};

/**
 * General responsive config matrix: sticky row labels, scrollable columns,
 * injected cell renderers (selects, toggles, etc.).
 */
export function ConfigMatrix<TValue = unknown>({
  rows,
  columns,
  getCellValue,
  onCellChange,
  renderCell,
  renderRowLabel,
  rowHeaderLabel = '',
  rowHeaderClassName,
  disabled = false,
  isCellDisabled,
  className,
  emptyMessage = 'No rows to configure.',
  getRowClassName,
}: ConfigMatrixProps<TValue>) {
  // Only mount one layout — dual desktop+mobile trees double Select cost on large matrices.
  const isMdUp = useMediaQuery('(min-width: 768px)', true);

  const renderDefaultRowLabel = (row: ConfigMatrixRow) => {
    const color = typeof row.meta?.color === 'string' ? row.meta.color.trim() : '';
    const icon = typeof row.meta?.icon === 'string' ? row.meta.icon.trim() : '';
    const depthRaw = row.meta?.depth;
    const depth =
      typeof depthRaw === 'number' && Number.isFinite(depthRaw) && depthRaw > 0
        ? Math.min(Math.floor(depthRaw), 8)
        : 0;
    const nestedStyle = depth > 0 ? { paddingInlineStart: `${depth * 1.05}rem` } : undefined;

    if (color || icon) {
      return (
        <div className="flex min-w-0 items-center" style={nestedStyle}>
          <Badge
            color={color || undefined}
            size="sm"
            className="max-w-full gap-1.5 truncate"
          >
            {icon ? <IconRenderer iconName={icon} className="h-3 w-3 shrink-0" /> : null}
            <span className="truncate" dir="auto" title={row.label}>
              {row.label}
            </span>
          </Badge>
        </div>
      );
    }
    return (
      <span className="line-clamp-2 block" title={row.label} dir="auto" style={nestedStyle}>
        {row.label}
      </span>
    );
  };

  const renderLabel = (row: ConfigMatrixRow) =>
    renderRowLabel ? renderRowLabel(row) : renderDefaultRowLabel(row);

  if (rows.length === 0 || columns.length === 0) {
    return (
      <div
        className={cn(
          'rounded-[1.75rem] border border-dashed border-slate-200 bg-slate-50/80 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400',
          className,
        )}
      >
        {emptyMessage}
      </div>
    );
  }

  if (isMdUp) {
    return (
      <div className={cn('space-y-4', className)}>
        <div className="overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900/60">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 dark:border-slate-700 dark:bg-slate-800/70">
                  <th
                    scope="col"
                    className={cn(
                      'sticky start-0 z-20 min-w-[11rem] max-w-[18rem] bg-slate-50/95 px-3 py-2.5 text-start text-xs font-semibold uppercase tracking-wide text-slate-500 backdrop-blur dark:bg-slate-800/95 dark:text-slate-400',
                      rowHeaderClassName,
                    )}
                  >
                    {rowHeaderLabel}
                  </th>
                  {columns.map((column) => (
                    <th
                      key={column.id}
                      scope="col"
                      className="min-w-[8.5rem] px-2 py-2.5 text-start text-xs font-semibold text-slate-600 dark:text-slate-300"
                    >
                      <span className="line-clamp-2" title={column.label}>
                        {column.label}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, rowIndex) => (
                  <tr
                    key={row.id}
                    className={cn(
                      'border-b border-slate-100 last:border-b-0 dark:border-slate-800',
                      rowIndex % 2 === 1 && 'bg-slate-50/40 dark:bg-slate-800/25',
                    )}
                    style={{ contentVisibility: 'auto', containIntrinsicSize: '0 48px' }}
                  >
                    <th
                      scope="row"
                      className={cn(
                        'sticky start-0 z-10 max-w-[18rem] bg-white px-3 py-2 text-start text-sm font-medium text-slate-800 backdrop-blur dark:bg-slate-900/90 dark:text-slate-100',
                        rowIndex % 2 === 1 && 'bg-slate-50/95 dark:bg-slate-800/80',
                        rowHeaderClassName,
                        getRowClassName?.(row),
                      )}
                    >
                      {renderLabel(row)}
                    </th>
                    {columns.map((column) => {
                      const value = getCellValue(row.id, column.id);
                      const cellDisabled = disabled || Boolean(isCellDisabled?.(row, column));
                      return (
                        <td key={`${row.id}:${column.id}`} className="px-2 py-1.5 align-middle">
                          {renderCell({
                            row,
                            column,
                            value,
                            disabled: cellDisabled,
                            onChange: (next) => onCellChange?.(row.id, column.id, next),
                          })}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('space-y-3', className)}>
      {rows.map((row) => (
        <div
          key={row.id}
          className={cn(
            'rounded-[1.75rem] border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-900/60',
            getRowClassName?.(row),
          )}
        >
          <div className="mb-3 text-sm font-semibold text-slate-800 dark:text-slate-100">
            {renderLabel(row)}
          </div>
          <div className="space-y-2.5">
            {columns.map((column) => {
              const value = getCellValue(row.id, column.id);
              const cellDisabled = disabled || Boolean(isCellDisabled?.(row, column));
              return (
                <div key={`${row.id}:${column.id}`} className="space-y-1">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {column.label}
                  </p>
                  {renderCell({
                    row,
                    column,
                    value,
                    disabled: cellDisabled,
                    onChange: (next) => onCellChange?.(row.id, column.id, next),
                  })}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
