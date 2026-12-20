'use client';

import { useCallback, useLayoutEffect, useRef, useState } from 'react';

export interface UseFitHeightToDialogOptions {
  /** Space reserved below the measured element (add button, padding, footer). */
  bottomReserve?: number;
  /** Minimum table/body height in px. */
  minHeight?: number;
  /** Soft cap / fallback when remaining space cannot be measured. */
  fallbackMaxHeight?: number | string;
  /** Re-run measurement when this value changes (e.g. view mode). */
  observeKey?: string | number | boolean;
}

function isScrollableY(node: HTMLElement): boolean {
  const overflowY = getComputedStyle(node).overflowY;
  return (
    (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') &&
    node.clientHeight > 0
  );
}

function findScrollParent(start: HTMLElement, stopAt: HTMLElement | null): HTMLElement {
  let node: HTMLElement | null = start.parentElement;
  while (node && node !== stopAt) {
    if (isScrollableY(node)) {
      return node;
    }
    node = node.parentElement;
  }
  return stopAt ?? start;
}

function resolveCssLength(value: number | string, viewportHeight: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  const raw = String(value).trim();
  const pxMatch = /^(\d+(?:\.\d+)?)px$/i.exec(raw);
  if (pxMatch) return Number(pxMatch[1]);
  const vhMatch = /^(\d+(?:\.\d+)?)vh$/i.exec(raw);
  if (vhMatch) return (Number(vhMatch[1]) / 100) * viewportHeight;

  const minPxVh = /^min\(\s*(\d+(?:\.\d+)?)px\s*,\s*(\d+(?:\.\d+)?)vh\s*\)$/i.exec(raw);
  if (minPxVh) {
    return Math.min(Number(minPxVh[1]), (Number(minPxVh[2]) / 100) * viewportHeight);
  }
  const minVhPx = /^min\(\s*(\d+(?:\.\d+)?)vh\s*,\s*(\d+(?:\.\d+)?)px\s*\)$/i.exec(raw);
  if (minVhPx) {
    return Math.min((Number(minVhPx[1]) / 100) * viewportHeight, Number(minVhPx[2]));
  }
  return Math.min(280, viewportHeight * 0.4);
}

/**
 * Measures remaining vertical space from an element to the bottom of its dialog
 * (or viewport) and returns a dynamic maxHeight for nested scroll regions.
 * Result is always capped by `fallbackMaxHeight` so accordion tables stay compact.
 */
export function useFitHeightToDialog(options: UseFitHeightToDialogOptions = {}) {
  const {
    bottomReserve = 72,
    minHeight = 160,
    fallbackMaxHeight = 'min(280px, 40vh)',
    observeKey,
  } = options;

  const ref = useRef<HTMLDivElement | null>(null);
  const [maxHeight, setMaxHeight] = useState<number | string>(fallbackMaxHeight);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;

    const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
    const fallbackPx = resolveCssLength(fallbackMaxHeight, viewportHeight);
    const dialog = el.closest('[role="dialog"]') as HTMLElement | null;
    const scrollParent = dialog
      ? findScrollParent(el, dialog)
      : findScrollParent(el, document.documentElement);

    const top = el.getBoundingClientRect().top;
    const parentBottom = scrollParent.getBoundingClientRect().bottom;
    const dialogBottom = dialog?.getBoundingClientRect().bottom ?? parentBottom;

    const bottom = Math.min(viewportHeight, parentBottom, dialogBottom);
    const available = Math.floor(bottom - top - bottomReserve);

    if (!Number.isFinite(available) || available <= 0) {
      setMaxHeight(Math.max(minHeight, fallbackPx));
      return;
    }

    // Cap by fallback so nested accordion tables never dominate the form dialog.
    setMaxHeight(Math.max(minHeight, Math.min(available, fallbackPx)));
  }, [bottomReserve, fallbackMaxHeight, minHeight]);

  useLayoutEffect(() => {
    update();
    const raf = window.requestAnimationFrame(() => update());

    const el = ref.current;
    if (!el) {
      return () => window.cancelAnimationFrame(raf);
    }

    const dialog = el.closest('[role="dialog"]') as HTMLElement | null;
    const scrollParent = dialog ? findScrollParent(el, dialog) : null;

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => update()) : null;
    resizeObserver?.observe(el);
    if (dialog) resizeObserver?.observe(dialog);
    if (scrollParent && scrollParent !== dialog) resizeObserver?.observe(scrollParent);

    window.addEventListener('resize', update);
    scrollParent?.addEventListener('scroll', update, { passive: true });

    return () => {
      window.cancelAnimationFrame(raf);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', update);
      scrollParent?.removeEventListener('scroll', update);
    };
  }, [update, observeKey]);

  return { ref, maxHeight };
}
