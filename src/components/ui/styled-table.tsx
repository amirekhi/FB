'use client';

import { cn } from '@/lib/utils';
import {
  BENCHMARK_TONE,
  type BenchmarkTone,
} from '@/components/ui/benchmark-tone';

export type StyledTableAlign = 'left' | 'center' | 'right';

export type StyledTableColumn = {
  id: string;
  label: string;
  align?: StyledTableAlign;
  /** Soft tone on header cell (e.g. Airflow vs Duckle columns). */
  headerTone?: BenchmarkTone;
  minWidth?: number;
};

export type StageMixSegment = {
  value: number;
  tone: BenchmarkTone;
  label?: string;
};

export type StyledTableCell = {
  text?: string;
  /** Inline code / mono chip (not a colored badge). */
  code?: string;
  badge?: string;
  badgeTone?: BenchmarkTone;
  /** Extra badges after the primary badge. */
  badges?: Array<{ text: string; tone?: BenchmarkTone }>;
  star?: boolean;
  bold?: boolean;
  muted?: boolean;
  highlight?: boolean;
  highlightTone?: BenchmarkTone;
  tone?: BenchmarkTone;
  /** Color swatch before text (path indicator). */
  swatch?: boolean;
  swatchTone?: BenchmarkTone;
  align?: StyledTableAlign;
  /** Stacked stage mix bar (values are relative weights). */
  stageMix?: StageMixSegment[];
};

export type StyledTableRow = {
  tone?: BenchmarkTone;
  cells: Record<string, StyledTableCell | string | number | null | undefined>;
};

export type StyledTableProps = {
  title?: string;
  caption?: string;
  columns: StyledTableColumn[];
  rows: StyledTableRow[];
  className?: string;
  id?: string;
  maxWidth?: 'sm' | 'md' | 'lg' | 'full';
};

function alignClass(align?: StyledTableAlign): string {
  if (align === 'center') return 'text-center';
  if (align === 'right') return 'text-end';
  return 'text-start';
}

function normalizeCell(
  raw: StyledTableCell | string | number | null | undefined,
): StyledTableCell {
  if (raw == null) return {};
  if (typeof raw === 'string' || typeof raw === 'number') {
    return { text: String(raw) };
  }
  return raw;
}

function StageMixBar({ segments }: { segments: StageMixSegment[] }) {
  const total = segments.reduce((sum, seg) => sum + Math.max(0, seg.value), 0) || 1;
  return (
    <div
      className="flex h-3 w-full min-w-[140px] overflow-hidden rounded bg-slate-200 dark:bg-slate-700"
      role="img"
      aria-label={segments
        .map((seg) => `${seg.label ?? seg.tone} ${Math.round((seg.value / total) * 100)}%`)
        .join(', ')}
    >
      {segments.map((seg, index) => {
        const pct = Math.max(0, (seg.value / total) * 100);
        if (pct <= 0) return null;
        return (
          <div
            key={`${seg.tone}-${index}`}
            className={cn('h-full', BENCHMARK_TONE[seg.tone].bar)}
            style={{ width: `${pct}%` }}
            title={seg.label ? `${seg.label}: ${pct.toFixed(0)}%` : undefined}
          />
        );
      })}
    </div>
  );
}

function CellContent({
  cell,
  rowTone,
}: {
  cell: StyledTableCell;
  rowTone?: BenchmarkTone;
}) {
  if (cell.stageMix?.length) {
    return <StageMixBar segments={cell.stageMix} />;
  }

  const textTone = cell.tone ?? rowTone;
  const textClass = textTone ? BENCHMARK_TONE[textTone].text : 'text-slate-700 dark:text-slate-200';
  const swatchTone = cell.swatchTone ?? cell.tone ?? rowTone ?? 'slate';
  const badgeTone = cell.badgeTone ?? cell.tone ?? rowTone ?? 'slate';
  const highlightTone = cell.highlightTone ?? cell.tone ?? rowTone ?? 'blue';

  return (
    <span
      className={cn(
        'inline-flex max-w-full flex-wrap items-center gap-1.5 align-middle',
        cell.muted && 'text-slate-500 dark:text-slate-400',
        !cell.muted && textClass,
        cell.bold && 'font-semibold',
        cell.highlight &&
          cn('rounded px-1.5 py-0.5 font-bold tabular-nums', BENCHMARK_TONE[highlightTone].highlightBg),
      )}
    >
      {cell.swatch ? (
        <span
          className={cn('inline-block size-2.5 shrink-0 rounded-[2px]', BENCHMARK_TONE[swatchTone].swatch)}
          aria-hidden
        />
      ) : null}
      {cell.badge ? (
        <code
          className={cn(
            'inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold',
            BENCHMARK_TONE[badgeTone].badgeBg,
            BENCHMARK_TONE[badgeTone].badgeText,
          )}
        >
          {cell.badge}
        </code>
      ) : null}
      {cell.badges?.map((badge, index) => {
        const tone = badge.tone ?? badgeTone;
        return (
          <code
            key={`${badge.text}-${index}`}
            className={cn(
              'inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold',
              BENCHMARK_TONE[tone].badgeBg,
              BENCHMARK_TONE[tone].badgeText,
            )}
          >
            {badge.text}
          </code>
        );
      })}
      {cell.star ? <span className="font-bold text-slate-900 dark:text-slate-100">★</span> : null}
      {cell.code ? (
        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-200">
          {cell.code}
        </code>
      ) : null}
      {cell.text ? <span className="min-w-0 whitespace-pre-wrap">{cell.text}</span> : null}
    </span>
  );
}

const MAX_WIDTH: Record<NonNullable<StyledTableProps['maxWidth']>, string> = {
  sm: 'max-w-xl',
  md: 'max-w-3xl',
  lg: 'max-w-5xl',
  full: 'max-w-full',
};

export function StyledTable({
  title,
  caption,
  columns,
  rows,
  className,
  id,
  maxWidth = 'lg',
}: StyledTableProps) {
  if (!columns.length) return null;

  return (
    <div id={id} className={cn('not-prose font-sans my-4 w-full', MAX_WIDTH[maxWidth], className)}>
      {title ? (
        <div className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</div>
      ) : null}
      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
        <table className="w-full min-w-[640px] border-collapse text-[12.5px]">
          <thead>
            <tr className="bg-slate-200/90 text-slate-900 dark:bg-slate-800 dark:text-slate-100">
              {columns.map((col) => {
                const headerTone = col.headerTone ? BENCHMARK_TONE[col.headerTone] : null;
                return (
                  <th
                    key={col.id}
                    className={cn(
                      'px-3 py-2.5 font-semibold',
                      alignClass(col.align),
                      headerTone?.rowBg,
                      headerTone?.text,
                    )}
                    style={col.minWidth ? { minWidth: col.minWidth } : undefined}
                  >
                    {col.label}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => {
              const rowTone = row.tone;
              const rowBg = rowTone ? BENCHMARK_TONE[rowTone].rowBg : rowIndex % 2 === 0 ? 'bg-white dark:bg-slate-950' : 'bg-slate-50/80 dark:bg-slate-900/40';
              return (
                <tr
                  key={rowIndex}
                  className={cn(rowBg, 'border-t border-slate-200 dark:border-slate-700')}
                >
                  {columns.map((col) => {
                    const cell = normalizeCell(row.cells?.[col.id]);
                    const align = cell.align ?? col.align;
                    return (
                      <td
                        key={col.id}
                        className={cn('px-3 py-2.5 align-top', alignClass(align))}
                      >
                        <CellContent cell={cell} rowTone={rowTone} />
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {caption ? (
        <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">{caption}</p>
      ) : null}
    </div>
  );
}

StyledTable.displayName = 'StyledTable';
