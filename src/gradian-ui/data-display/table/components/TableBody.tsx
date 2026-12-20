// Table Body Component

import React, { useEffect, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { TableColumn, TableInlineEditorConfig } from '../types';
import { getCellValue } from '../utils';
import { cn } from '../../../shared/utils';
import { hasMeaningfulTextSelection } from '@/gradian-ui/shared/utils/dom-utils';
import { extractLabels } from '../../../form-builder/form-elements/utils/option-normalizer';
import { renderHighlightedText } from '@/gradian-ui/shared/utils/highlighter';
import { FieldContentPreviewDrawer } from '@/gradian-ui/data-display/table/components/FieldContentPreviewDrawer';
import { INHIBIT_DYNAMIC_CARD_VIEW_SELECTOR } from '@/gradian-ui/form-builder/form-elements/components/ImageViewerDialog';
import { TABLE_CELL_FONT_SIZE, TABLE_CELL_VALUE_INLINE_CLASSES, TABLE_CELL_LINK_CLASSES } from '@/gradian-ui/shared/configs/ui-config';
import { getRealtimeNewItemHighlightClass } from '@/gradian-ui/data-display/utils/realtime-new-item-highlight.util';
import {
  resolveIsNewlyAdded,
  useNewItemHighlightContext,
} from '@/gradian-ui/data-display/context/new-item-highlight-context';
import { isBadgeLikeTableField } from '@/gradian-ui/data-display/table/utils/column-config';

/** Comfortable editing width when a cell is in inline edit mode (td + inner wrapper). */
const INLINE_EDIT_CELL_MIN_PX = 520;
const INLINE_EDIT_CELL_MAX_CSS = 'min(92vw, 52rem)';
/** Virtualize body rows when above this count (DOM/CPU). */
const TABLE_BODY_VIRTUALIZE_THRESHOLD = 40;
const TABLE_BODY_ESTIMATED_ROW_PX = 48;

/** Stable key for "one active inline editor cell" — avoids mounting FormElementFactory per cell. */
function makeInlineCellFocusKey<T>(row: T, column: TableColumn<T>): string | null {
  const id = (row as any)?.id;
  const fieldName = column.field?.name;
  if (id == null || id === '' || !fieldName) return null;
  return `${String(id)}::${String(fieldName)}`;
}

export interface TableBodyProps<T = any> {
  data: T[];
  columns: TableColumn<T>[];
  selectedRows: Set<number>;
  onRowClick?: (row: T, index: number) => void;
  onCellClick?: (value: any, row: T, column: TableColumn<T>, index: number) => void;
  onRowSelect?: (index: number) => void;
  striped?: boolean;
  hoverable?: boolean;
  bordered?: boolean;
  /** Tighter cell padding for dense list pages (task-inbox / schema tables). */
  compact?: boolean;
  selectionEnabled?: boolean;
  highlightQuery?: string;
  inlineEditor?: TableInlineEditorConfig<T>;
  getRowId?: (row: T, index: number) => string;
  isRowNewlyAdded?: (row: T, index: number) => boolean;
  activeRowIndex?: number | null;
}

export function TableBody<T = any>({
  data,
  columns,
  selectedRows,
  onRowClick,
  onCellClick,
  onRowSelect,
  striped,
  hoverable,
  bordered,
  compact = false,
  selectionEnabled,
  highlightQuery,
  inlineEditor,
  getRowId,
  isRowNewlyAdded,
  activeRowIndex = null,
}: TableBodyProps<T>) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const highlightCtx = useNewItemHighlightContext();
  const [dialogContent, setDialogContent] = useState<{ fieldName: string; content: string; isJson?: boolean } | null>(null);
  const [inlineFocusKey, setInlineFocusKey] = useState<string | null>(null);
  const tbodyRef = useRef<HTMLTableSectionElement | null>(null);
  const [scrollElement, setScrollElement] = useState<HTMLElement | null>(null);
  const shouldVirtualize = data.length > TABLE_BODY_VIRTUALIZE_THRESHOLD;
  const colSpan = columns.length + (selectionEnabled ? 1 : 0);

  useEffect(() => {
    if (!inlineEditor?.isEditMode) {
      setInlineFocusKey(null);
    }
  }, [inlineEditor?.isEditMode]);

  useEffect(() => {
    const tbody = tbodyRef.current;
    if (!tbody) return;
    const scroller = tbody.closest(
      '.overflow-auto, .overflow-y-auto, .overflow-x-auto, [data-table-scroll]',
    ) as HTMLElement | null;
    setScrollElement(scroller);
  }, [data.length, shouldVirtualize]);

  const rowVirtualizer = useVirtualizer({
    count: shouldVirtualize ? data.length : 0,
    getScrollElement: () => scrollElement,
    estimateSize: () => TABLE_BODY_ESTIMATED_ROW_PX,
    overscan: 8,
    enabled: shouldVirtualize && Boolean(scrollElement),
  });

  const virtualRows = shouldVirtualize ? rowVirtualizer.getVirtualItems() : null;
  const rowIndexes =
    virtualRows && virtualRows.length > 0
      ? virtualRows.map((v) => v.index)
      : data.map((_, index) => index);
  const paddingTop = virtualRows && virtualRows.length > 0 ? virtualRows[0]!.start : 0;
  const paddingBottom =
    virtualRows && virtualRows.length > 0
      ? Math.max(0, rowVirtualizer.getTotalSize() - virtualRows[virtualRows.length - 1]!.end)
      : 0;

  // Helper function to truncate text to 200 characters
  const truncateText = (text: string, maxChars: number = 200): string => {
    if (!text) return '';
    if (text.length <= maxChars) return text;
    return text.substring(0, maxChars) + '...';
  };

  const handleShowMore = (fieldName: string, content: string, e: React.MouseEvent, isJson: boolean = false) => {
    e.stopPropagation();
    setDialogContent({ fieldName, content, isJson });
    setDialogOpen(true);
  };

  /** Max list/checklist items shown in cell before "Show more". */
  const MAX_LIST_PREVIEW_ITEMS = 5;

  const formatListForDialog = (items: any[]): string => {
    return items
      .map((item: any) => {
        if (item == null) return '';
        if (typeof item === 'string') return item;
        if (typeof item === 'object' && item !== null) {
          const label =
            item.content ?? item.text ?? item.label ?? item.name ?? item.title ?? item.value ?? (item.id != null ? String(item.id) : '');
          const isDone = item.isCompleted === true || item.completed === true;
          return isDone ? `☑ ${label}` : `☐ ${label}`;
        }
        return String(item);
      })
      .filter(Boolean)
      .map((line) => `• ${line}`)
      .join('\n');
  };

  const applyHighlight = (node: React.ReactNode): React.ReactNode => {
    if (!highlightQuery || node === null || node === undefined || typeof node === 'boolean') {
      return node;
    }

    if (typeof node === 'string' || typeof node === 'number') {
      return renderHighlightedText(String(node), highlightQuery);
    }

    if (Array.isArray(node)) {
      return node.map((child) => applyHighlight(child));
    }

    if (React.isValidElement(node)) {
      // Avoid double-highlighting content that already handles its own highlighting
      const elementType: any = node.type;
      if (
        elementType &&
        (elementType.displayName === 'CodeBadge' ||
          elementType.name === 'CodeBadge' ||
          elementType.displayName === 'EntityRecordCodeLink' ||
          elementType.name === 'EntityRecordCodeLink')
      ) {
        return node;
      }
      const props = node.props as { children?: React.ReactNode };
      const highlightedChildren = React.Children.map(
        props.children,
        (child) => applyHighlight(child)
      );

      if (highlightedChildren === props.children) {
        return node;
      }

      return React.cloneElement(node, props, highlightedChildren);
    }

    return node;
  };
  const trClasses = (index: number, isSelected: boolean, row: T, isNewRow: boolean) => {
    const isIncomplete = (row as any)?.incomplete === true;
    return cn(
      'transition-colors',
      getRealtimeNewItemHighlightClass(isNewRow),
      // Amber background for incomplete rows (takes priority over striped)
      isIncomplete && 'bg-amber-50/50 dark:bg-amber-950/20 border-l-4 border-l-amber-400 dark:border-l-amber-500',
      // Striped rows (only if not incomplete)
      !isIncomplete && striped && index % 2 === 1 && 'bg-slate-50/70 dark:bg-white/[0.03]',
      !isIncomplete && striped && index % 2 === 0 && 'bg-white dark:bg-[#1a1a1d]',
      hoverable && 'hover:bg-slate-50/90 dark:hover:bg-white/[0.05]',
      isIncomplete && hoverable && 'hover:bg-amber-100/60 dark:hover:bg-amber-950/30',
      hoverable && onRowClick && 'cursor-pointer',
      isSelected && 'bg-blue-50 dark:bg-blue-950/40'
      // Row borders belong on td/th — border-b on motion.tr is unreliable with
      // border-collapse and often fails to paint across the last column.
    );
  };

  const tdClasses = (
    column: TableColumn<T>,
    rowIndex: number,
    isSelected: boolean,
    row: T,
    columnIndex: number,
    isLastRow: boolean,
  ) => {
    const isIncomplete = (row as any)?.incomplete === true;
    const isFirstDataCol = !selectionEnabled && columnIndex === 0;
    const isLastDataCol = columnIndex === columns.length - 1;
    return cn(
      compact ? 'px-3 py-1.5' : 'p-3',
      'align-top text-slate-900 dark:text-slate-200',
      TABLE_CELL_FONT_SIZE,
      // Use better word breaking for wrap-enabled columns with maxWidth
      column.maxWidth &&
        (column.allowWrap ?? true) &&
        'wrap-break-word',
      column.align === 'center' && 'text-center',
      (column.align === 'left' || !column.align) && 'text-start',
      column.align === 'right' && 'text-end',
      // For sticky columns, match the row background for zebra striping, selection, and incomplete
      column.sticky === 'left' && 'sticky left-0 rtl:left-auto rtl:right-0 z-10',
      column.sticky === 'right' && 'sticky right-0 rtl:right-auto rtl:left-0 z-10',
      // Set background for sticky columns based on row state (selected > incomplete > striped > default)
      column.sticky === 'left' && (isSelected ? 'bg-blue-50 dark:bg-blue-950/40' : (isIncomplete ? 'bg-amber-50/50 dark:bg-amber-950/20' : (striped && rowIndex % 2 === 1 ? 'bg-slate-100 dark:bg-slate-700' : 'bg-white dark:bg-slate-800'))),
      column.sticky === 'right' && (isSelected ? 'bg-blue-50 dark:bg-blue-950/40' : (isIncomplete ? 'bg-amber-50/50 dark:bg-amber-950/20' : (striped && rowIndex % 2 === 1 ? 'bg-slate-100 dark:bg-slate-700' : 'bg-white dark:bg-slate-800'))),
      // For non-sticky columns, use transparent to show row background
      !column.sticky && striped && 'bg-transparent',
      bordered &&
        'border-b border-slate-200 dark:border-slate-700 [&:not(:first-child)]:border-s [&:not(:first-child)]:border-slate-200 dark:[&:not(:first-child)]:border-slate-700',
      // Match bordered shell radius (`rounded-xl`) on logical corners.
      bordered && isLastRow && isFirstDataCol && 'rounded-es-xl',
      bordered && isLastRow && isLastDataCol && 'rounded-ee-xl',
    );
  };

  const handleRowClick = (row: T, index: number, e?: React.MouseEvent) => {
    const target = e?.target as HTMLElement | undefined;
    if (target?.closest(INHIBIT_DYNAMIC_CARD_VIEW_SELECTOR)) {
      return;
    }
    // Drag-selecting cell text fires click on mouseup — don't open the row dialog.
    if (hasMeaningfulTextSelection()) {
      return;
    }
    if (onRowClick) {
      onRowClick(row, index);
    }
  };

  const handleCellClick = (
    value: any,
    row: T,
    column: TableColumn<T>,
    index: number
  ) => {
    if (onCellClick) {
      onCellClick(value, row, column, index);
    }
  };

  const handleRowSelect = (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (onRowSelect) {
      onRowSelect(index);
    }
  };

  const isUrlValue = (v: unknown): boolean =>
    typeof v === 'string' && /^https?:\/\//i.test((v as string).trim());

  return (
    <tbody ref={tbodyRef}>
      {paddingTop > 0 ? (
        <tr aria-hidden="true">
          <td colSpan={colSpan} style={{ height: paddingTop, padding: 0, border: 0 }} />
        </tr>
      ) : null}
      {rowIndexes.map((rowIndex) => {
        const row = data[rowIndex];
        if (row === undefined) return null;
        const isSelected = selectedRows.has(rowIndex) || activeRowIndex === rowIndex;
        const rowId = getRowId?.(row, rowIndex) ?? String((row as { id?: unknown })?.id ?? rowIndex);
        const isNewRow = resolveIsNewlyAdded(
          rowId,
          isRowNewlyAdded?.(row, rowIndex),
          highlightCtx,
        );
        const isLastRow = rowIndex === data.length - 1;
        return (
          <tr
            key={rowId}
            data-index={rowIndex}
            ref={shouldVirtualize ? rowVirtualizer.measureElement : undefined}
            className={cn(
              trClasses(rowIndex, isSelected, row, isNewRow),
              isNewRow && 'animate-in fade-in slide-in-from-bottom-1 duration-300',
            )}
            onClick={(e) => handleRowClick(row, rowIndex, e)}
          >
            {selectionEnabled && (
              <td
                className={cn(
                  'w-12 px-2',
                  bordered && 'border-b border-slate-200 dark:border-slate-700',
                  bordered && isLastRow && 'rounded-es-xl',
                )}
              >
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => {}}
                  onClick={(e) => handleRowSelect(rowIndex, e)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
              </td>
            )}
            {columns.map((column, columnIndex) => {
              const value = getCellValue(row, column);
              const inlineValue =
                inlineEditor?.getCellValue?.(row, column, value) ?? value;
              const isInlineEditable =
                Boolean(inlineEditor?.isEditMode) &&
                Boolean(inlineEditor?.renderCellEditor) &&
                (inlineEditor?.isCellEditable?.(row, column) ?? true);
              const inlineError = inlineEditor?.getCellError?.(row, column);
              const cellClassName =
                typeof column.cellClassName === 'function'
                  ? column.cellClassName(row, rowIndex)
                  : column.cellClassName;

              // Allow wrapping when explicitly enabled, maxWidth is set, or the cell is badge/picker
              // (long labels must wrap — RTL nowrap + overflow clips the start of the badge).
              const shouldAllowWrapping =
                (column.allowWrap ?? !!column.maxWidth) ||
                column.field?.role === 'title' ||
                column.field?.role === 'code' ||
                isBadgeLikeTableField(column.field);
              // Row action menus render an absolute discussion badge that overhangs the
              // trigger; clipping it with overflow:hidden truncates the badge.
              // Avatar/icon circles must not be clipped by the cell overflow wrapper.
              // Square/squircle repeating-section launchers paint outside the box and
              // get their bottom edge clipped under overflow-y:hidden.
              // Title cells must clip horizontally — overflow:visible lets long titles
              // paint over adjacent badge columns. Copy/translation circles get padding
              // instead (see title cell wrapper below).
              // Key-value / checklist dialog triggers (ClipboardList circle + shadow)
              // clip the same way in Lookup Parameters / Column Mapping columns.
              const isActionsColumn =
                column.id === 'actions' || column.id === 'row-quick-actions';
              const isAvatarColumn = column.id === 'avatar';
              const isRepeatingSectionColumn = String(column.id ?? '').startsWith(
                'repeating-section-',
              );
              const isTitleFieldColumn = column.field?.role === 'title';
              const fieldComponentKey = String(column.field?.component ?? '')
                .trim()
                .toLowerCase();
              const isKeyValueColumn =
                fieldComponentKey === 'key-value' ||
                fieldComponentKey === 'key-value-input' ||
                fieldComponentKey === 'keyvalueinput';
              const fillCellHeight = column.fillCellHeight === true;
              const allowOverflowVisible =
                isActionsColumn ||
                isAvatarColumn ||
                isRepeatingSectionColumn ||
                isKeyValueColumn ||
                fillCellHeight;

              // Check if this is a textarea field with long content (more than 200 characters)
              const isTextarea = column.field?.component === 'textarea';
              const textValueForTrunc = isTextarea && inlineValue != null ? String(inlineValue) : null;
              // In inline edit mode, editable textarea cells render the full editor/preview — no read-only truncation.
              const shouldTruncate =
                isTextarea &&
                textValueForTrunc &&
                textValueForTrunc.length > 200 &&
                !isInlineEditable;
              const truncatedText = shouldTruncate ? truncateText(textValueForTrunc!, 200) : null;

              // Check if this is a list/list-input/checklist with many items -> show preview + "Show more"
              const isListField =
                column.field?.component === 'list-input' ||
                column.field?.component === 'listinput' ||
                column.field?.component === 'checklist';
              const listItems =
                Array.isArray(inlineValue) ? inlineValue : inlineValue != null ? [inlineValue] : [];
              const shouldTruncateList = isListField && listItems.length > MAX_LIST_PREVIEW_ITEMS;
              const listPreviewValue = shouldTruncateList ? listItems.slice(0, MAX_LIST_PREVIEW_ITEMS) : null;
              const listFullContent = shouldTruncateList ? formatListForDialog(listItems) : null;

              const cellIsUrl = isUrlValue(inlineValue);
              const cellFocusKey = makeInlineCellFocusKey(row, column);
              const isInlineEditFocused =
                Boolean(inlineEditor?.renderCellEditor) &&
                isInlineEditable &&
                cellFocusKey !== null &&
                inlineFocusKey === cellFocusKey;

              const readOnlyContent = column.render ? (
                shouldTruncate ? (
                  <div className="space-y-1" dir="auto">
                    <div
                      className={cn(
                        TABLE_CELL_VALUE_INLINE_CLASSES,
                        'whitespace-pre-wrap',
                      )}
                      dir="auto"
                    >
                      {truncatedText}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleShowMore(column.label, textValueForTrunc!, e)}
                      className={cn(TABLE_CELL_LINK_CLASSES, 'font-medium')}
                    >
                      Show more
                    </button>
                  </div>
                ) : shouldTruncateList && listPreviewValue !== null && listFullContent !== null ? (
                  <div className="space-y-1" dir="auto">
                    {applyHighlight(column.render(listPreviewValue, row, rowIndex))}
                    <button
                      type="button"
                      onClick={(e) => handleShowMore(column.label, listFullContent, e)}
                      className={cn(TABLE_CELL_LINK_CLASSES, 'font-medium')}
                    >
                      Show more
                    </button>
                  </div>
                ) : (
                  applyHighlight(column.render(inlineValue, row, rowIndex))
                )
              ) : (
                <span className="block" dir="auto">
                  {(() => {
                    let fallbackText: string;
                    let isStructured = false;
                    let isJson = false;

                    if (inlineValue === null || inlineValue === undefined) {
                      fallbackText = '—';
                    } else {
                      isStructured = Array.isArray(inlineValue) || (typeof inlineValue === 'object' && inlineValue !== null);
                      if (isStructured) {
                        const labels = extractLabels(inlineValue);
                        if (labels.length > 0) {
                          fallbackText = labels.join(', ');
                        } else if (Array.isArray(inlineValue)) {
                          fallbackText = inlineValue
                            .map((entry) => {
                              if (entry && typeof entry === 'object') {
                                return entry.label || entry.name || entry.id || JSON.stringify(entry);
                              }
                              return String(entry);
                            })
                            .join(', ');
                        } else {
                          fallbackText = JSON.stringify(inlineValue, null, 2);
                          isJson = true;
                        }
                      } else {
                        fallbackText = String(inlineValue);
                      }
                    }

                    const shouldTruncateJson = isJson && fallbackText.length > 200;
                    const truncatedJson = shouldTruncateJson ? truncateText(fallbackText, 200) : null;

                    if (shouldTruncateJson) {
                      return (
                        <div className="space-y-1" dir="auto">
                          <div
                            className={cn(
                              TABLE_CELL_VALUE_INLINE_CLASSES,
                              'font-mono whitespace-pre-wrap wrap-break-word',
                            )}
                            dir="auto"
                          >
                            {applyHighlight(truncatedJson!)}
                          </div>
                          <button
                            type="button"
                            onClick={(e) => handleShowMore(column.label, fallbackText, e, true)}
                            className={cn(TABLE_CELL_LINK_CLASSES, 'font-medium')}
                          >
                            Show more
                          </button>
                        </div>
                      );
                    }

                    return applyHighlight(fallbackText);
                  })()}
                </span>
              );

              const columnMinPx = typeof column.minWidth === 'number' ? column.minWidth : 0;

              return (
                <td
                  key={column.id}
                  className={cn(
                    tdClasses(column, rowIndex, isSelected, row, columnIndex, isLastRow),
                    cellClassName,
                    fillCellHeight && 'relative h-px !p-0 !align-top',
                    isInlineEditFocused &&
                      'rounded-sm shadow-none ring-2 ring-slate-400/35 dark:ring-white/20'
                  )}
                  {...(cellIsUrl ? { dir: 'ltr' as const } : {})}
                  style={{
                    minWidth: isInlineEditFocused
                      ? `${Math.max(columnMinPx, INLINE_EDIT_CELL_MIN_PX)}px`
                      : column.minWidth
                        ? `${column.minWidth}px`
                        : undefined,
                    width: isInlineEditFocused
                      ? undefined
                      : column.width
                        ? (typeof column.width === 'number' ? `${column.width}px` : column.width)
                        : undefined,
                    maxWidth: isInlineEditFocused
                      ? INLINE_EDIT_CELL_MAX_CSS
                      : column.maxWidth
                        ? `${column.maxWidth}px`
                        : undefined,
                    // `top` + `h-px` lets percentage/absolute children fill the row height.
                    verticalAlign: 'top',
                    boxSizing: 'border-box',
                    // Keep overflow on the inner wrapper — overflow on <td> clips
                    // border-collapse bottom borders (especially the last column).
                    // Avatar circles still need visible overflow on the cell itself.
                    ...(isInlineEditFocused
                      ? { position: 'relative' as const, zIndex: 5 }
                      : isAvatarColumn ||
                          isRepeatingSectionColumn ||
                          isKeyValueColumn ||
                          fillCellHeight
                        ? { overflow: 'visible' as const, ...(fillCellHeight ? { position: 'relative' as const } : {}) }
                        : {}),
                  }}
                  onClick={(e) => {
                    if (inlineEditor?.isEditMode && isInlineEditable && cellFocusKey) {
                      setInlineFocusKey(cellFocusKey);
                      e.stopPropagation();
                    }
                    handleCellClick(inlineValue, row, column, rowIndex);
                  }}
                >
                  <div
                    className={cn(
                      shouldAllowWrapping || isInlineEditFocused ? 'min-w-0 w-full max-w-full' : '',
                      allowOverflowVisible && 'overflow-visible',
                      // Keep copy/translation circles inside the clipped title cell.
                      isTitleFieldColumn && 'py-0.5',
                      // Absolute fill of the `h-px` td — more reliable than % height in tables.
                      fillCellHeight && 'absolute inset-0 min-h-[2.75rem] w-full',
                    )}
                    style={{
                      wordBreak: shouldAllowWrapping ? 'break-word' : 'normal',
                      overflowWrap: shouldAllowWrapping ? 'anywhere' : 'normal',
                      whiteSpace: isInlineEditFocused
                        ? 'normal'
                        : shouldAllowWrapping
                          ? 'normal'
                          : 'nowrap',
                      // Use longhand only — mixing `overflow` with overflowX/Y warns on rerender.
                      // Clip non-special cells so nowrap badges cannot paint over adjacent columns.
                      // (overflow-x:hidden + overflow-y:visible collapses to auto and clips descenders,
                      // so keep both axes consistent; scrollport pb handles Estedad ink.)
                      overflowX:
                        isInlineEditFocused || allowOverflowVisible ? 'visible' : 'hidden',
                      overflowY:
                        isInlineEditFocused || allowOverflowVisible ? 'visible' : 'hidden',
                      ...(isInlineEditFocused
                        ? {
                            minWidth: `${INLINE_EDIT_CELL_MIN_PX}px`,
                            maxWidth: INLINE_EDIT_CELL_MAX_CSS,
                          }
                        : {}),
                    }}
                  >
                  {isInlineEditFocused && inlineEditor?.renderCellEditor ? (
                    inlineEditor.renderCellEditor({
                      row,
                      column,
                      value: inlineValue,
                      rowIndex,
                      error: inlineError,
                      onChange: (nextValue) => inlineEditor.onCellValueChange?.(row, column, nextValue),
                    })
                  ) : (
                    readOnlyContent
                  )}
                  </div>
                </td>
              );
            })}
          </tr>
        );
      })}
      {paddingBottom > 0 ? (
        <tr aria-hidden="true">
          <td colSpan={colSpan} style={{ height: paddingBottom, padding: 0, border: 0 }} />
        </tr>
      ) : null}
      {/* Drawer for showing full content (textarea / list / JSON) — prompt-viewer style */}
      <FieldContentPreviewDrawer
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={dialogContent?.fieldName || 'Content'}
        content={dialogContent?.content || ''}
        mode={dialogContent?.isJson ? 'json' : 'plain'}
      />
    </tbody>
  );
}

TableBody.displayName = 'TableBody';

