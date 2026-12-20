'use client';

import type { RecordNode } from '../types/notebook.types';
import { RecordCard } from './RecordCard';
import { EmptyNotebookPage } from './EmptyNotebookPage';

export const RECORDS_PER_SPREAD = 2;

interface RecordListPageProps {
  records: RecordNode[];
  locale: string;
  loading?: boolean;
  error?: string | null;
  totalItems?: number;
  page: number;
  totalPages?: number;
  hasMore?: boolean;
  onOpen: (record: RecordNode) => void;
  onPageChange: (page: number) => void;
  visible?: boolean;
  searchQuery?: string;
  variant?: 'panel' | 'page' | 'spread-left' | 'spread-right';
}

function filterRecords(records: RecordNode[], searchQuery?: string) {
  if (!searchQuery) return records;
  const q = searchQuery.toLowerCase();
  return records.filter((r) => JSON.stringify(r.title).toLowerCase().includes(q));
}

/** Pair index for open-book spreads (2 cards: left + right). */
export function getSpreadPair(
  records: RecordNode[],
  page: number,
): { left?: RecordNode; right?: RecordNode; pairCount: number } {
  const pairCount = Math.max(1, Math.ceil(records.length / RECORDS_PER_SPREAD));
  const safePage = Math.min(Math.max(1, page), pairCount);
  const start = (safePage - 1) * RECORDS_PER_SPREAD;
  return {
    left: records[start],
    right: records[start + 1],
    pairCount,
  };
}

function SpreadChrome({
  locale,
  totalItems,
  page,
  pairCount,
  loading,
  onPageChange,
  side,
}: {
  locale: string;
  totalItems?: number;
  page: number;
  pairCount: number;
  loading?: boolean;
  onPageChange: (page: number) => void;
  side: 'left' | 'right';
}) {
  if (side === 'left') {
    return (
      <div className="mb-2">
        <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
          {locale === 'fa' ? 'سوابق' : 'Records'}
          {typeof totalItems === 'number' ? ` · ${totalItems}` : ''}
        </h2>
      </div>
    );
  }

  return (
    <div className="mb-2 flex items-center justify-end gap-1">
      <button
        type="button"
        disabled={page <= 1 || loading}
        onClick={() => onPageChange(page - 1)}
        className="rounded-full border border-border bg-background/80 px-2.5 py-0.5 text-[10px] font-medium text-foreground disabled:opacity-40"
      >
        {locale === 'fa' ? 'قبلی' : 'Prev'}
      </button>
      <span className="text-[10px] tabular-nums text-muted-foreground">
        {page}/{pairCount}
      </span>
      <button
        type="button"
        disabled={page >= pairCount || loading}
        onClick={() => onPageChange(page + 1)}
        className="rounded-full border border-border bg-background/80 px-2.5 py-0.5 text-[10px] font-medium text-foreground disabled:opacity-40"
      >
        {locale === 'fa' ? 'بعدی' : 'Next'}
      </button>
    </div>
  );
}

export function RecordListPage({
  records,
  locale,
  loading,
  error,
  totalItems,
  page,
  totalPages = 1,
  hasMore,
  onOpen,
  onPageChange,
  visible = true,
  searchQuery,
  variant = 'panel',
}: RecordListPageProps) {
  if (!visible) return null;
  const dir = locale === 'fa' || locale === 'ar' ? 'rtl' : 'ltr';
  const filtered = filterRecords(records, searchQuery);
  const { left, right, pairCount } = getSpreadPair(filtered, page);

  if (variant === 'spread-left' || variant === 'spread-right') {
    const side = variant === 'spread-left' ? 'left' : 'right';
    const record = side === 'left' ? left : right;

    return (
      <div className="flex h-full flex-col" dir={dir}>
        <SpreadChrome
          locale={locale}
          totalItems={totalItems ?? filtered.length}
          page={page}
          pairCount={pairCount}
          loading={loading}
          onPageChange={onPageChange}
          side={side}
        />
        {loading ? (
          <div className="h-full animate-pulse rounded-md bg-muted/50" />
        ) : error ? (
          <EmptyNotebookPage message={error} />
        ) : !record ? (
          <div className="flex h-full min-h-0 flex-1 items-center justify-center rounded-md border border-dashed border-border/70 bg-muted/25 px-3 text-center text-xs text-muted-foreground">
            {side === 'left'
              ? locale === 'fa'
                ? 'موردی در این صفحه نیست'
                : 'No record on this page'
              : locale === 'fa'
                ? 'صفحه روبه‌رو خالی است'
                : 'Facing page is empty'}
          </div>
        ) : (
          <div className="min-h-0 flex-1">
            <RecordCard
              record={record}
              locale={locale}
              onOpen={onOpen}
              density="compact"
            />
          </div>
        )}
      </div>
    );
  }

  const shell =
    variant === 'page'
      ? 'h-full'
      : 'absolute inset-x-3 bottom-3 top-14 overflow-auto rounded-xl border border-border bg-card/95 p-3 shadow-lg md:inset-x-1/4';

  return (
    <div className={shell} dir={dir}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold text-foreground">
          Records{typeof totalItems === 'number' ? ` (${totalItems})` : ''}
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => onPageChange(page - 1)}
            className="rounded border border-border px-2 py-1 text-xs text-foreground disabled:opacity-40"
          >
            Prev
          </button>
          <span className="text-xs text-muted-foreground">
            {page}/{totalPages}
          </span>
          <button
            type="button"
            disabled={(!hasMore && page >= totalPages) || loading}
            onClick={() => onPageChange(page + 1)}
            className="rounded border border-border px-2 py-1 text-xs text-foreground disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-xl bg-muted/80"
            />
          ))}
        </div>
      ) : error ? (
        <EmptyNotebookPage message={error} />
      ) : filtered.length === 0 ? (
        <EmptyNotebookPage message="No records in this section." />
      ) : (
        <div className="grid gap-3 md:grid-cols-1 lg:grid-cols-2">
          {filtered.map((record) => (
            <RecordCard
              key={record.id}
              record={record}
              locale={locale}
              onOpen={onOpen}
            />
          ))}
        </div>
      )}
    </div>
  );
}
