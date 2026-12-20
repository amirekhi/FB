'use client';

import { useEffect, useState } from 'react';

/**
 * Becomes true after first paint settles into idle so shell chrome can mount without
 * competing with FCP/LCP for sockets, presence, and badge polls.
 * Waits two animation frames, then requestIdleCallback (or a short timeout fallback).
 */
export function useDeferredShellReady(timeoutMs = 3000): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let idleId: number | undefined;
    let timer: number | undefined;
    let raf2 = 0;

    const markReady = () => {
      if (!cancelled) setReady(true);
    };

    if (typeof window === 'undefined') {
      return;
    }

    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        if (typeof window.requestIdleCallback === 'function') {
          idleId = window.requestIdleCallback(markReady, { timeout: timeoutMs });
        } else {
          timer = window.setTimeout(markReady, Math.min(timeoutMs, 150));
        }
      });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      if (idleId != null && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
      if (timer != null) {
        window.clearTimeout(timer);
      }
    };
  }, [timeoutMs]);

  return ready;
}
