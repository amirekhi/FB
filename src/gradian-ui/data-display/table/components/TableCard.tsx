import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { TableColumn } from '../types';
import { getCellValue } from '../utils';
import { cn } from '../../../shared/utils';
import { extractLabels } from '../../../form-builder/form-elements/utils/option-normalizer';
import { FieldContentPreviewDrawer } from '@/gradian-ui/data-display/table/components/FieldContentPreviewDrawer';
import {
  getRealtimeNewItemHighlightClass,
  getRealtimeNewItemBadgeClass,
} from '@/gradian-ui/data-display/utils/realtime-new-item-highlight.util';

export interface TableCardProps<T = any> {
  row: T;
  rowIndex: number;
  dataColumns: TableColumn<T>[];
  actionColumns: TableColumn<T>[];
  contentColumns?: 1 | 2 | 3;
  disableAnimation?: boolean;
  isNewlyAdded?: boolean;
}

const VISUAL_COLUMN_IDS = new Set([
  'force',
  'avatar',
  '__hierarchy_expand',
  'process-flow-steps',
]);

function getColumnLabel<T>(column: TableColumn<T>): string {
  return String(column.label ?? '').trim();
}

function isVisualColumn<T>(column: TableColumn<T>): boolean {
  const id = String(column.id ?? '');
  if (VISUAL_COLUMN_IDS.has(id)) return true;
  if (getColumnLabel(column)) return false;
  // Unlabeled narrow/center columns are chrome (icons, badges), not field slots.
  if (column.align === 'center') return true;
  const width = column.width ?? column.maxWidth ?? column.minWidth;
  return typeof width === 'number' && width <= 80;
}

function isBlankCardContent(content: React.ReactNode): boolean {
  if (content == null || content === false) return true;
  if (typeof content === 'string') {
    const trimmed = content.trim();
    return trimmed === '' || trimmed === '—' || trimmed === '-';
  }
  return false;
}

export function TableCard<T = any>({
  row,
  rowIndex,
  dataColumns,
  actionColumns,
  contentColumns = 2,
  disableAnimation = false,
  isNewlyAdded = false,
}: TableCardProps<T>) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogContent, setDialogContent] = useState<{
    fieldName: string;
    content: string;
    isJson?: boolean;
  } | null>(null);

  const resolvedColumns = contentColumns ?? 2;

  const truncateText = (text: string, maxChars: number = 200): string => {
    if (!text) return '';
    if (text.length <= maxChars) return text;
    return text.substring(0, maxChars) + '...';
  };

  const handleShowMore = (
    fieldName: string,
    content: string,
    e: React.MouseEvent,
    isJson: boolean = false,
  ) => {
    e.stopPropagation();
    setDialogContent({ fieldName, content, isJson });
    setDialogOpen(true);
  };

  const renderCellContent = (column: TableColumn<T>): React.ReactNode => {
    const value = getCellValue(row, column);
    if (column.render) {
      return column.render(value, row, rowIndex);
    }

    if (value === null || value === undefined) {
      return '—';
    }

    let isJson = false;
    let textValue: string;
    const isStructured = Array.isArray(value) || (typeof value === 'object' && value !== null);

    if (isStructured) {
      const labels = extractLabels(value);
      if (labels.length > 0) {
        textValue = labels.join(', ');
      } else if (Array.isArray(value)) {
        textValue = value
          .map((entry) => {
            if (entry && typeof entry === 'object') {
              return entry.label || entry.name || entry.id || JSON.stringify(entry);
            }
            return String(entry);
          })
          .join(', ');
      } else {
        textValue = JSON.stringify(value, null, 2);
        isJson = true;
      }
    } else {
      textValue = String(value);
    }

    const shouldTruncateJson = isJson && textValue.length > 200;
    if (shouldTruncateJson) {
      return (
        <div className="space-y-1">
          <div className="whitespace-pre-wrap wrap-break-word font-mono text-xs text-slate-900 dark:text-slate-100">
            {truncateText(textValue, 200)}
          </div>
          <button
            type="button"
            onClick={(e) => handleShowMore(column.label || 'Content', textValue, e, true)}
            className="text-xs font-medium text-violet-600 underline hover:text-violet-800 dark:text-violet-400 dark:hover:text-violet-300"
          >
            Show more
          </button>
        </div>
      );
    }

    return textValue;
  };

  const visualColumns: Array<{ column: TableColumn<T>; content: React.ReactNode }> = [];
  const fieldColumns: Array<{
    column: TableColumn<T>;
    content: React.ReactNode;
    label: string;
  }> = [];

  for (const column of dataColumns) {
    const content = renderCellContent(column);
    const label = getColumnLabel(column);

    if (isVisualColumn(column)) {
      if (!isBlankCardContent(content)) {
        visualColumns.push({ column, content });
      }
      continue;
    }

    // Unlabeled but non-visual fields: keep value-only (no ghost colon).
    if (!label) {
      if (!isBlankCardContent(content)) {
        fieldColumns.push({ column, content, label: '' });
      }
      continue;
    }

    fieldColumns.push({ column, content, label });
  }

  const gridClasses = cn(
    'grid gap-x-3 gap-y-3',
    resolvedColumns === 1 && 'grid-cols-1',
    resolvedColumns === 2 && 'grid-cols-1 sm:grid-cols-2',
    resolvedColumns === 3 && 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  );

  return (
    <motion.div
      initial={
        disableAnimation
          ? false
          : isNewlyAdded
            ? { opacity: 0, y: 12, scale: 0.98 }
            : { opacity: 0, y: 10 }
      }
      animate={disableAnimation ? false : { opacity: 1, y: 0, scale: 1 }}
      transition={
        disableAnimation
          ? {}
          : { duration: isNewlyAdded ? 0.35 : 0.2, delay: isNewlyAdded ? 0 : rowIndex * 0.05 }
      }
      className={cn(
        'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm',
        'dark:border-slate-700 dark:bg-slate-700',
        'transition-shadow hover:shadow-md',
        'print:rounded-xl print:p-2.5 print:shadow-none print:hover:shadow-none',
        getRealtimeNewItemHighlightClass(isNewlyAdded, 'overflow-hidden'),
      )}
    >
      {isNewlyAdded ? <span className={getRealtimeNewItemBadgeClass()}>New</span> : null}

      {visualColumns.length > 0 ? (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {visualColumns.map(({ column, content }) => (
            <div
              key={column.id}
              className="flex shrink-0 items-center justify-center"
              dir="auto"
            >
              {content}
            </div>
          ))}
        </div>
      ) : null}

      {fieldColumns.length > 0 ? (
        <div className={gridClasses}>
          {fieldColumns.map(({ column, content, label }) => {
            const hasLabel = label.length > 0;
            return (
              <div
                key={column.id}
                className={cn(
                  'min-w-0',
                  hasLabel ? 'flex flex-col gap-1' : 'flex items-start',
                  // Value-only cells can sit quietly without forcing a label row.
                  !hasLabel && resolvedColumns > 1 && 'sm:col-span-1',
                )}
                dir="auto"
              >
                {hasLabel ? (
                  <span
                    className="block w-full text-[11px] font-medium tracking-wide text-slate-400 dark:text-slate-400"
                    dir="auto"
                  >
                    {label}
                  </span>
                ) : null}
                <div
                  className={cn(
                    'min-w-0 wrap-break-word text-xs text-slate-900 dark:text-slate-100',
                    hasLabel && 'font-medium',
                  )}
                  dir="auto"
                >
                  {content}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {actionColumns.length > 0 && (
        <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-700">
          {actionColumns.map((column) => {
            const value = getCellValue(row, column);
            return (
              <div key={column.id}>
                {column.render ? column.render(value, row, rowIndex) : null}
              </div>
            );
          })}
        </div>
      )}

      <FieldContentPreviewDrawer
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={dialogContent?.fieldName || 'Content'}
        content={dialogContent?.content || ''}
        mode={dialogContent?.isJson ? 'json' : 'plain'}
      />
    </motion.div>
  );
}

TableCard.displayName = 'TableCard';
