'use client';

import type { ReactNode } from 'react';
import { IconBox, type IconBoxColor } from '@/gradian-ui/form-builder/form-elements/components/IconBox';
import { resolveIconBoxColor } from '@/gradian-ui/form-builder/form-elements/utils/icon-box-color';
import { cn } from '@/lib/utils';

const CARD_SURFACE: Record<IconBoxColor, string> = {
  violet:
    'border-violet-200/80 bg-violet-50/90 text-violet-950 dark:border-violet-500/35 dark:bg-violet-500/10 dark:text-violet-50',
  emerald:
    'border-emerald-200/80 bg-emerald-50/90 text-emerald-950 dark:border-emerald-500/35 dark:bg-emerald-500/10 dark:text-emerald-50',
  indigo:
    'border-indigo-200/80 bg-indigo-50/90 text-indigo-950 dark:border-indigo-500/35 dark:bg-indigo-500/10 dark:text-indigo-50',
  blue: 'border-blue-200/80 bg-blue-50/90 text-blue-950 dark:border-blue-500/35 dark:bg-blue-500/10 dark:text-blue-50',
  green:
    'border-green-200/80 bg-green-50/90 text-green-950 dark:border-green-500/35 dark:bg-green-500/10 dark:text-green-50',
  red: 'border-red-200/80 bg-red-50/90 text-red-950 dark:border-red-500/35 dark:bg-red-500/10 dark:text-red-50',
  orange:
    'border-orange-200/80 bg-orange-50/90 text-orange-950 dark:border-orange-500/35 dark:bg-orange-500/10 dark:text-orange-50',
  amber:
    'border-amber-200/80 bg-amber-50/90 text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-50',
  yellow:
    'border-amber-200/80 bg-amber-50/90 text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-50',
  pink: 'border-pink-200/80 bg-pink-50/90 text-pink-950 dark:border-pink-500/35 dark:bg-pink-500/10 dark:text-pink-50',
  purple:
    'border-purple-200/80 bg-purple-50/90 text-purple-950 dark:border-purple-500/35 dark:bg-purple-500/10 dark:text-purple-50',
  teal: 'border-teal-200/80 bg-teal-50/90 text-teal-950 dark:border-teal-500/35 dark:bg-teal-500/10 dark:text-teal-50',
  cyan: 'border-cyan-200/80 bg-cyan-50/90 text-cyan-950 dark:border-cyan-500/35 dark:bg-cyan-500/10 dark:text-cyan-50',
  stone:
    'border-stone-200/80 bg-stone-50/90 text-stone-950 dark:border-stone-500/35 dark:bg-stone-500/10 dark:text-stone-50',
  neutral:
    'border-neutral-200/80 bg-neutral-50/90 text-neutral-950 dark:border-neutral-500/35 dark:bg-neutral-500/10 dark:text-neutral-50',
  gray: 'border-slate-200/80 bg-slate-50/90 text-slate-950 dark:border-slate-500/35 dark:bg-slate-500/10 dark:text-slate-50',
  slate:
    'border-slate-200/80 bg-slate-50/90 text-slate-950 dark:border-slate-500/35 dark:bg-slate-500/10 dark:text-slate-50',
  rose: 'border-rose-200/80 bg-rose-50/90 text-rose-950 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-50',
  fuchsia:
    'border-fuchsia-200/80 bg-fuchsia-50/90 text-fuchsia-950 dark:border-fuchsia-500/35 dark:bg-fuchsia-500/10 dark:text-fuchsia-50',
  lime: 'border-lime-200/80 bg-lime-50/90 text-lime-950 dark:border-lime-500/35 dark:bg-lime-500/10 dark:text-lime-50',
  sky: 'border-sky-200/80 bg-sky-50/90 text-sky-950 dark:border-sky-500/35 dark:bg-sky-500/10 dark:text-sky-50',
  zinc: 'border-zinc-200/80 bg-zinc-50/90 text-zinc-950 dark:border-zinc-500/35 dark:bg-zinc-500/10 dark:text-zinc-50',
};

const MUTED_TEXT: Record<IconBoxColor, string> = {
  violet: 'text-violet-800/75 dark:text-violet-100/70',
  emerald: 'text-emerald-800/75 dark:text-emerald-100/70',
  indigo: 'text-indigo-800/75 dark:text-indigo-100/70',
  blue: 'text-blue-800/75 dark:text-blue-100/70',
  green: 'text-green-800/75 dark:text-green-100/70',
  red: 'text-red-800/75 dark:text-red-100/70',
  orange: 'text-orange-800/75 dark:text-orange-100/70',
  amber: 'text-amber-800/75 dark:text-amber-100/70',
  yellow: 'text-amber-800/75 dark:text-amber-100/70',
  pink: 'text-pink-800/75 dark:text-pink-100/70',
  purple: 'text-purple-800/75 dark:text-purple-100/70',
  teal: 'text-teal-800/75 dark:text-teal-100/70',
  cyan: 'text-cyan-800/75 dark:text-cyan-100/70',
  stone: 'text-stone-800/75 dark:text-stone-100/70',
  neutral: 'text-neutral-800/75 dark:text-neutral-100/70',
  gray: 'text-slate-800/75 dark:text-slate-100/70',
  slate: 'text-slate-800/75 dark:text-slate-100/70',
  rose: 'text-rose-800/75 dark:text-rose-100/70',
  fuchsia: 'text-fuchsia-800/75 dark:text-fuchsia-100/70',
  lime: 'text-lime-800/75 dark:text-lime-100/70',
  sky: 'text-sky-800/75 dark:text-sky-100/70',
  zinc: 'text-zinc-800/75 dark:text-zinc-100/70',
};

export type BigBadgeCardProps = {
  /** Primary title shown large (e.g. classification label). */
  label: ReactNode;
  /** Optional small uppercase eyebrow above the label. */
  eyebrow?: ReactNode;
  /** Optional code / short key shown as a mono chip. */
  code?: ReactNode;
  /** Supporting sentence under the label. */
  description?: ReactNode;
  /** Lucide icon name for IconBox. */
  icon?: string;
  /** Theme color (badge / IconBox palette). */
  color?: string;
  className?: string;
  children?: ReactNode;
};

/**
 * Large status / classification card: icon + prominent label on a tinted surface.
 */
export function BigBadgeCard({
  label,
  eyebrow,
  code,
  description,
  icon = 'Tag',
  color = 'slate',
  className,
  children,
}: BigBadgeCardProps) {
  const resolvedColor = resolveIconBoxColor(color);

  return (
    <div
      className={cn(
        'flex w-full items-start gap-3 rounded-[1.75rem] border p-4 shadow-sm',
        CARD_SURFACE[resolvedColor],
        className,
      )}
    >
      <IconBox
        name={icon}
        color={resolvedColor}
        variant="filled"
        size="lg"
        className="shrink-0 shadow-sm"
        iconClassName="h-5 w-5"
      />
      <div className="min-w-0 flex-1 space-y-1">
        {eyebrow || code ? (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {code ? (
              <span
                className={cn(
                  'inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide',
                  'border-current/15 bg-white/50 dark:bg-black/20',
                )}
              >
                {code}
              </span>
            ) : null}
            {eyebrow ? (
              <p
                className={cn(
                  'min-w-0 text-[11px] font-medium uppercase tracking-wide',
                  MUTED_TEXT[resolvedColor],
                )}
              >
                {eyebrow}
              </p>
            ) : null}
          </div>
        ) : null}
        <p className="min-w-0 text-base font-semibold leading-snug sm:text-lg">{label}</p>
        {description ? (
          <p className={cn('text-sm leading-relaxed', MUTED_TEXT[resolvedColor])}>{description}</p>
        ) : null}
        {children}
      </div>
    </div>
  );
}
