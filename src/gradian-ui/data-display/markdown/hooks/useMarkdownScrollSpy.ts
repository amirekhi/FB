'use client';

import type React from 'react';
import { useState, useEffect, useRef } from 'react';
import { queryElementByHeadingId } from '../utils/query-element-by-heading-id.util';

export interface Heading {
  id: string;
  text: string;
  level: number;
}

export interface UseMarkdownScrollSpyOptions {
  /** When false, skip DOM observation (e.g. editor/raw mode or side nav owns scroll spy). */
  enabled?: boolean;
  /** Scope heading lookup to the preview article to avoid page-level collisions. */
  contentRootRef?: React.RefObject<HTMLElement | null>;
}

function resolveContentRoot(
  contentRootRef?: React.RefObject<HTMLElement | null>,
): HTMLElement | null {
  if (contentRootRef?.current) {
    return contentRootRef.current;
  }
  return document.querySelector<HTMLElement>('article.prose');
}

/**
 * Track which heading is active from scroll position and keep the URL hash in sync.
 * Disabled when preview headings are not mounted (editor mode) or side navigation handles it.
 */
export function useMarkdownScrollSpy(
  headings: Heading[],
  { enabled = true, contentRootRef }: UseMarkdownScrollSpyOptions = {},
) {
  const [activeHeadingId, setActiveHeadingId] = useState<string | undefined>();
  const isUpdatingHashRef = useRef(false);
  const activeHeadingIdRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    activeHeadingIdRef.current = activeHeadingId;
  }, [activeHeadingId]);

  useEffect(() => {
    if (!enabled) {
      setActiveHeadingId(undefined);
      return;
    }

    if (typeof window !== 'undefined') {
      const hash = window.location.hash.slice(1).trim();
      if (hash && headings.some((h) => h.id === hash)) {
        setActiveHeadingId(hash);
      }
    }
  }, [enabled, headings]);

  useEffect(() => {
    if (!enabled || headings.length === 0) return;

    let cleanup: (() => void) | null = null;
    let cancelled = false;

    const findHeadingElements = (): Array<{ id: string; element: HTMLElement }> => {
      const root = resolveContentRoot(contentRootRef);
      if (!root) return [];

      return headings
        .map(({ id }) => {
          if (!id?.trim()) return { id, element: null as HTMLElement | null };
          const element = queryElementByHeadingId(root, id);
          return { id, element };
        })
        .filter((item): item is { id: string; element: HTMLElement } => item.element !== null);
    };

    const trySetup = (attempt: number) => {
      if (cancelled) return;

      const headingElements = findHeadingElements();
      if (headingElements.length > 0) {
        cleanup = setupObserver(headingElements);
        return;
      }

      if (attempt < 6) {
        const delay = attempt === 0 ? 100 : 400;
        const timeoutId = setTimeout(() => trySetup(attempt + 1), delay);
        cleanup = () => clearTimeout(timeoutId);
      }
    };

    trySetup(0);

    function setupObserver(
      headingElements: Array<{ id: string; element: HTMLElement }>,
    ): () => void {
      if (headingElements.length === 0) return () => {};

      const headerOffset = 100;
      const threshold = headerOffset + 20;

      const findActiveHeading = (): string | undefined => {
        let activeId: string | undefined;
        let bestHeading: { id: string; element: HTMLElement } | null = null;
        let bestPosition = -Infinity;

        for (const { id, element } of headingElements) {
          const rect = element.getBoundingClientRect();
          const top = rect.top;

          if (top <= threshold && top > bestPosition) {
            bestPosition = top;
            bestHeading = { id, element };
          }
        }

        if (bestHeading) {
          activeId = bestHeading.id;
        } else if (headingElements.length > 0) {
          const firstHeading = headingElements[0];
          const firstTop = firstHeading.element.getBoundingClientRect().top;
          if (firstTop > threshold) {
            activeId = firstHeading.id;
          } else {
            activeId = headingElements[headingElements.length - 1].id;
          }
        }

        return activeId;
      };

      const updateActiveHeading = (id: string | undefined) => {
        const currentActiveId = activeHeadingIdRef.current;
        if (id && id.trim() && id !== currentActiveId) {
          setActiveHeadingId(id);

          if (!isUpdatingHashRef.current && window.location.hash.slice(1) !== id) {
            isUpdatingHashRef.current = true;
            window.history.replaceState(null, '', `#${id}`);
            setTimeout(() => {
              isUpdatingHashRef.current = false;
            }, 100);
          }
        } else if (!id && currentActiveId) {
          setActiveHeadingId(undefined);
        }
      };

      let scrollTimeout: ReturnType<typeof setTimeout>;
      const handleScroll = () => {
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {
          if (!isUpdatingHashRef.current) {
            updateActiveHeading(findActiveHeading());
          }
        }, 50);
      };

      const handleHashChange = () => {
        if (!isUpdatingHashRef.current) {
          const hash = window.location.hash.slice(1).trim();
          if (hash && headingElements.some((h) => h.id === hash)) {
            setActiveHeadingId(hash);
          } else if (!hash) {
            setActiveHeadingId(undefined);
          }
        }
      };

      const initialHash = window.location.hash.slice(1).trim();
      if (initialHash && headingElements.some((h) => h.id === initialHash)) {
        setActiveHeadingId(initialHash);
      } else {
        setTimeout(() => updateActiveHeading(findActiveHeading()), 100);
      }

      window.addEventListener('scroll', handleScroll, { passive: true });
      window.addEventListener('hashchange', handleHashChange);
      window.addEventListener('popstate', handleHashChange);

      return () => {
        clearTimeout(scrollTimeout);
        window.removeEventListener('scroll', handleScroll);
        window.removeEventListener('hashchange', handleHashChange);
        window.removeEventListener('popstate', handleHashChange);
      };
    }

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [headings, enabled, contentRootRef]);

  return enabled ? activeHeadingId : undefined;
}
