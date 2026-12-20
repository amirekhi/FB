'use client';

import type { ReactNode } from 'react';
import {
  AURORA_HERO_SHELL_DARK,
  AURORA_NIGHT_BAND_SHELL_CLASS,
} from '@/gradian-ui/shared/constants/aurora-theme';
import { cn } from '@/gradian-ui/shared/utils';

/** Shared corner radius for detail-page hero + section cards (skeleton and loaded). */
export const DETAIL_PAGE_SURFACE_RADIUS = 'rounded-[1.75rem]';
export const DETAIL_PAGE_SURFACE_RADIUS_TOP = 'rounded-t-[1.75rem]';

/** Section / info / table card body — soft tray, no harsh slate-700. */
export const DETAIL_PAGE_CARD_CLASS = cn(
  'h-auto overflow-hidden border border-slate-200/80 bg-white/95 shadow-[0_12px_28px_-24px_rgba(15,23,42,0.18)]',
  'dark:border-white/[0.08] dark:bg-[#141416] dark:shadow-none',
  DETAIL_PAGE_SURFACE_RADIUS,
);

/** Card header strip under section titles. */
export const DETAIL_PAGE_CARD_HEADER_CLASS = cn(
  'border-b border-slate-200/70 bg-slate-50/80',
  'dark:border-white/[0.07] dark:bg-white/[0.03]',
  DETAIL_PAGE_SURFACE_RADIUS_TOP,
);

/** Compact panel (quick actions, parent link) without a titled header strip. */
export const DETAIL_PAGE_PANEL_CLASS = cn(
  'border border-slate-200/80 bg-white/95 p-4 shadow-[0_12px_28px_-24px_rgba(15,23,42,0.14)]',
  'dark:border-white/[0.08] dark:bg-[#141416] dark:shadow-none',
  DETAIL_PAGE_SURFACE_RADIUS,
);

export interface DetailPageHeroBannerProps {
  children: ReactNode;
  className?: string;
  /**
   * When true, keep the modern hero look on screen but strip fill, glow, and
   * rounded chrome under `@media print` (print / PDF export).
   */
  printPlain?: boolean;
}

const PRINT_PLAIN_CLASS = cn(
  'print:rounded-none print:border-transparent print:bg-transparent print:bg-none',
  'print:from-transparent print:via-transparent print:to-transparent',
  'print:p-0 print:shadow-none print:text-inherit',
);

/**
 * Detail-page hero — night-band instrument (theme-invariant charcoal + quiet aurora).
 */
export function DetailPageHeroBanner({
  children,
  className,
  printPlain = false,
}: DetailPageHeroBannerProps) {
  return (
    <section
      className={cn(
        'detail-page-hero-banner relative overflow-hidden',
        AURORA_NIGHT_BAND_SHELL_CLASS,
        'px-4 py-5 text-white sm:px-6 sm:py-6 lg:px-8 lg:py-7',
        printPlain && 'detail-page-hero-banner--print-plain',
        printPlain && PRINT_PLAIN_CLASS,
        className,
      )}
    >
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-0',
          printPlain && 'print:hidden',
        )}
        style={{ background: AURORA_HERO_SHELL_DARK }}
      />
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-x-10 top-0 z-[1] h-px bg-gradient-to-r from-transparent via-violet-400/40 to-transparent',
          printPlain && 'print:hidden',
        )}
      />
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-0 opacity-[0.1]',
          '[background-image:linear-gradient(rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.06)_1px,transparent_1px)]',
          '[background-size:28px_28px]',
          '[mask-image:radial-gradient(ellipse_at_center,black_18%,transparent_72%)]',
          printPlain && 'print:hidden',
        )}
      />
      <div className="relative z-10">{children}</div>
    </section>
  );
}
