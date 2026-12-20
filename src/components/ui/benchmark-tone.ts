/** Shared color tones for ETL / benchmark UI fences (legend, bars, styled tables). */

export type BenchmarkTone = 'blue' | 'green' | 'amber' | 'violet' | 'red' | 'slate';

export const BENCHMARK_TONES = new Set<BenchmarkTone>([
  'blue',
  'green',
  'amber',
  'violet',
  'red',
  'slate',
]);

export type BenchmarkToneClasses = {
  rowBg: string;
  text: string;
  swatch: string;
  bar: string;
  badgeBg: string;
  badgeText: string;
  highlightBg: string;
};

export const BENCHMARK_TONE: Record<BenchmarkTone, BenchmarkToneClasses> = {
  blue: {
    rowBg: 'bg-blue-50/90 dark:bg-blue-950/35',
    text: 'text-blue-900 dark:text-blue-100',
    swatch: 'bg-blue-600',
    bar: 'bg-blue-600',
    badgeBg: 'bg-blue-100 dark:bg-blue-900/60',
    badgeText: 'text-blue-800 dark:text-blue-200',
    highlightBg: 'bg-blue-100 dark:bg-blue-900/50',
  },
  green: {
    rowBg: 'bg-emerald-50/90 dark:bg-emerald-950/35',
    text: 'text-emerald-900 dark:text-emerald-100',
    swatch: 'bg-emerald-600',
    bar: 'bg-emerald-600',
    badgeBg: 'bg-emerald-100 dark:bg-emerald-900/60',
    badgeText: 'text-emerald-800 dark:text-emerald-200',
    highlightBg: 'bg-emerald-100 dark:bg-emerald-900/50',
  },
  amber: {
    rowBg: 'bg-amber-50/90 dark:bg-amber-950/35',
    text: 'text-amber-950 dark:text-amber-100',
    swatch: 'bg-amber-600',
    bar: 'bg-amber-600',
    badgeBg: 'bg-orange-100 dark:bg-orange-900/50',
    badgeText: 'text-amber-800 dark:text-amber-200',
    highlightBg: 'bg-orange-100 dark:bg-orange-900/40',
  },
  violet: {
    rowBg: 'bg-violet-50/90 dark:bg-violet-950/35',
    text: 'text-violet-950 dark:text-violet-100',
    swatch: 'bg-violet-600',
    bar: 'bg-violet-600',
    badgeBg: 'bg-violet-100 dark:bg-violet-900/60',
    badgeText: 'text-violet-800 dark:text-violet-200',
    highlightBg: 'bg-violet-100 dark:bg-violet-900/50',
  },
  red: {
    rowBg: 'bg-red-50/90 dark:bg-red-950/35',
    text: 'text-red-950 dark:text-red-100',
    swatch: 'bg-red-600',
    bar: 'bg-red-600',
    badgeBg: 'bg-red-100 dark:bg-red-900/60',
    badgeText: 'text-red-800 dark:text-red-200',
    highlightBg: 'bg-red-100 dark:bg-red-900/50',
  },
  slate: {
    rowBg: 'bg-slate-50 dark:bg-slate-900/50',
    text: 'text-slate-800 dark:text-slate-100',
    swatch: 'bg-slate-500',
    bar: 'bg-slate-500',
    badgeBg: 'bg-slate-100 dark:bg-slate-800',
    badgeText: 'text-slate-700 dark:text-slate-200',
    highlightBg: 'bg-slate-100 dark:bg-slate-800',
  },
};

export function normalizeBenchmarkTone(raw: unknown): BenchmarkTone | undefined {
  if (typeof raw !== 'string') return undefined;
  const token = raw.trim().toLowerCase().replace(/_/g, '-');
  if (!token) return undefined;
  if (BENCHMARK_TONES.has(token as BenchmarkTone)) return token as BenchmarkTone;
  if (token === 'sky' || token === 'cyan' || token === 'indigo' || token === 'dk' || token === 'tables' || token === 'ex') {
    return 'blue';
  }
  if (token === 'emerald' || token === 'teal' || token === 'lime' || token === 'tr' || token === 'dp') {
    return 'green';
  }
  if (token === 'yellow' || token === 'orange' || token === 'gold' || token === 'af' || token === 'ld') {
    return 'amber';
  }
  if (token === 'purple' || token === 'fuchsia' || token === 'st' || token === 'sp') {
    return 'violet';
  }
  if (token === 'rose' || token === 'danger' || token === 'vw' || token === 'hl' || token === 'view') {
    return 'red';
  }
  if (token === 'gray' || token === 'grey' || token === 'neutral' || token === 'muted') {
    return 'slate';
  }
  return undefined;
}
