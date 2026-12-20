'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

function usePrefersHover(): boolean {
  const [prefersHover, setPrefersHover] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const update = () => setPrefersHover(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return prefersHover;
}

export interface OverflowTooltipProps {
  /** Full text shown in the tooltip when the trigger is truncated. */
  text: string;
  children: React.ReactElement;
  side?: 'top' | 'right' | 'bottom' | 'left';
  contentClassName?: string;
}

/**
 * Shows a tooltip with the full `text` when the child is visually truncated (ellipsis).
 * Desktop: hover/focus. Touch devices: tap to toggle.
 */
export function OverflowTooltip({
  text,
  children,
  side = 'bottom',
  contentClassName,
}: OverflowTooltipProps) {
  const prefersHover = usePrefersHover();
  const [overflowing, setOverflowing] = useState(false);
  const [touchOpen, setTouchOpen] = useState(false);
  const measureRef = useRef<HTMLElement | null>(null);

  const checkOverflow = useCallback(() => {
    const el = measureRef.current;
    if (!el) return;
    // Ellipsis (single-line) or line-clamp (multi-line) both count as overflow.
    setOverflowing(
      el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
    );
  }, []);

  useEffect(() => {
    checkOverflow();
  }, [text, checkOverflow]);

  useEffect(() => {
    const el = measureRef.current;
    if (!el) return;
    const ro = new ResizeObserver(checkOverflow);
    ro.observe(el);
    window.addEventListener('resize', checkOverflow);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', checkOverflow);
    };
  }, [checkOverflow]);

  const childElement = children as React.ReactElement<React.HTMLAttributes<HTMLElement>> & {
    ref?: React.Ref<HTMLElement>;
  };
  const childRef = childElement.ref;
  const mergedRef = useCallback(
    (node: HTMLElement | null) => {
      measureRef.current = node;
      if (!childRef) return;
      if (typeof childRef === 'function') childRef(node);
      else (childRef as React.MutableRefObject<HTMLElement | null>).current = node;
    },
    [childRef],
  );
  const cloned = React.cloneElement(childElement, {
    ref: mergedRef,
    onClick: (event: React.MouseEvent<HTMLElement>) => {
      childElement.props.onClick?.(event);
      if (!prefersHover && overflowing) {
        event.preventDefault();
        setTouchOpen((open) => !open);
      }
    },
    tabIndex: overflowing ? 0 : childElement.props.tabIndex,
  } as React.HTMLAttributes<HTMLElement> & { ref?: React.Ref<HTMLElement> });

  if (!overflowing || !text.trim()) {
    return cloned;
  }

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip
        open={prefersHover ? undefined : touchOpen}
        onOpenChange={prefersHover ? undefined : setTouchOpen}
      >
        <TooltipTrigger asChild>{cloned}</TooltipTrigger>
        <TooltipContent side={side} className={cn('max-w-[min(90vw,32rem)]', contentClassName)}>
          <p className="break-words text-start" dir="auto">
            {text}
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
