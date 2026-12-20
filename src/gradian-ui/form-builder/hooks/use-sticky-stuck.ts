'use client';

import { useEffect, useRef, useState } from 'react';

function findScrollRoot(el: HTMLElement): Element | null {
  let node: HTMLElement | null = el.parentElement;
  while (node) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

/**
 * Detect when a sticky bar is pinned to the top of its scroll container.
 * Attach `stickyRef` to the sticky element itself (no preceding sentinel sibling —
 * those fight parent `space-y-*` / `gap-*` and open a large header gap).
 */
export function useStickyStuck() {
  const stickyRef = useRef<HTMLDivElement>(null);
  const [isStuck, setIsStuck] = useState(false);

  useEffect(() => {
    const el = stickyRef.current;
    if (!el) return;

    const root = findScrollRoot(el);
    if (!root) return;

    const update = () => {
      const rootTop = root.getBoundingClientRect().top;
      const elTop = el.getBoundingClientRect().top;
      setIsStuck(elTop <= rootTop + 1);
    };

    update();
    root.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      root.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return { stickyRef, isStuck };
}
