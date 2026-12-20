'use client';

import { useEffect, useState, type ReactNode } from 'react';
import {
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useMediaQuery } from '@/gradian-ui/shared/hooks/use-media-query';
import { breakpoints } from '@/gradian-ui/shared/configs';
import { cn } from '@/lib/utils';

export type FloatingSidebarProps = {
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  rtl?: boolean;
  railLabel: string;
  hideLabel: string;
  showLabel: string;
  headerIcon: ReactNode;
  collapsedIcon: ReactNode;
  collapsedTitle: string;
  search: ReactNode;
  children: ReactNode;
  /**
   * Optional controls shown under the collapsed icon well (e.g. category
   * jump links). Ignored in overlay / expanded modes.
   */
  collapsedChildren?: ReactNode;
  className?: string;
  /** Extra classes on the expanded aside (e.g. sticky / full width on desktop). */
  expandedClassName?: string;
  collapsedClassName?: string;
  /**
   * Below `lg`, render a compact trigger strip + Sheet overlay instead of an
   * inline vertical rail. Defaults to true.
   */
  overlayBelowLg?: boolean;
  /**
   * When overlay mode is active, stretch the sheet across the viewport width
   * (full-width mobile drawer). Defaults to true.
   */
  overlayFullWidth?: boolean;
  /** Extra classes for the overlay SheetContent. */
  overlayContentClassName?: string;
};

/** Floating rounded tray — charcoal stack + quiet violet→amber aurora. */
const traySurface =
  'relative overflow-hidden rounded-[1.75rem] ' +
  'border border-slate-200/70 bg-[#F7F8FA]/95 backdrop-blur-sm ' +
  'shadow-[0_16px_40px_-28px_rgba(15,23,42,0.35)] ' +
  'transition-[box-shadow] duration-200 ' +
  'dark:border-white/[0.08] dark:bg-[#111113]/95 ' +
  'dark:shadow-[0_22px_48px_-32px_rgba(0,0,0,0.72)]';

const trayAuroraWash =
  'pointer-events-none absolute inset-0 bg-[radial-gradient(72%_58%_at_6%_0%,rgba(139,92,246,0.11)_0%,transparent_56%),radial-gradient(52%_42%_at_100%_0%,rgba(251,146,60,0.07)_0%,transparent_50%)] dark:bg-[radial-gradient(72%_58%_at_6%_0%,rgba(139,92,246,0.16)_0%,transparent_56%),radial-gradient(52%_42%_at_100%_0%,rgba(251,146,60,0.09)_0%,transparent_50%)]';

const trayIconWell =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ' +
  'bg-slate-900 text-white ring-1 ring-inset ring-white/10 ' +
  'dark:bg-[#222226] dark:text-zinc-100 dark:ring-white/10';

const trayGhostBtn =
  'h-8 w-8 shrink-0 rounded-full p-0 text-slate-500 ' +
  'transition-[background-color,transform,color] duration-150 ' +
  'hover:bg-white hover:text-slate-900 active:scale-95 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ' +
  'dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-zinc-100';

const railIconWell =
  'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ' +
  'bg-slate-900 text-white ring-1 ring-inset ring-white/10 ' +
  'transition-[transform,background-color] duration-150 ' +
  'hover:bg-slate-800 active:scale-95 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ' +
  'dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white';

const railGhostBtn =
  'h-9 w-9 shrink-0 rounded-full p-0 text-slate-500 ' +
  'transition-[background-color,transform,color] duration-150 ' +
  'hover:bg-white hover:text-slate-800 active:scale-95 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ' +
  'dark:text-zinc-300 dark:hover:bg-white/[0.08] dark:hover:text-white';

function RailHeader({
  railLabel,
  headerIcon,
  hideLabel,
  onHide,
  collapseIcon: CollapseIcon,
  tooltipSide,
  search,
}: {
  railLabel: string;
  headerIcon: ReactNode;
  hideLabel: string;
  onHide: () => void;
  collapseIcon: typeof PanelLeftClose;
  tooltipSide: 'left' | 'right';
  search: ReactNode;
}) {
  return (
    <div className="relative shrink-0 border-b border-slate-200/60 px-3 pb-3 pt-3.5 dark:border-white/[0.08]">
      <div aria-hidden className={cn(trayAuroraWash, 'opacity-95')} />
      <div className="relative z-10 mb-2.5 flex items-center gap-2">
        <span className={cn(trayIconWell, 'h-7 w-7')} aria-hidden>
          <span className="flex h-3.5 w-3.5 items-center justify-center [&>svg]:h-3.5 [&>svg]:w-3.5">
            {headerIcon}
          </span>
        </span>
        <p className="min-w-0 flex-1 font-pitch-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-600 dark:text-zinc-400">
          <span className="truncate">{railLabel}</span>
        </p>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={trayGhostBtn}
              aria-label={hideLabel}
              aria-expanded={true}
              onClick={onHide}
            >
              <CollapseIcon className="h-3.5 w-3.5" aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent side={tooltipSide}>{hideLabel}</TooltipContent>
        </Tooltip>
      </div>
      <div className="relative z-10">{search}</div>
    </div>
  );
}

export function FloatingSidebar({
  collapsed,
  onCollapsedChange,
  rtl = false,
  railLabel,
  hideLabel,
  showLabel,
  headerIcon,
  collapsedIcon,
  collapsedTitle,
  search,
  children,
  collapsedChildren,
  className,
  expandedClassName,
  collapsedClassName,
  overlayBelowLg = true,
  overlayFullWidth = true,
  overlayContentClassName,
}: FloatingSidebarProps) {
  const [mounted, setMounted] = useState(false);
  /** After entering overlay mode, wait one frame before sheets may open (avoids flash). */
  const [sheetArmed, setSheetArmed] = useState(false);
  const isLgUp = useMediaQuery(breakpoints.lg, true);
  const useOverlay = overlayBelowLg && mounted && !isLgUp;
  const tooltipSide = rtl ? 'left' : 'right';
  const sheetSide = rtl ? 'right' : 'left';
  const CollapseIcon = collapsed
    ? rtl
      ? PanelRightOpen
      : PanelLeftOpen
    : rtl
      ? PanelRightClose
      : PanelLeftClose;

  useEffect(() => {
    setMounted(true);
  }, []);

  // Entering overlay: collapse any desktop-expanded rail and arm the sheet next frame.
  useEffect(() => {
    if (!useOverlay) {
      setSheetArmed(false);
      return;
    }
    setSheetArmed(false);
    onCollapsedChange(true);
    const id = window.requestAnimationFrame(() => setSheetArmed(true));
    return () => window.cancelAnimationFrame(id);
     
  }, [useOverlay]);

  const sheetOpen = useOverlay && sheetArmed && !collapsed;

  /** Narrow viewports: floating trigger + Sheet for the rail body. */
  if (useOverlay) {
    return (
      <TooltipProvider delayDuration={180} skipDelayDuration={60}>
        <div className={cn('w-full shrink-0', className)}>
          <button
            type="button"
            onClick={() => onCollapsedChange(!collapsed)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? showLabel : hideLabel}
            className={cn(
              'group relative flex w-full items-center gap-3 px-3 py-2.5 text-start',
              'transition-[transform,box-shadow] duration-200',
              'motion-safe:active:scale-[0.99]',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
              traySurface,
              collapsedClassName,
            )}
          >
            <div aria-hidden className={trayAuroraWash} />
            <span className={cn(railIconWell, 'relative z-10 h-8 w-8')}>
              <span className="flex h-3.5 w-3.5 items-center justify-center [&>svg]:h-3.5 [&>svg]:w-3.5">
                {collapsedIcon}
              </span>
            </span>
            <span className="relative z-10 min-w-0 flex-1">
              <span className="block font-pitch-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-zinc-400">
                {railLabel}
              </span>
              <span
                dir="auto"
                className="mt-0.5 block truncate text-xs font-semibold text-slate-800 dark:text-zinc-100"
              >
                {collapsedTitle}
              </span>
            </span>
            <span
              className={cn(
                'relative z-10 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                'text-slate-500 transition-colors duration-150',
                'group-hover:bg-white group-hover:text-slate-800',
                'dark:text-zinc-300 dark:group-hover:bg-white/[0.08] dark:group-hover:text-white',
              )}
            >
              <CollapseIcon className="h-4 w-4" aria-hidden />
            </span>
          </button>

          <Sheet open={sheetOpen} onOpenChange={(open) => onCollapsedChange(!open)}>
            <SheetContent
              side={sheetSide}
              className={cn(
                'flex flex-col gap-0 !p-0',
                'border-slate-200/70 bg-[#F7F8FA]/98 dark:border-white/[0.08] dark:bg-[#111113]/98',
                // RailHeader already exposes hide — drop the default Sheet X.
                '[&>button.absolute]:hidden',
                overlayFullWidth
                  ? '!inset-x-0 !inset-y-0 !h-dvh !w-full !max-w-none !rounded-none !border-0'
                  : 'w-[min(100vw-1rem,22rem)] max-w-[22rem] rounded-s-[1.75rem]',
                overlayContentClassName,
              )}
            >
              <SheetHeader className="sr-only">
                <SheetTitle>{railLabel}</SheetTitle>
                <SheetDescription>{showLabel}</SheetDescription>
              </SheetHeader>
              <RailHeader
                railLabel={railLabel}
                headerIcon={headerIcon}
                hideLabel={hideLabel}
                onHide={() => onCollapsedChange(true)}
                collapseIcon={CollapseIcon}
                tooltipSide={tooltipSide}
                search={search}
              />
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain touch-pan-y px-2 py-2 [scrollbar-gutter:stable]">
                {children}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </TooltipProvider>
    );
  }

  if (collapsed) {
    return (
      <TooltipProvider delayDuration={180} skipDelayDuration={60}>
        <aside
          className={cn(
            // Below lg: full-width horizontal bar (icon + label start, chevron end).
            // lg+: vertical rail beside content.
            'flex w-full shrink-0 flex-row items-center justify-between gap-2.5 self-stretch px-3 py-2',
            'lg:w-14 lg:flex-col lg:justify-start lg:self-start lg:px-2 lg:py-2.5',
            traySurface,
            collapsedClassName,
            className,
          )}
        >
          <div aria-hidden className={trayAuroraWash} />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className={cn(railGhostBtn, 'relative z-10 order-last lg:order-none')}
                aria-label={showLabel}
                aria-expanded={false}
                onClick={() => onCollapsedChange(false)}
              >
                {/* Horizontal bar: chevron points down (expand). Vertical rail: panel icon. */}
                <ChevronDown className="h-4 w-4 lg:hidden" aria-hidden />
                <CollapseIcon className="hidden h-4 w-4 lg:block" aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent side={tooltipSide}>{showLabel}</TooltipContent>
          </Tooltip>
          <div
            aria-hidden
            className="relative z-10 hidden h-5 w-px bg-slate-200/70 dark:bg-white/[0.12] lg:block lg:h-px lg:w-5"
          />
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="relative z-10 flex min-w-0 items-center gap-2.5 rounded-full text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                aria-label={collapsedTitle}
                onClick={() => onCollapsedChange(false)}
              >
                <span className={railIconWell}>
                  <span className="flex h-4 w-4 items-center justify-center [&>svg]:h-4 [&>svg]:w-4">
                    {collapsedIcon}
                  </span>
                </span>
                <span
                  dir="auto"
                  className="min-w-0 truncate text-xs font-semibold text-slate-800 dark:text-zinc-100 lg:hidden"
                >
                  {collapsedTitle}
                </span>
              </button>
            </TooltipTrigger>
            <TooltipContent side={tooltipSide}>{collapsedTitle}</TooltipContent>
          </Tooltip>
          {collapsedChildren ? (
            <div className="relative z-10 flex flex-row items-center gap-1 lg:flex-col">
              {collapsedChildren}
            </div>
          ) : null}
          <span className="sr-only">{railLabel}</span>
        </aside>
      </TooltipProvider>
    );
  }

  return (
    <TooltipProvider delayDuration={180} skipDelayDuration={60}>
      <aside
        className={cn(
          // grid + minmax(0,1fr): definite scrollport under max-height (flex+flex-1 often fails → trackpad scrolls the page)
          'grid w-[17.5rem] shrink-0 grid-rows-[auto_minmax(0,1fr)] self-start overflow-hidden',
          'max-h-[min(calc(100dvh-2rem),42rem)]',
          traySurface,
          expandedClassName,
          className,
        )}
      >
        <RailHeader
          railLabel={railLabel}
          headerIcon={headerIcon}
          hideLabel={hideLabel}
          onHide={() => onCollapsedChange(true)}
          collapseIcon={CollapseIcon}
          tooltipSide={tooltipSide}
          search={search}
        />
        <div className="min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y px-2 py-2 [scrollbar-gutter:stable]">
          {children}
        </div>
      </aside>
    </TooltipProvider>
  );
}
