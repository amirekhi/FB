// Table Component

'use client';

import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { TableProps } from '../types';
import { useTable } from '../hooks/useTable';
import { useHorizontalOverflow } from '../hooks/useHorizontalOverflow';
import { cn } from '../../../shared/utils';
import { MODERN_TABLE_SHELL_CLASS } from '@/gradian-ui/data-display/data-table/modern-table-styles';
import { TableLoadingState } from './TableLoadingState';
import { TableEmptyState } from './TableEmptyState';
import { TableHeader } from './TableHeader';
import { TableBody } from './TableBody';
import { DynamicPagination } from '../../components/DynamicPagination';
import { processTableData } from '../utils';

/** Hide the split-header top X-scrollbar until the table has enough rows. */
const TOP_HORIZONTAL_SCROLLBAR_MIN_ROWS = 15;

/** X-scrollport only when content overflows — avoids empty scrollbar / pb gutter. */
function horizontalScrollPortClass(needsHorizontalScroll: boolean) {
  return needsHorizontalScroll
    ? // pb keeps last-row Estedad descenders inside the overflow-x scrollport
      // (overflow-x:auto + overflow-y:hidden clips vertical ink overflow).
      'overflow-x-auto overflow-y-hidden pb-1'
    : 'overflow-x-clip';
}

function TableColGroup({ widths }: { widths: number[] | null }) {
  if (!widths?.length) return null;
  return (
    <colgroup>
      {widths.map((w, i) => (
        <col key={i} style={{ width: w, minWidth: w }} />
      ))}
    </colgroup>
  );
}

export function Table<T = any>({
  config,
  className,
  onRowClick,
  onCellClick,
  highlightQuery,
  inlineEditor,
  dir,
  getRowId,
  isRowNewlyAdded,
  activeRowIndex,
}: TableProps<T>) {
  const {
    state,
    processedData,
    totalPages,
    totalItems,
    handleSort,
    goToPage,
    setPageSize,
    toggleRowSelection,
    selectAll,
    clearSelection,
  } = useTable({ config });

  const scrollMaxHeight = config.scroll?.maxHeight;
  const scrollEnabled = Boolean(config.scroll?.enabled);
  const hasScrollMaxHeight = scrollEnabled && scrollMaxHeight != null && scrollMaxHeight !== '';
  // Percentage 100% is a "fill parent" signal, not a fixed cap — use flex fill like no maxHeight.
  const scrollFillsParent =
    scrollEnabled &&
    (!hasScrollMaxHeight || String(scrollMaxHeight).trim() === '100%');

  // Gate native X-scroll for non-scroll.enabled tables (bordered inner port or unbordered root).
  const measureXOverflow = !scrollEnabled;
  const { ref: overflowRef, needsHorizontalScroll } =
    useHorizontalOverflow<HTMLDivElement>(measureXOverflow);

  // Split header outside the body scrollport (bordered + scroll): keep columns aligned
  // and sync horizontal scroll without putting <thead> inside overflow-y.
  const splitScroll = Boolean(config.bordered && scrollEnabled);
  const headerPortRef = useRef<HTMLDivElement | null>(null);
  const bodyPortRef = useRef<HTMLDivElement | null>(null);
  const headerTableRef = useRef<HTMLTableElement | null>(null);
  const bodyTableRef = useRef<HTMLTableElement | null>(null);
  const syncingScrollRef = useRef(false);
  const [colWidths, setColWidths] = useState<number[] | null>(null);

  const syncHeaderFromBody = useCallback(() => {
    if (syncingScrollRef.current) return;
    const headerPort = headerPortRef.current;
    const bodyPort = bodyPortRef.current;
    if (!headerPort || !bodyPort) return;
    syncingScrollRef.current = true;
    headerPort.scrollLeft = bodyPort.scrollLeft;
    syncingScrollRef.current = false;
  }, []);

  const syncBodyFromHeader = useCallback(() => {
    if (syncingScrollRef.current) return;
    const headerPort = headerPortRef.current;
    const bodyPort = bodyPortRef.current;
    if (!headerPort || !bodyPort) return;
    syncingScrollRef.current = true;
    bodyPort.scrollLeft = headerPort.scrollLeft;
    syncingScrollRef.current = false;
  }, []);

  // Reset locked widths when data/columns change so the next paint can remeasure.
  useLayoutEffect(() => {
    if (!splitScroll) {
      setColWidths(null);
      return;
    }
    setColWidths(null);
  }, [splitScroll, processedData, config.columns, config.selection?.enabled]);

  // When the scroll shell resizes, drop locked widths so columns can reflow.
  useLayoutEffect(() => {
    if (!splitScroll) return;
    const bodyPort = bodyPortRef.current;
    if (!bodyPort) return;
    let lastWidth = bodyPort.clientWidth;
    const ro = new ResizeObserver(() => {
      const width = bodyPort.clientWidth;
      if (width === lastWidth) return;
      lastWidth = width;
      setColWidths(null);
    });
    ro.observe(bodyPort);
    return () => ro.disconnect();
  }, [splitScroll]);

  // Natural-size pass (colWidths === null) → lock matching header/body columns.
  useLayoutEffect(() => {
    if (!splitScroll || colWidths !== null) return;
    const headerTable = headerTableRef.current;
    const bodyTable = bodyTableRef.current;
    if (!headerTable || !bodyTable) return;

    const ths = Array.from(headerTable.querySelectorAll('thead th'));
    if (ths.length === 0) return;
    // Skip virtualizer spacer rows (single colspan cell).
    const firstDataRow =
      Array.from(bodyTable.querySelectorAll('tbody tr')).find(
        (row) => row.children.length === ths.length,
      ) ?? null;
    const cells = firstDataRow
      ? Array.from(firstDataRow.children)
      : ([] as Element[]);
    const next = ths.map((th, i) => {
      const thW = th.getBoundingClientRect().width;
      const cellW = cells[i]?.getBoundingClientRect().width ?? 0;
      return Math.ceil(Math.max(thW, cellW));
    });
    setColWidths(next);
  }, [splitScroll, colWidths, processedData, config.columns, config.selection?.enabled]);

  // border-collapse paints cell backgrounds past parent border-radius (square
  // header/footer corners). border-separate + overflow clip keeps rounded shells.
  const tableClasses = cn(
    config.bordered ? 'border-separate border-spacing-0' : 'border-collapse',
    config.compact && 'text-sm',
    className
  );

  const totalColWidth = colWidths?.reduce((sum, w) => sum + w, 0) ?? 0;

  // Fill the container when columns are sparse; grow past 100% (and scroll) when
  // content is wider. Prefer width:100% + minWidth:max-content over the inverse —
  // width:max-content + minWidth:100% leaves an empty RTL/LTR gap beside short tables
  // because percentage min-width is unreliable on table boxes in overflow scrollports.
  const tableStyle: React.CSSProperties = splitScroll && colWidths
    ? {
        tableLayout: 'fixed',
        width: totalColWidth,
        minWidth: totalColWidth,
      }
    : {
        tableLayout: 'auto',
        width: '100%',
        minWidth: 'max-content',
      };

  const containerClasses = cn(
    'w-full min-w-0',
    scrollEnabled && 'min-h-0 flex flex-col',
    scrollFillsParent && 'h-full',
    !config.bordered && horizontalScrollPortClass(needsHorizontalScroll),
    // Use padding (not margin): `w-full` + horizontal margin overflows parent
    // cards that use `overflow-hidden`, clipping the table's end edge.
    config.bordered && !scrollEnabled && 'p-2',
    className
  );

  // Cap with a definite length only — `min(100%, …)` is ignored when the
  // containing block height is content-sized (cyclic %), so the H-scrollbar
  // still ends up below the fold.
  const scrollContainerStyle: React.CSSProperties | undefined = scrollEnabled
    ? scrollFillsParent
      ? { maxHeight: 'calc(100dvh - 12rem)' }
      : {
          maxHeight:
            typeof scrollMaxHeight === 'number'
              ? `${scrollMaxHeight}px`
              : String(scrollMaxHeight),
        }
    : undefined;

  const exportDataset = React.useMemo(() => {
    const exportState = {
      ...state,
      page: 1,
      pageSize: 'all' as const,
    };
    return processTableData(config.data, config, exportState).processedData;
  }, [config, state]);

  const shouldShowPagination =
    Boolean(config.pagination?.enabled) &&
    (
      Boolean(config.pagination?.alwaysShow) ||
      totalPages > 1 ||
      state.pageSize === 'all' ||
      totalItems > 0
    );

  if (config.loading) {
    return <TableLoadingState />;
  }

  if (processedData.length === 0 && !config.hideEmptyState) {
    return (
      <TableEmptyState
        message={config.emptyState?.message || 'No data available'}
        description={config.emptyState?.description}
        icon={config.emptyState?.icon}
        variant={config.emptyState?.variant ?? 'minimal'}
      />
    );
  }

  // If hideEmptyState is true and there's no data, return null to let parent handle empty state
  if (processedData.length === 0 && config.hideEmptyState) {
    return null;
  }

  // Important: do NOT force `dir="auto"` on the <table>.
  // `dir="auto"` can flip the whole table direction when sorted rows change the
  // first strong character (e.g., Arabic/Persian text in the first cell).
  // If `dir` is not explicitly provided, let direction inherit from the page/container.
  const tableDir = dir;
  const showTopHorizontalScroll =
    processedData.length >= TOP_HORIZONTAL_SCROLLBAR_MIN_ROWS;

  return (
    <div
      ref={!config.bordered ? overflowRef : undefined}
      className={containerClasses}
      style={{ width: '100%', minWidth: 0 }}
      dir={dir}
    >
      {config.bordered ? (
        splitScroll ? (
          <div
            className={cn(
              MODERN_TABLE_SHELL_CLASS,
              'flex min-w-0 flex-col',
              scrollFillsParent && 'min-h-0 flex-1',
            )}
            style={scrollContainerStyle}
            dir={dir}
          >
            {/* Header stays outside the body scrollport — only rows scroll vertically.
                Top X-scrollbar (synced with body) only when there are enough rows. */}
            <div
              ref={headerPortRef}
              className={cn(
                'shrink-0 overflow-y-hidden',
                showTopHorizontalScroll
                  ? 'overflow-x-auto [scrollbar-width:thin]'
                  : 'overflow-x-hidden',
              )}
              onScroll={syncBodyFromHeader}
            >
              <table
                ref={headerTableRef}
                className={tableClasses}
                style={tableStyle}
                dir={tableDir}
              >
                <TableColGroup widths={colWidths} />
                <TableHeader
                  columns={config.columns}
                  sortBy={state.sortBy}
                  sortDirection={state.sortDirection}
                  onSort={config.sorting?.enabled ? handleSort : undefined}
                  stickyHeader={false}
                  selectionEnabled={config.selection?.enabled}
                  allSelected={
                    state.selectedRows.size === processedData.length &&
                    processedData.length > 0
                  }
                  onSelectAll={selectAll}
                  onClearSelection={clearSelection}
                  striped={config.striped}
                  bordered={config.bordered}
                  compact={config.compact}
                />
              </table>
            </div>
            <div
              ref={bodyPortRef}
              className="min-h-0 min-w-0 flex-1 overflow-auto [scrollbar-width:thin]"
              data-table-scroll
              onScroll={syncHeaderFromBody}
            >
              <table
                ref={bodyTableRef}
                className={tableClasses}
                style={tableStyle}
                dir={tableDir}
              >
                <TableColGroup widths={colWidths} />
                <TableBody
                  data={processedData}
                  columns={config.columns}
                  selectedRows={state.selectedRows}
                  onRowClick={onRowClick}
                  onCellClick={onCellClick}
                  onRowSelect={
                    config.selection?.enabled ? toggleRowSelection : undefined
                  }
                  selectionEnabled={Boolean(config.selection?.enabled)}
                  striped={config.striped}
                  hoverable={config.hoverable}
                  bordered={config.bordered}
                  compact={config.compact}
                  highlightQuery={highlightQuery}
                  inlineEditor={inlineEditor}
                  getRowId={getRowId}
                  isRowNewlyAdded={isRowNewlyAdded}
                  activeRowIndex={activeRowIndex}
                />
              </table>
            </div>
          </div>
        ) : (
        <div
          ref={overflowRef}
          className={cn(
            MODERN_TABLE_SHELL_CLASS,
            // Always clip to radius — overflow-x-clip alone leaves Y visible and
            // square thead/tbody corners poke through the rounded border.
            needsHorizontalScroll
              ? 'overflow-x-auto overflow-y-hidden pb-1'
              : 'overflow-hidden',
          )}
          style={scrollContainerStyle}
          dir={dir}
        >
          <table className={tableClasses} style={tableStyle} dir={tableDir}>
            <TableHeader
              columns={config.columns}
              sortBy={state.sortBy}
              sortDirection={state.sortDirection}
              onSort={config.sorting?.enabled ? handleSort : undefined}
              stickyHeader={config.stickyHeader}
              selectionEnabled={config.selection?.enabled}
              allSelected={state.selectedRows.size === processedData.length && processedData.length > 0}
              onSelectAll={selectAll}
              onClearSelection={clearSelection}
              striped={config.striped}
              bordered={config.bordered}
              compact={config.compact}
            />
            <TableBody
              data={processedData}
              columns={config.columns}
              selectedRows={state.selectedRows}
              onRowClick={onRowClick}
              onCellClick={onCellClick}
              onRowSelect={config.selection?.enabled ? toggleRowSelection : undefined}
              selectionEnabled={Boolean(config.selection?.enabled)}
              striped={config.striped}
              hoverable={config.hoverable}
              bordered={config.bordered}
              compact={config.compact}
              highlightQuery={highlightQuery}
              inlineEditor={inlineEditor}
              getRowId={getRowId}
              isRowNewlyAdded={isRowNewlyAdded}
              activeRowIndex={activeRowIndex}
            />
          </table>
        </div>
        )
      ) : (
        <table className={tableClasses} style={tableStyle} dir={tableDir}>
          <TableHeader
            columns={config.columns}
            sortBy={state.sortBy}
            sortDirection={state.sortDirection}
            onSort={config.sorting?.enabled ? handleSort : undefined}
            stickyHeader={config.stickyHeader}
            selectionEnabled={config.selection?.enabled}
            allSelected={state.selectedRows.size === processedData.length && processedData.length > 0}
            onSelectAll={selectAll}
            onClearSelection={clearSelection}
            striped={config.striped}
            bordered={config.bordered}
            compact={config.compact}
          />
          <TableBody
            data={processedData}
            columns={config.columns}
            selectedRows={state.selectedRows}
            onRowClick={onRowClick}
            onCellClick={onCellClick}
            onRowSelect={config.selection?.enabled ? toggleRowSelection : undefined}
            selectionEnabled={Boolean(config.selection?.enabled)}
            striped={config.striped}
            hoverable={config.hoverable}
            bordered={config.bordered}
            compact={config.compact}
            highlightQuery={highlightQuery}
            inlineEditor={inlineEditor}
            getRowId={getRowId}
            isRowNewlyAdded={isRowNewlyAdded}
            activeRowIndex={activeRowIndex}
          />
        </table>
      )}

      {shouldShowPagination && (
        <DynamicPagination
          currentPage={state.page}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={state.pageSize}
          pageSizeOptions={config.pagination?.pageSizeOptions || [10, 25, 50, 100, 200, 500]}
          showPageSizeSelector={config.pagination?.showPageSizeSelector}
          onPageChange={goToPage}
          onPageSizeChange={setPageSize}
          exportConfig={{
            dataset: exportDataset,
            fileName: config.export?.fileName || config.id || 'table-export',
          }}
        />
      )}
    </div>
  );
}

Table.displayName = 'Table';
