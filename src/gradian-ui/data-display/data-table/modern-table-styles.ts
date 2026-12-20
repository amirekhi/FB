import { cn } from '@/lib/utils';

/**
 * Shared shell — same chrome as TableWrapper / entity Table
 * (`rounded-xl` — quieter than tray/accordion `1.75rem`).
 */
export const MODERN_TABLE_SHELL_CLASS = cn(
  'w-full min-w-0 overflow-hidden rounded-xl border border-slate-200/70 bg-white shadow-none',
  'dark:border-white/[0.08] dark:bg-[#1a1a1d]',
  'print:rounded-lg print:shadow-none',
);

export const MODERN_TABLE_CLASS = cn(
  'w-full border-separate border-spacing-0 text-sm',
  'print:text-[9px]',
);

export const MODERN_TABLE_CELL_DIVIDER_CLASS =
  '[&:not(:first-child)]:border-s [&:not(:first-child)]:border-slate-200/80 dark:[&:not(:first-child)]:border-slate-700';

export const MODERN_TABLE_TH_CLASS = cn(
  'bg-slate-50/95 px-4 py-2.5 text-start text-[10px] font-semibold uppercase tracking-[0.12em]',
  'text-slate-500 border-b border-slate-200/90 dark:bg-slate-900/80 dark:text-slate-400 dark:border-slate-700',
  MODERN_TABLE_CELL_DIVIDER_CLASS,
  'print:px-2 print:py-1 print:text-[8px]',
);

export const MODERN_TABLE_TD_CLASS = cn(
  'border-b border-slate-100 bg-transparent px-4 py-2.5 align-top text-start text-xs leading-relaxed',
  'text-slate-800 dark:border-slate-800 dark:text-slate-200',
  MODERN_TABLE_CELL_DIVIDER_CLASS,
  'print:px-2 print:py-1 print:text-[9px]',
);

export const MODERN_TABLE_ROW_ZEBRA_CLASS =
  'bg-slate-50/50 dark:bg-white/[0.03]';

export const MODERN_KV_KEY_CELL_CLASS = cn(
  MODERN_TABLE_TD_CLASS,
  'w-[36%] max-w-[16rem] bg-slate-50/80 font-medium text-slate-600',
  'dark:bg-slate-900/50 dark:text-slate-300',
);

export const MODERN_KV_VALUE_CELL_CLASS = cn(
  MODERN_TABLE_TD_CLASS,
  'font-normal text-slate-900 dark:text-slate-100',
);
