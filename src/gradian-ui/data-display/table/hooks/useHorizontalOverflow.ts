'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Detects whether an element’s content overflows horizontally.
 * Used to avoid mounting an X-scrollport (and its empty track / pb gutter)
 * when the table already fits its container.
 */
export function useHorizontalOverflow<T extends HTMLElement = HTMLDivElement>(
  enabled = true,
) {
  const ref = useRef<T | null>(null);
  const [needsHorizontalScroll, setNeedsHorizontalScroll] = useState(false);

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    // +1px tolerance for subpixel / border rounding that otherwise leaves a
    // disabled empty scrollbar track.
    setNeedsHorizontalScroll(el.scrollWidth > el.clientWidth + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setNeedsHorizontalScroll(false);
      return;
    }

    const el = ref.current;
    if (!el) return;

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const child = el.firstElementChild;
    if (child) ro.observe(child);
    return () => ro.disconnect();
  }, [enabled, measure]);

  return { ref, needsHorizontalScroll, measure };
}
