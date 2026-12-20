// Table Header Component

import React from 'react';
import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react';
import { TableColumn } from '../types'; 
import { cn } from '../../../shared/utils';

export interface TableHeaderProps<T = any> {
  columns: TableColumn<T>[];
  sortBy?: string | null;
  sortDirection?: 'asc' | 'desc';
  onSort?: (columnId: string) => void;
  stickyHeader?: boolean;
  selectionEnabled?: boolean;
  allSelected?: boolean;
  onSelectAll?: () => void;
  onClearSelection?: () => void;
  striped?: boolean;
  bordered?: boolean;
  /** Slightly tighter header padding for dense list pages. */
  compact?: boolean;
}

/**
 * Minimum `<th>` width so long uppercase labels (+ tracking-wider) usually fit in ~2 lines.
 * Intentionally ignores `column.maxWidth` — that cap is for body cells (e.g. narrow % values),
 * not for squeezing headers into 3–4 lines.
 */
function getHeaderThMinWidthPx(
  label: string,
  columnMinWidth?: number,
  columnWidth?: string | number,
  columnMaxWidth?: number,
): number {
  const text = (label || '').trim();
  const explicitWidth = typeof columnWidth === 'number' ? columnWidth : undefined;
  const explicitMax = typeof columnMaxWidth === 'number' ? columnMaxWidth : undefined;

  if (!text) {
    if (explicitWidth != null && explicitWidth <= 72) {
      return Math.max(columnMinWidth ?? 0, explicitWidth);
    }
    return columnMinWidth ?? 96;
  }

  const floor = columnMinWidth ?? 96;
  const len = text.length;
  const charsPerLine = Math.ceil(len / 2) + 4;
  const suggested = charsPerLine * 8 + 80;
  let result = Math.min(720, Math.max(floor, suggested));
  if (explicitMax != null) result = Math.min(result, explicitMax);
  if (explicitWidth != null) result = Math.min(result, explicitWidth);
  return result;
}

export function TableHeader<T = any>({
  columns,
  sortBy,
  sortDirection,
  onSort,
  stickyHeader,
  selectionEnabled,
  allSelected,
  onSelectAll,
  onClearSelection,
  bordered,
  compact = false,
}: TableHeaderProps<T>) {
  // Light: soft slate-50 so the header is quieter against white body rows.
  // `striped` is intentionally unused here — striping is for body rows only.
  const headerClasses = cn(
    'border-b border-slate-200/70 bg-slate-50/90 dark:border-white/[0.08] dark:bg-[#161618]',
    stickyHeader && 'sticky top-0 z-30',
    bordered && 'border-b border-slate-200/70 dark:border-white/[0.08]',
  );

  const thClasses = (column: TableColumn<T>, index: number, total: number) =>
    cn(
      'text-xs leading-relaxed font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider',
      column.align === 'center' && 'text-center',
      (column.align === 'left' || !column.align) && 'text-start',
      column.align === 'right' && 'text-end',
      column.sortable && onSort && 'cursor-pointer select-none hover:bg-slate-100/80 dark:hover:bg-white/[0.06]',
      column.sticky === 'left' && 'sticky left-0 z-10 bg-slate-50/95 rtl:left-auto rtl:right-0 dark:bg-[#161618]',
      column.sticky === 'right' && 'sticky right-0 z-10 bg-slate-50/95 rtl:right-auto rtl:left-0 dark:bg-[#161618]',
      stickyHeader && 'sticky top-0 z-20',
      bordered &&
        'border-b border-slate-200/70 dark:border-white/[0.08] [&:not(:first-child)]:border-s [&:not(:first-child)]:border-slate-200/60 dark:[&:not(:first-child)]:border-white/[0.06]',
      // Match bordered shell radius (`rounded-xl`) on logical corners.
      bordered && !selectionEnabled && index === 0 && 'rounded-ss-xl',
      bordered && !selectionEnabled && index === total - 1 && 'rounded-se-xl',
      bordered && selectionEnabled && index === total - 1 && 'rounded-se-xl',
      // Keep enough vertical room for Estedad descenders (leading-relaxed).
      compact ? 'px-3 py-2' : 'px-4 py-2.5'
    );

  const handleHeaderClick = (column: TableColumn<T>) => {
    if (column.sortable && onSort) {
      onSort(column.id);
    }
  };

  const handleSelectAllClick = () => {
    if (allSelected) {
      onClearSelection?.();
    } else {
      onSelectAll?.();
    }
  };

  return (
    <thead className={headerClasses}>
      <tr>
        {selectionEnabled && (
          <th
            className={cn(
              'w-12 px-2 bg-slate-50 dark:bg-slate-800/80',
              stickyHeader && 'sticky top-0 z-20',
              bordered && 'rounded-ss-xl',
            )}
          >
            <input
              type="checkbox"
              checked={allSelected}
              onChange={handleSelectAllClick}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
          </th>
        )}
        {columns.map((column, index) => {
          const headerMinPx = getHeaderThMinWidthPx(
            typeof column.label === 'string' ? column.label : String(column.label ?? ''),
            column.minWidth,
            column.width,
            column.maxWidth,
          );
          const compactColumn =
            typeof column.width === 'number' && column.width <= 72 && !(column.label || '').trim();
          const sortIcon =
            column.sortable && onSort ? (
              <span className="mt-0.5 shrink-0">
                {sortBy === column.id ? (
                  sortDirection === 'asc' ? (
                    <ChevronUp className="h-4 w-4 text-slate-600 dark:text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-600 dark:text-slate-400" />
                  )
                ) : (
                  <ChevronsUpDown className="h-4 w-4 text-slate-400 dark:text-slate-400" />
                )}
              </span>
            ) : null;

          const labelNode = column.headerRender ? (
            column.headerRender()
          ) : (
            <span
              className={cn(
                'min-w-0 flex-1 wrap-break-word hyphens-auto leading-relaxed',
                column.align === 'right' ? 'text-end' : 'text-start',
              )}
              dir="auto"
            >
              {column.label}
            </span>
          );

          const isRight = column.align === 'right';

          return (
          <th
            key={column.id}
            className={thClasses(column, index, columns.length)}
            style={{
              minWidth: `${Math.max(column.minWidth ?? 0, headerMinPx)}px`,
              // Only set width if explicitly provided, otherwise let content determine width
              width: column.width ? (typeof column.width === 'number' ? `${column.width}px` : column.width) : undefined,
              maxWidth:
                typeof column.maxWidth === 'number'
                  ? `${column.maxWidth}px`
                  : compactColumn && typeof column.width === 'number'
                    ? `${column.width}px`
                    : undefined,
              boxSizing: 'border-box',
              whiteSpace: 'normal',
            }}
            onClick={() => handleHeaderClick(column)}
          >
            <div
              className={cn(
                'flex items-start gap-2',
                column.align === 'center' && 'justify-center',
                isRight && 'justify-end',
                (column.align === 'left' || !column.align) && 'justify-between',
              )}
            >
              {isRight ? (
                <>
                  {sortIcon}
                  <div className="flex min-w-0 flex-1 justify-end">{labelNode}</div>
                </>
              ) : (
                <>
                  {labelNode}
                  {sortIcon}
                </>
              )}
            </div>
          </th>
          );
        })}
      </tr>
    </thead>
  );
}

TableHeader.displayName = 'TableHeader';

