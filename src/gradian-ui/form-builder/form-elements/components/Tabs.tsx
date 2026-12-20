'use client';

import React from 'react';
import type { LucideIcon } from 'lucide-react';
import * as ScrollAreaPrimitive from '@radix-ui/react-scroll-area';
import { cn } from '@/lib/utils';
import {
  Tabs as BaseTabs,
  TabsList as BaseTabsList,
  TabsTrigger as BaseTabsTrigger,
  TabsContent as BaseTabsContent,
} from '@/components/ui/tabs';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, isRTL } from '@/gradian-ui/shared/utils/language-utils';

export type FormTabsProps = React.ComponentPropsWithoutRef<typeof BaseTabs>;

export interface FormTabsListProps extends React.ComponentPropsWithoutRef<typeof BaseTabsList> {
  /**
   * Optional class name applied to the outer scroll area root.
   */
  scrollAreaClassName?: string;
  /**
   * When true (default) shows the horizontal scrollbar.
   */
  showScrollBar?: boolean;
  /**
   * When false, renders the tab list without the horizontal ScrollArea wrapper
   * (needed for tall rich triggers with icon/description so height is not clipped).
   */
  withScrollArea?: boolean;
  /**
   * Text direction for the tab strip and scroll region. Defaults from active language (same rules as `@/components/ui/tabs` Root).
   */
  dir?: 'ltr' | 'rtl';
  /**
   * When true (default), the active tab trigger is scrolled into view inside the horizontal scroll strip.
   */
  scrollActiveTabIntoView?: boolean;
}

export interface FormTabsTriggerProps extends React.ComponentPropsWithoutRef<typeof BaseTabsTrigger> {
  /** Optional Lucide icon shown in a tile when present (with or without description). */
  icon?: LucideIcon;
  /** Optional secondary line under the label; enables the rich tab layout with icon. */
  description?: React.ReactNode;
}

interface HorizontalScrollAreaProps
  extends React.ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.Root> {
  children: React.ReactNode;
  showScrollBar?: boolean;
}

const HorizontalScrollArea = React.forwardRef<
  React.ElementRef<typeof ScrollAreaPrimitive.Viewport>,
  HorizontalScrollAreaProps
>(({ className, children, showScrollBar = true, dir, ...props }, ref) => {
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const [viewportEl, setViewportEl] = React.useState<HTMLDivElement | null>(null);

  const setViewportRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      setViewportEl(node);
      if (typeof ref === 'function') {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    },
    [ref],
  );

  // Map vertical mouse-wheel / trackpad to horizontal scroll when the tab strip overflows.
  // Listen on the root in capture so wheel over triggers still converts to scroll-x.
  // Use scrollBy (not clamped scrollLeft) so RTL viewports that use negative scrollLeft work.
  React.useEffect(() => {
    const rootEl = rootRef.current;
    const viewport = viewportEl;
    if (!rootEl || !viewport) return;

    const onWheel = (event: WheelEvent) => {
      if (!rootEl.contains(event.target as Node)) return;

      const content = viewport.firstElementChild as HTMLElement | null;
      const overflowAmount = Math.max(
        viewport.scrollWidth - viewport.clientWidth,
        content ? content.scrollWidth - viewport.clientWidth : 0,
      );
      if (overflowAmount <= 1) return;

      const absX = Math.abs(event.deltaX);
      const absY = Math.abs(event.deltaY);
      // Trackpads already send deltaX; mice send mostly deltaY — convert that to x.
      const delta = absX > absY ? event.deltaX : event.deltaY;
      if (delta === 0) return;

      const prev = viewport.scrollLeft;
      viewport.scrollBy({ left: delta });
      const moved = viewport.scrollLeft !== prev;

      // Absorb vertical wheel over an overflowing strip so the page does not jump.
      // Still preventDefault when we moved; at a hard edge allow page scroll only if
      // the gesture was already mostly horizontal (native) and we could not move.
      if (absY >= absX || moved) {
        event.preventDefault();
      }
      if (moved) {
        event.stopPropagation();
      }
    };

    rootEl.addEventListener('wheel', onWheel, { passive: false, capture: true });
    return () => rootEl.removeEventListener('wheel', onWheel, { capture: true });
  }, [viewportEl]);

  return (
    <ScrollAreaPrimitive.Root
      ref={rootRef}
      // `always` without a rendered scrollbar can collapse the viewport height to 0.
      type={showScrollBar ? 'always' : 'scroll'}
      dir={dir}
      className={cn(
        // min-w-0 keeps the strip from expanding the page; overflow needs a constrained width.
        'relative w-full min-w-0 max-w-full overflow-hidden',
        // Radix wraps children in display:table; force content width so tabs can overflow-x.
        '[&_[data-radix-scroll-area-viewport]>div]:!block [&_[data-radix-scroll-area-viewport]>div]:!w-max [&_[data-radix-scroll-area-viewport]>div]:!min-w-full',
        className,
      )}
      {...props}
    >
      <ScrollAreaPrimitive.Viewport
        ref={setViewportRef}
        dir={dir}
        className={cn(
          'w-full min-w-0 rounded-[inherit] !overflow-x-auto',
          // Reserve space for the horizontal thumb only when it is shown —
          // otherwise sticky tab strips get an empty dark band under the pill.
          showScrollBar ? 'pb-2' : 'pb-0',
        )}
      >
        {children}
      </ScrollAreaPrimitive.Viewport>
      {showScrollBar ? (
        <ScrollAreaPrimitive.Scrollbar
          orientation="horizontal"
          className="flex h-1 select-none touch-none flex-col border-t border-transparent bg-transparent px-1"
        >
          <ScrollAreaPrimitive.Thumb className="relative flex-1 rounded-full bg-slate-400/50 transition-colors hover:bg-slate-500/80" />
        </ScrollAreaPrimitive.Scrollbar>
      ) : null}
      <ScrollAreaPrimitive.Corner />
    </ScrollAreaPrimitive.Root>
  );
});
HorizontalScrollArea.displayName = 'HorizontalScrollArea';

const FormTabsList = React.forwardRef<React.ElementRef<typeof BaseTabsList>, FormTabsListProps>(
  (
    {
      className,
      scrollAreaClassName,
      showScrollBar = true,
      withScrollArea = true,
      dir: dirProp,
      scrollActiveTabIntoView = true,
      ...props
    },
    ref
  ) => {
    const language = useLanguageStore((s) => s.language);
    const dir = dirProp ?? (isRTL(language || getDefaultLanguage()) ? 'rtl' : 'ltr');

    const listRef = React.useRef<React.ElementRef<typeof BaseTabsList> | null>(null);

    const setListRef = React.useCallback(
      (node: React.ElementRef<typeof BaseTabsList> | null) => {
        listRef.current = node;
        if (typeof ref === 'function') {
          ref(node);
        } else if (ref) {
          ref.current = node;
        }
      },
      [ref]
    );

    React.useLayoutEffect(() => {
      if (!withScrollArea || !scrollActiveTabIntoView) return;
      const list = listRef.current;
      if (!list) return;

      let rafPending = false;
      const scrollActiveTrigger = () => {
        if (rafPending) return;
        rafPending = true;
        requestAnimationFrame(() => {
          rafPending = false;
          const listEl = listRef.current;
          if (!listEl) return;
          const active = listEl.querySelector<HTMLElement>(
            '[role="tab"][data-state="active"]'
          );
          if (!active) return;
          // Horizontal strip only — never scrollIntoView (that also yanks the page
          // vertically to the tab bar, e.g. dashboard `#overview` on open).
          const viewport = listEl.closest(
            '[data-radix-scroll-area-viewport]'
          ) as HTMLElement | null;
          if (!viewport) return;
          const activeLeft = active.offsetLeft;
          const activeRight = activeLeft + active.offsetWidth;
          const viewLeft = viewport.scrollLeft;
          const viewRight = viewLeft + viewport.clientWidth;
          if (activeLeft < viewLeft) {
            viewport.scrollLeft = activeLeft;
          } else if (activeRight > viewRight) {
            viewport.scrollLeft = activeRight - viewport.clientWidth;
          }
        });
      };

      scrollActiveTrigger();

      const observer = new MutationObserver(scrollActiveTrigger);
      observer.observe(list, {
        subtree: true,
        attributes: true,
        attributeFilter: ['data-state'],
      });

      return () => observer.disconnect();
    }, [withScrollArea, scrollActiveTabIntoView]);

    const list = (
      <BaseTabsList
        ref={setListRef}
        dir={dir}
        className={cn(
          // items-stretch + overflow-visible so rich (icon/title/description) triggers
          // are not vertically clipped by the default min-h track.
          // Aurora tray fill comes from BaseTabsList — do not re-flat the background here.
          'inline-flex min-h-10 w-max max-w-none flex-nowrap items-stretch justify-start gap-1.5 overflow-visible rounded-full p-1.5 md:gap-2 [&>*]:shrink-0',
          className
        )}
        {...props}
      />
    );

    if (!withScrollArea) {
      return list;
    }

    return (
      <HorizontalScrollArea
        dir={dir}
        className={cn(
          'w-full [&_[data-orientation=vertical]]:hidden',
          !showScrollBar && '[&_[data-orientation=horizontal]]:hidden',
          scrollAreaClassName
        )}
        showScrollBar={showScrollBar}
      >
        {list}
      </HorizontalScrollArea>
    );
  }
);
FormTabsList.displayName = 'FormTabsList';

const FormTabsTrigger = React.forwardRef<
  React.ElementRef<typeof BaseTabsTrigger>,
  FormTabsTriggerProps
>(({ className, icon: Icon, description, children, ...props }, ref) => {
  const rich = Boolean(Icon || description);

  if (!rich) {
    return (
      <BaseTabsTrigger
        ref={ref}
        className={cn(
          'rounded-full px-3.5 py-2 text-[13px] font-semibold tracking-wide data-[state=active]:rounded-full',
          className,
        )}
        {...props}
      >
        {children}
      </BaseTabsTrigger>
    );
  }

  // Skip base TabsTrigger chrome (justify-center / whitespace-nowrap) so icon +
  // title + description layout matches the rich SCM / builder tab strip.
  // Mobile: compact column (icon above label). sm+: icon + text row with hint.
  // Big-mode (icon + description): rounded-2xl keeps soft corners without full pills.
  return (
    <BaseTabsTrigger
      ref={ref}
      className={cn(
        'group inline-flex !h-auto !min-h-0 !flex-col !items-stretch !justify-start !gap-0 !overflow-visible !whitespace-normal rounded-2xl border border-transparent px-2 py-1.5 text-start sm:px-3 sm:py-2.5',
        'text-slate-500 transition-[color,background-color,box-shadow,border-color,transform] hover:bg-white/80 hover:text-slate-700',
        'dark:text-slate-400 dark:hover:bg-slate-950/70 dark:hover:text-slate-200',
        'data-[state=active]:border-violet-200/90 data-[state=active]:bg-white data-[state=active]:text-violet-700 data-[state=active]:shadow-md data-[state=active]:shadow-violet-500/10',
        'dark:data-[state=active]:border-violet-500/40 dark:data-[state=active]:bg-slate-950 dark:data-[state=active]:text-violet-200 dark:data-[state=active]:shadow-violet-950/40',
        className,
      )}
      {...props}
    >
      <span className="flex flex-col items-center gap-1 overflow-visible sm:flex-row sm:items-start sm:gap-2.5">
        {Icon ? (
          <span
            className={cn(
              'flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-slate-200/80 text-slate-500 transition-colors',
              'sm:mt-0.5 sm:h-9 sm:w-9 sm:rounded-xl',
              'dark:bg-slate-700/70 dark:text-slate-300',
              'group-data-[state=active]:bg-violet-100 group-data-[state=active]:text-violet-700 group-data-[state=active]:ring-1 group-data-[state=active]:ring-violet-200/80',
              'dark:group-data-[state=active]:bg-violet-500/20 dark:group-data-[state=active]:text-violet-200 dark:group-data-[state=active]:ring-violet-500/30',
            )}
            aria-hidden
          >
            <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </span>
        ) : null}
        <span className="min-w-0 w-full flex-1 overflow-visible text-center sm:pb-0.5 sm:pt-0.5 sm:text-start">
          {/*
            overflow-hidden + tight leading clips FA/AR descenders — use normal
            leading, bottom padding, and truncate (ellipsis) only on the x-axis.
          */}
          <span className="block truncate pb-px text-[11px] font-semibold leading-snug sm:text-sm sm:leading-relaxed">
            {children}
          </span>
          {description ? (
            <span className="mt-1 hidden text-pretty text-[11px] font-normal leading-relaxed text-slate-400 group-data-[state=active]:text-violet-600/80 dark:text-slate-500 dark:group-data-[state=active]:text-violet-300/80 sm:block">
              {description}
            </span>
          ) : null}
        </span>
      </span>
    </BaseTabsTrigger>
  );
});
FormTabsTrigger.displayName = 'FormTabsTrigger';

const FormTabsContent = React.forwardRef<
  React.ElementRef<typeof BaseTabsContent>,
  React.ComponentPropsWithoutRef<typeof BaseTabsContent>
>(({ className, ...props }, ref) => (
  <BaseTabsContent
    ref={ref}
    className={cn('mt-4 focus-visible:outline-none', className)}
    {...props}
  />
));
FormTabsContent.displayName = 'FormTabsContent';

const FormTabs = BaseTabs;

export { FormTabs, FormTabsList, FormTabsTrigger, FormTabsContent };
