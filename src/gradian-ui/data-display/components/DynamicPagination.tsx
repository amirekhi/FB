// Dynamic Pagination Component
// Reusable pagination component with support for "all" option

'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import { cn } from '../../shared/utils';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage, isRTL } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { TableExport } from '@/gradian-ui/data-display/table/components/TableExport';
import {
  getVisiblePageNumbers,
  maxPageButtonsForWidth,
} from '@/gradian-ui/shared/utils/pagination-utils';

export interface DynamicPaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number | 'all';
  pageSizeOptions?: (number | 'all')[];
  showPageSizeSelector?: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number | 'all') => void;
  /** When true, locks controls and shows a spinner until the page change finishes. */
  isLoading?: boolean;
  className?: string;
  exportConfig?: {
    dataset: unknown;
    fileName: string;
    sheetName?: string;
    /** Optional async resolver preferred at export time (e.g. hierarchy forest graph). */
    resolveDataset?: () => Promise<unknown>;
  };
  beforeExportActions?: React.ReactNode;
}

export function DynamicPagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  pageSizeOptions = [10, 25, 50, 100, 200, 500],
  showPageSizeSelector = true,
  onPageChange,
  onPageSizeChange,
  isLoading = false,
  className,
  exportConfig,
  beforeExportActions,
}: DynamicPaginationProps) {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const labelRows = getT(TRANSLATION_KEYS.PAGINATION_ROWS, language, defaultLang);
  const labelOf = getT(TRANSLATION_KEYS.PAGINATION_OF, language, defaultLang);
  const labelAll = getT(TRANSLATION_KEYS.PAGINATION_ALL, language, defaultLang);
  const rtl = isRTL(language ?? defaultLang);

  const [pendingPage, setPendingPage] = useState<number | null>(null);
  const [pendingPageSize, setPendingPageSize] = useState(false);
  const [maxNumericPages, setMaxNumericPages] = useState(5);
  const rowRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const pendingClearTimerRef = useRef<number | null>(null);

  const isBusy = isLoading || pendingPage !== null || pendingPageSize;

  useEffect(() => {
    return () => {
      if (pendingClearTimerRef.current != null) {
        window.clearTimeout(pendingClearTimerRef.current);
      }
    };
  }, []);

  const holdPendingBriefly = useCallback(() => {
    if (pendingClearTimerRef.current != null) {
      window.clearTimeout(pendingClearTimerRef.current);
    }
    // Keep locked briefly so rapid re-clicks cannot stack before parent loading kicks in.
    pendingClearTimerRef.current = window.setTimeout(() => {
      setPendingPage(null);
      setPendingPageSize(false);
      pendingClearTimerRef.current = null;
    }, 500);
  }, []);

  const requestPageChange = useCallback(
    (page: number) => {
      if (isBusy || page === currentPage || page < 1 || page > totalPages) return;
      setPendingPage(page);
      onPageChange(page);
      holdPendingBriefly();
    },
    [isBusy, currentPage, totalPages, onPageChange, holdPendingBriefly],
  );

  const requestPageSizeChange = useCallback(
    (next: number | 'all') => {
      if (isBusy) return;
      if (next === pageSize) return;
      setPendingPageSize(true);
      setPendingPage(1);
      onPageSizeChange(next);
      holdPendingBriefly();
    },
    [isBusy, pageSize, onPageSizeChange, holdPendingBriefly],
  );

  const isAllSelected = pageSize === 'all';
  const effectivePageSize = isAllSelected ? totalItems : pageSize;
  const hasItems = totalItems > 0;
  const startItem = !hasItems ? 0 : isAllSelected ? 1 : (currentPage - 1) * effectivePageSize + 1;
  const endItem = !hasItems ? 0 : isAllSelected ? totalItems : Math.min(currentPage * effectivePageSize, totalItems);

  const handlePreviousPage = () => {
    requestPageChange(currentPage - 1);
  };

  const handleNextPage = () => {
    requestPageChange(currentPage + 1);
  };

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const measure = () => {
      // Use remaining row width, not the pager's content box — measuring the
      // pager itself collapses to one button and never recovers.
      const leftWidth = leftRef.current?.offsetWidth ?? 0;
      const gap = 8;
      const remaining = Math.max(0, row.clientWidth - leftWidth - gap);
      // When left controls dominate (pager wraps under), budget the full row.
      const budget = remaining < 160 ? row.clientWidth : remaining;
      setMaxNumericPages(maxPageButtonsForWidth(budget));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    if (leftRef.current) observer.observe(leftRef.current);
    return () => observer.disconnect();
  }, [isAllSelected, beforeExportActions, exportConfig]);

  const pageNumbers = getVisiblePageNumbers(currentPage, totalPages, maxNumericPages);
  const spinnerPage = pendingPage ?? (isLoading ? currentPage : null);

  return (
    <div
      ref={rowRef}
      className={cn(
        'flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-2 py-1.5 sm:px-3',
        'border-t border-slate-200 dark:border-slate-700',
        className,
      )}
    >
      <div ref={leftRef} className="flex shrink-0 items-center gap-x-2">
        {beforeExportActions}
        {exportConfig && (
          <TableExport
            dataset={exportConfig.dataset}
            fileName={exportConfig.fileName}
            sheetName={exportConfig.sheetName}
            resolveDataset={exportConfig.resolveDataset}
            disabled={isBusy}
          />
        )}
        {showPageSizeSelector && (
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="hidden text-xs text-slate-500 sm:inline dark:text-slate-400">{labelRows}:</span>
            <select
              aria-label={labelRows}
              value={isAllSelected ? 'all' : pageSize.toString()}
              disabled={isBusy}
              onChange={(e) => {
                const value = e.target.value;
                if (value === 'all') {
                  requestPageSizeChange('all');
                } else {
                  requestPageSizeChange(Number(value));
                }
              }}
              className={cn(
                'h-7 w-[5rem] rounded-full border border-slate-300 bg-white ps-2.5 pe-3.5 text-xs text-slate-900',
                'dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100',
                'focus:outline-none focus:ring-2 focus:ring-violet-500 focus:ring-offset-1 dark:focus:ring-offset-slate-900',
                'disabled:cursor-not-allowed disabled:opacity-50',
              )}
            >
              {pageSizeOptions.map((size) => (
                <option
                  key={size === 'all' ? 'all' : size.toString()}
                  value={size === 'all' ? 'all' : size.toString()}
                  className="bg-white text-slate-900 dark:bg-slate-800 dark:text-slate-100"
                >
                  {size === 'all' ? labelAll : size}
                </option>
              ))}
            </select>
          </div>
        )}
        <span className="whitespace-nowrap text-xs tabular-nums text-slate-500 dark:text-slate-400">
          {startItem}–{endItem} {labelOf} {totalItems}
        </span>
        {isBusy && (
          <Loader2
            className="h-3.5 w-3.5 shrink-0 animate-spin text-violet-500"
            aria-hidden
          />
        )}
      </div>

      {!isAllSelected && (
        <div className="ms-auto flex min-w-0 max-w-full shrink-0 items-center justify-end gap-0">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handlePreviousPage}
            disabled={isBusy || currentPage === 1}
            className="h-7 w-7 shrink-0 p-0 hover:bg-violet-50 hover:text-violet-600 dark:hover:bg-violet-900/20 dark:hover:text-violet-300 disabled:opacity-30"
          >
            {rtl ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
          </Button>

          <div className="flex min-w-0 items-center justify-end gap-0">
            {pageNumbers.map((page, index) => {
              if (page === 'ellipsis') {
                return (
                  <span key={`ellipsis-${index}`} className="px-0.5 text-xs text-slate-400 dark:text-slate-500">
                    …
                  </span>
                );
              }

              const pageNum = page;
              const showSpinner = spinnerPage === pageNum;
              return (
                <Button
                  key={pageNum}
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => requestPageChange(pageNum)}
                  disabled={isBusy}
                  className={cn(
                    'h-7 min-w-7 shrink-0 px-1 text-xs tabular-nums',
                    currentPage === pageNum || showSpinner
                      ? 'bg-violet-100 text-violet-700 ring-1 ring-violet-200/80 hover:bg-violet-100 hover:text-violet-800 dark:bg-violet-950/50 dark:text-violet-300 dark:ring-violet-800/60 dark:hover:bg-violet-950/60 dark:hover:text-violet-200'
                      : 'text-slate-600 hover:bg-violet-50 hover:text-violet-600 dark:text-slate-300 dark:hover:bg-violet-900/20 dark:hover:text-violet-300'
                  )}
                >
                  {showSpinner ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-500" aria-hidden />
                  ) : (
                    pageNum
                  )}
                </Button>
              );
            })}
          </div>

          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handleNextPage}
            disabled={isBusy || currentPage === totalPages}
            className="h-7 w-7 shrink-0 p-0 hover:bg-violet-50 hover:text-violet-600 dark:hover:bg-violet-900/20 dark:hover:text-violet-300 disabled:opacity-30"
          >
            {rtl ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </Button>
        </div>
      )}
    </div>
  );
}

DynamicPagination.displayName = 'DynamicPagination';
