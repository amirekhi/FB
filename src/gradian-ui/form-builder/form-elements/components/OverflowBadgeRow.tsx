'use client';

import React, { useLayoutEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/gradian-ui/shared/utils';
import { countVisibleOverflowItems } from '../utils/count-visible-overflow-items.util';

export interface OverflowBadgeRowProps {
  children: React.ReactNode;
  className?: string;
  /** Keep items at the end of the row (picker cards align badges to the end). */
  fromEnd?: boolean;
  moreAriaLabel?: string;
}

function stopRowEvent(event: React.SyntheticEvent) {
  event.stopPropagation();
}

/**
 * Single-line badge cluster. Items that do not fit collapse into a +N popover.
 */
export function OverflowBadgeRow({
  children,
  className,
  fromEnd = false,
  moreAriaLabel = 'Show more badges',
}: OverflowBadgeRowProps) {
  const items = React.Children.toArray(children).filter((child) => {
    if (child == null || typeof child === 'boolean') return false;
    return true;
  });
  const containerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(items.length);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const measure = measureRef.current;
    if (!container || !measure) return;

    const measureFit = () => {
      const available = container.clientWidth;
      const kids = Array.from(measure.children) as HTMLElement[];
      if (kids.length === 0) {
        setVisibleCount(0);
        return;
      }
      const moreEl = kids[kids.length - 1];
      const badgeEls = kids.slice(0, -1);
      const styles = getComputedStyle(measure);
      const gap = Number.parseFloat(styles.columnGap || styles.gap || '0') || 0;
      const moreWidth = moreEl.getBoundingClientRect().width;
      const widths = badgeEls.map((el) => el.getBoundingClientRect().width);
      setVisibleCount(countVisibleOverflowItems(widths, available, gap, moreWidth, fromEnd));
    };

    measureFit();
    const observer = new ResizeObserver(measureFit);
    observer.observe(container);
    observer.observe(measure);
    return () => observer.disconnect();
  }, [fromEnd, items.length]);

  if (items.length === 0) return null;

  const hiddenCount = Math.max(0, items.length - visibleCount);
  const visibleItems = fromEnd ? items.slice(items.length - visibleCount) : items.slice(0, visibleCount);
  const hiddenItems = fromEnd ? items.slice(0, items.length - visibleCount) : items.slice(visibleCount);

  return (
    <div className={cn('relative min-w-0', className)}>
      <div
        ref={containerRef}
        className="flex min-w-0 flex-nowrap items-center justify-end gap-1 overflow-hidden"
      >
        {visibleItems.map((item, index) => (
          <span
            key={`visible-badge-${index}`}
            className="inline-flex min-w-0 max-w-full shrink overflow-hidden"
          >
            {item}
          </span>
        ))}
        {hiddenCount > 0 ? (
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="inline-flex shrink-0"
                aria-label={moreAriaLabel}
                onClick={stopRowEvent}
                onPointerDown={stopRowEvent}
                onMouseDown={stopRowEvent}
              >
                <Badge
                  variant="outline"
                  className="h-auto whitespace-nowrap px-2 py-0 text-[11px] font-medium leading-relaxed"
                >
                  +{hiddenCount}
                </Badge>
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              side="bottom"
              className="w-auto max-w-xs p-2"
              onClick={stopRowEvent}
              onPointerDown={stopRowEvent}
            >
              <div className="flex max-h-48 flex-wrap content-start items-start gap-1 overflow-y-auto">
                {hiddenItems.map((item, index) => (
                  <span key={`hidden-badge-${index}`} className="inline-flex max-w-full">
                    {item}
                  </span>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        ) : null}
      </div>
      <div
        ref={measureRef}
        aria-hidden
        className="pointer-events-none invisible absolute start-0 top-0 flex h-auto w-max flex-nowrap items-center gap-1"
      >
        {items.map((item, index) => (
          <span key={`measure-badge-${index}`} className="inline-flex shrink-0">
            {item}
          </span>
        ))}
        <span className="inline-flex shrink-0">
          <Badge
            variant="outline"
            className="h-auto whitespace-nowrap px-2 py-0 text-[11px] font-medium leading-relaxed"
          >
            +99
          </Badge>
        </span>
      </div>
    </div>
  );
}
