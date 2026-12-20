'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/gradian-ui/shared/utils';
import { Skeleton } from '@/components/ui/skeleton';
import dynamic from 'next/dynamic';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';
import { splitMarkdownFrontMatter } from '../utils/parse-yaml-front-matter';
import { queryElementByHeadingId } from '../utils/query-element-by-heading-id.util';
import 'markdown-navbar/dist/navbar.css';
import './markdown-navbar-theme.css';

const NAV_SKELETON_MIN_MS = 280;

function MarkdownNavSkeleton() {
  return (
    <div className="space-y-1.5 pt-1" aria-hidden>
      {[0.6, 0.85, 0.75, 0.9, 0.7, 0.8, 0.65].map((w, i) => (
        <Skeleton
          key={i}
          className="h-4 rounded"
          style={{ width: `${w * 100}%` }}
        />
      ))}
    </div>
  );
}

const MarkdownNavbarLib = dynamic<import('markdown-navbar').MarkdownNavbarProps>(
  () => import('markdown-navbar').then((mod) => mod.default),
  {
    ssr: false,
    loading: () => <MarkdownNavSkeleton />,
  }
);

const ACTIVE_ANCHOR_SELECTOR = '.markdown-navigation .title-anchor.active';

export interface MarkdownNavigationProps {
  /** Markdown source string – headings are parsed from this to build the nav (required when using markdown-navbar) */
  source: string;
  /** Offset in px from top when scrolling to a heading (e.g. for sticky header) */
  headingTopOffset?: number;
  /** Whether to show numbered prefixes (1., 1.1, etc.) */
  ordered?: boolean;
  /** Whether to auto-update URL hash on scroll */
  updateHashAuto?: boolean;
  /** Use heading text as hash instead of heading-0, heading-1 (requires unique heading text) */
  declarative?: boolean;
  /** Callback when a nav item is clicked */
  onNavItemClick?: (event: React.MouseEvent, element: HTMLElement, hashValue: string) => void;
  /** Callback when hash changes (e.g. on scroll) */
  onHashChange?: (newHash: string, oldHash: string) => void;
  /** Scope heading lookup + data-id assignment to this markdown article (avoids page-level h* collisions). */
  contentRootRef?: React.RefObject<HTMLElement | null>;
  className?: string;
}

const HEADER_OFFSET = 100;
const MAIN_SCROLL_CONTAINER_SELECTOR = '[data-scroll-container="main-content"]';

interface ParsedNavHeading {
  index: number;
  level: number;
  text: string;
}

/** Same heading extraction as markdown-navbar (for scoped data-id assignment). */
function parseMarkdownNavHeadings(source: string): ParsedNavHeading[] {
  const contentWithoutCode = source
    .replace(/^[^#]+\n/g, '')
    .replace(/(?:[^\n#]+)#+\s([^#\n]+)\n*/g, '')
    .replace(/^#\s[^#\n]*\n+/, '')
    .replace(/```[^`\n]*\n+[^```]+```\n+/g, '')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/\*\*?([^*\n]+)\*\*?/g, '$1')
    .replace(/__?([^_\n]+)__?/g, '$1')
    .trim();
  const pattOfTitle = /#+\s([^#\n]+)\n*/g;
  const matchResult = contentWithoutCode.match(pattOfTitle);
  if (!matchResult) return [];

  return matchResult.map((r, i) => {
    const levelMatch = r.match(/^#+/);
    const textMatch = r.match(/#+\s([^#\n]+)/);
    return {
      index: i,
      level: levelMatch?.[0]?.length ?? 1,
      text: (textMatch?.[1] ?? '').trim(),
    };
  });
}

/** Assign heading-N data-id within content root only (avoids global h* collisions on ai-builder pages). */
function assignHeadingDataIds(source: string, contentRoot: HTMLElement): void {
  const parsed = parseMarkdownNavHeadings(source);
  // Match by text+level like markdown-navbar — do NOT use parsed index into all h*.
  // parseMarkdownNavHeadings strips the leading `#` title (same as the library), so index
  // mapping would bind heading-0 to the document H1 and shift every section by one.
  const used = new Set<HTMLElement>();

  for (const item of parsed) {
    const candidates = contentRoot.querySelectorAll<HTMLElement>(`h${item.level}`);
    const match = Array.from(candidates).find((heading) => {
      if (used.has(heading)) return false;
      return heading.innerText.trim() === item.text;
    });
    if (!match) continue;

    used.add(match);
    const navId = `heading-${item.index}`;
    match.dataset.id = navId;
    // remark-slug ids differ from markdown-navbar hashes; mirror nav id for hash links.
    match.id = navId;
  }
}

function resolveMarkdownContentRoot(
  contentRootRef?: React.RefObject<HTMLElement | null>,
): HTMLElement | null {
  if (contentRootRef?.current) {
    return contentRootRef.current;
  }
  return document.querySelector<HTMLElement>('article.prose');
}

function findHeadingTarget(
  hashValue: string,
  contentRoot?: HTMLElement | null
): HTMLElement | null {
  const withHash = (hashValue.startsWith('#') ? hashValue.slice(1) : hashValue).trim();
  if (!withHash) return null;

  return queryElementByHeadingId(contentRoot ?? document, withHash);
}

/** Prefer app main-content scroll container; fall back to nearest scrollable ancestor or window. */
function getMarkdownScrollContainer(fromEl: HTMLElement): HTMLElement {
  let node: HTMLElement | null = fromEl.parentElement;
  while (node) {
    if (node.getAttribute('data-scroll-container') === 'main-content') return node;
    node = node.parentElement;
  }

  node = fromEl.parentElement;
  while (node) {
    const style = getComputedStyle(node);
    const overflowY = style.overflowY;
    const isScrollable =
      (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') &&
      node.scrollHeight > node.clientHeight;
    if (isScrollable) return node;
    node = node.parentElement;
  }

  return document.documentElement;
}

function isWindowScrollContainer(container: HTMLElement): boolean {
  return container === document.documentElement || container === document.body;
}

function scrollToHeading(
  hashValue: string,
  headerOffset: number,
  source: string,
  contentRoot?: HTMLElement | null,
  options?: { updateHash?: boolean; attempt?: number }
): void {
  const withHash = (hashValue.startsWith('#') ? hashValue.slice(1) : hashValue).trim();
  const attempt = options?.attempt ?? 0;

  if (!withHash) return;

  if (contentRoot) {
    assignHeadingDataIds(source, contentRoot);
  }

  const target = findHeadingTarget(hashValue, contentRoot);
  if (!target) {
    if (attempt < 8) {
      window.setTimeout(
        () =>
          scrollToHeading(hashValue, headerOffset, source, contentRoot, {
            updateHash: options?.updateHash,
            attempt: attempt + 1,
          }),
        80,
      );
    }
    return;
  }

  if (options?.updateHash !== false && withHash) {
    const nextUrl = `${window.location.pathname}${window.location.search}#${withHash}`;
    if (`#${withHash}` !== window.location.hash) {
      window.history.replaceState(null, '', nextUrl);
    }
  }

  const scrollContainer = getMarkdownScrollContainer(target);

  if (isWindowScrollContainer(scrollContainer)) {
    const rect = target.getBoundingClientRect();
    const absoluteTop = rect.top + window.scrollY;
    window.scrollTo({
      top: Math.max(0, absoluteTop - headerOffset),
      behavior: 'smooth',
    });
    return;
  }

  const containerRect = scrollContainer.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const nextTop =
    scrollContainer.scrollTop + (targetRect.top - containerRect.top) - headerOffset;
  scrollContainer.scrollTo({
    top: Math.max(0, nextTop),
    behavior: 'smooth',
  });
}

function resolveContentScrollContainer(): HTMLElement | null {
  const main = document.querySelector<HTMLElement>(MAIN_SCROLL_CONTAINER_SELECTOR);
  if (main) return main;
  return null;
}

const SCROLL_NAV_DEBOUNCE_MS = 120;
/** If the first heading's top is below this (px) from viewport top, consider it "not in view" and keep last active */
const FIRST_HEADING_IN_VIEW_TOP_THRESHOLD = 80;
/** Px below ref line (headingTopOffset) to still consider a heading "at top" for correct active detection */
const VIEWPORT_ACTIVE_TOP_THRESHOLD = 120;

function getHashFromNavAnchor(anchor: Element, container: HTMLElement): string {
  const anchors = container.querySelectorAll('.markdown-navigation .title-anchor');
  const index = Array.prototype.indexOf.call(anchors, anchor);
  if (index >= 0) return `heading-${index}`;
  const href = anchor.getAttribute('href') ?? '';
  return href.replace(/^#/, '');
}

/** Ensure exactly one nav item has `.active` (library + our patches can leave extras). */
function setActiveNavByHash(
  container: HTMLDivElement,
  hashValue: string,
  lastActiveHashRef?: React.MutableRefObject<string | null>,
): void {
  const withHash = (hashValue.startsWith('#') ? hashValue.slice(1) : hashValue).trim();
  if (!withHash) return;
  const anchors = container.querySelectorAll<HTMLElement>('.markdown-navigation .title-anchor');
  if (!anchors.length) return;

  const indexMatch = withHash.match(/^heading-(\d+)$/);
  const target =
    indexMatch != null
      ? anchors[Number(indexMatch[1])] ?? null
      : Array.from(anchors).find((a) => getHashFromNavAnchor(a, container) === withHash) ?? null;

  anchors.forEach((a) => a.classList.remove('active'));
  if (!target) return;
  target.classList.add('active');
  if (lastActiveHashRef) lastActiveHashRef.current = withHash;
}

/** Scroll the currently active nav item into view within the nav sidebar (runs after library updates .active) */
function scrollActiveNavIntoView(
  navScrollRef: React.RefObject<HTMLDivElement | null>,
  containerRef: React.RefObject<HTMLDivElement | null>
): void {
  const navScroll = navScrollRef.current;
  const container = containerRef.current;
  if (!navScroll || !container) return;
  const active = container.querySelector<HTMLElement>(ACTIVE_ANCHOR_SELECTOR);
  if (!active) return;

  const navRect = navScroll.getBoundingClientRect();
  const activeRect = active.getBoundingClientRect();
  const padding = 8;

  if (activeRect.top < navRect.top + padding) {
    navScroll.scrollTop -= navRect.top + padding - activeRect.top;
  } else if (activeRect.bottom > navRect.bottom - padding) {
    navScroll.scrollTop += activeRect.bottom - navRect.bottom + padding;
  }
}

/** True if the first heading element is within the viewport (user has actually scrolled to it). */
function isFirstHeadingInView(
  firstHeadingHash: string,
  headingTopOffset: number,
  contentRoot?: HTMLElement | null
): boolean {
  const el = findHeadingTarget(firstHeadingHash, contentRoot);
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.top <= headingTopOffset + FIRST_HEADING_IN_VIEW_TOP_THRESHOLD && r.bottom >= 0;
}

/**
 * When the library sets active to the first item but the first heading isn't in view, re-apply
 * .active to the last active item. Called from MutationObserver so we run immediately after every
 * library re-render that sets first as active (library re-renders on every scroll).
 */
function applyKeepLastActive(
  container: HTMLDivElement,
  headingTopOffset: number,
  lastActiveHashRef: React.MutableRefObject<string | null>,
  contentRoot?: HTMLElement | null
): void {
  const anchors = container.querySelectorAll<HTMLElement>('.markdown-navigation .title-anchor');
  const firstAnchor = anchors[0];
  if (!firstAnchor) return;

  const activeEl = container.querySelector<HTMLElement>(ACTIVE_ANCHOR_SELECTOR);
  if (!activeEl || activeEl !== firstAnchor) return;

  const firstHeadingHash = getHashFromNavAnchor(firstAnchor, container);
  const lastActive = lastActiveHashRef.current;
  if (!lastActive || lastActive === firstHeadingHash) return;
  if (isFirstHeadingInView(firstHeadingHash, headingTopOffset, contentRoot)) return;

  firstAnchor.classList.remove('active');
  const lastIndex = lastActive.match(/^heading-(\d+)$/)?.[1];
  const lastAnchor =
    lastIndex != null ? anchors[Number(lastIndex)] : null;
  if (lastAnchor) {
    anchors.forEach((a) => a.classList.remove('active'));
    lastAnchor.classList.add('active');
  }
}

/**
 * Pick the single heading that should be active from viewport position.
 * Between headings (gap above the next title), keep the previous section — never leave a range of actives.
 */
function getCorrectActiveHeadingHash(
  container: HTMLDivElement,
  headingTopOffset: number,
  contentRoot?: HTMLElement | null,
  fallbackHash?: string | null,
): string | null {
  const anchors = container.querySelectorAll<HTMLElement>('.markdown-navigation .title-anchor');
  const refLine = headingTopOffset + VIEWPORT_ACTIVE_TOP_THRESHOLD;
  let lastHash: string | null = null;
  for (let i = 0; i < anchors.length; i++) {
    const hash = getHashFromNavAnchor(anchors[i], container);
    if (!hash) continue;
    const el = findHeadingTarget(hash, contentRoot);
    if (!el) continue;
    const top = el.getBoundingClientRect().top;
    if (top <= refLine) lastHash = hash;
    else break;
  }
  // Above first heading / in a gap where none crossed the line yet → keep previous section.
  return lastHash ?? fallbackHash ?? null;
}

/**
 * Force exactly one violet (active) nav item. Clears every `.active` first so a range of
 * headings cannot stay highlighted between sections.
 */
function applyCorrectActiveByViewport(
  container: HTMLDivElement,
  headingTopOffset: number,
  lastActiveHashRef: React.MutableRefObject<string | null>,
  contentRoot?: HTMLElement | null
): void {
  const correctHash = getCorrectActiveHeadingHash(
    container,
    headingTopOffset,
    contentRoot,
    lastActiveHashRef.current,
  );
  if (!correctHash) {
    container
      .querySelectorAll<HTMLElement>('.markdown-navigation .title-anchor.active')
      .forEach((a) => a.classList.remove('active'));
    return;
  }

  const actives = container.querySelectorAll<HTMLElement>(ACTIVE_ANCHOR_SELECTOR);
  const only =
    actives.length === 1 ? getHashFromNavAnchor(actives[0], container) : null;
  if (only === correctHash) {
    lastActiveHashRef.current = correctHash;
    return;
  }
  setActiveNavByHash(container, correctHash, lastActiveHashRef);
}

export function MarkdownNavigation({
  source,
  headingTopOffset = HEADER_OFFSET,
  ordered = false,
  updateHashAuto = true,
  declarative = false,
  onNavItemClick,
  onHashChange,
  contentRootRef,
  className,
}: MarkdownNavigationProps) {
  const trimmed = typeof source === 'string' ? source.trim() : '';
  const navSource = useMemo(() => splitMarkdownFrontMatter(trimmed).body, [trimmed]);
  const hasHeadings = /^#+\s/m.test(navSource);
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const navScrollRef = useRef<HTMLDivElement>(null);
  const navContainerRef = useRef<HTMLDivElement>(null);
  const scrollNavTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastActiveHashRef = useRef<string | null>(null);
  const headingTopOffsetRef = useRef(headingTopOffset);
  const [skeletonDone, setSkeletonDone] = useState(false);

  useEffect(() => {
    headingTopOffsetRef.current = headingTopOffset;
  }, [headingTopOffset]);

  // Assign data-id on headings inside the markdown article (library uses document-wide h* queries).
  useEffect(() => {
    if (!navSource || !skeletonDone) return;

    const run = () => {
      const root = resolveMarkdownContentRoot(contentRootRef);
      if (!root) return;
      assignHeadingDataIds(navSource, root);
    };
    run();
    const t = setTimeout(run, 500);
    const t2 = setTimeout(run, 1200);
    return () => {
      clearTimeout(t);
      clearTimeout(t2);
    };
  }, [navSource, contentRootRef, skeletonDone]);

  // Scroll to hash on initial load / direct link (e.g. #heading-6).
  useEffect(() => {
    if (!navSource || !skeletonDone || typeof window === 'undefined') return;
    const hash = window.location.hash.slice(1);
    if (!hash) return;

    const t = setTimeout(() => {
      scrollToHeading(
        hash,
        headingTopOffset,
        navSource,
        resolveMarkdownContentRoot(contentRootRef),
        { updateHash: false },
      );
      const container = navContainerRef.current;
      if (container) setActiveNavByHash(container, hash, lastActiveHashRef);
    }, 150);

    return () => clearTimeout(t);
  }, [navSource, skeletonDone, headingTopOffset, contentRootRef]);

  const handleNavItemClick = useCallback(
    (evt: React.MouseEvent, element: HTMLElement, hashValue: string) => {
      evt.preventDefault();
      onNavItemClick?.(evt, element, hashValue);
      scrollToHeading(
        hashValue,
        headingTopOffset,
        navSource,
        resolveMarkdownContentRoot(contentRootRef),
        { updateHash: true },
      );
      const container = navContainerRef.current;
      if (container) setActiveNavByHash(container, hashValue, lastActiveHashRef);
    },
    [headingTopOffset, onNavItemClick, navSource, contentRootRef]
  );

  const handleHashChange = useCallback(
    (newHash: string, oldHash: string) => {
      onHashChange?.(newHash, oldHash);
      if (scrollNavTimeoutRef.current) clearTimeout(scrollNavTimeoutRef.current);
      scrollNavTimeoutRef.current = setTimeout(() => {
        scrollNavTimeoutRef.current = null;
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const container = navContainerRef.current;
            if (!container) return;
            const activeEl = container.querySelector<HTMLElement>(ACTIVE_ANCHOR_SELECTOR);
            if (activeEl) {
              const hash = getHashFromNavAnchor(activeEl, container);
              if (hash) lastActiveHashRef.current = hash;
            }
            scrollActiveNavIntoView(navScrollRef, navContainerRef);
          });
        });
      }, SCROLL_NAV_DEBOUNCE_MS);
    },
    [onHashChange]
  );

  const runNavCorrections = useCallback(() => {
    const cont = navContainerRef.current;
    if (!cont) return;
    const offset = headingTopOffsetRef.current;
    const contentRoot = resolveMarkdownContentRoot(contentRootRef);
    // Always collapse to a single active item (library can leave a range highlighted).
    applyCorrectActiveByViewport(cont, offset, lastActiveHashRef, contentRoot);
    applyKeepLastActive(cont, offset, lastActiveHashRef, contentRoot);
  }, [contentRootRef]);

  // Correct active item by viewport on scroll. Use double rAF so we run after the library's
  // scroll handler and re-render (library overwrites our patch otherwise, e.g. gap 5.3→5.4 shows first).
  useEffect(() => {
    let rafId: number | null = null;
    const onScroll = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = requestAnimationFrame(() => {
          rafId = null;
          runNavCorrections();
        });
      });
    };

    const scrollContainer = resolveContentScrollContainer();
    const scrollTarget: HTMLElement | Window = scrollContainer ?? window;
    scrollTarget.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      scrollTarget.removeEventListener('scroll', onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [runNavCorrections]);

  // Re-apply viewport correction and "keep last active" whenever the library re-renders (class changes).
  // Run in rAF so we apply after the library's DOM update is complete.
  useEffect(() => {
    const container = navContainerRef.current;
    if (!container) return;
    const observer = new MutationObserver(() => {
      requestAnimationFrame(() => runNavCorrections());
    });
    observer.observe(container, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, [runNavCorrections]);

  useEffect(() => {
    return () => {
      if (scrollNavTimeoutRef.current) clearTimeout(scrollNavTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setSkeletonDone(true), NAV_SKELETON_MIN_MS);
    return () => clearTimeout(t);
  }, []);

  if (!trimmed || !hasHeadings) {
    return null;
  }

  const labelOnThisPage = getT(
    TRANSLATION_KEYS.MARKDOWN_NAV_ON_THIS_PAGE,
    language,
    defaultLang
  );

  return (
    <nav
      className={cn(
        'no-print sticky top-20 self-start flex max-h-[calc(100vh-5rem)] flex-col',
        className
      )}
      aria-label={labelOnThisPage}
    >
      <h3 className="shrink-0 text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3 px-4 pt-4 font-sans">
        {labelOnThisPage}
      </h3>
      <div
        ref={navScrollRef}
        className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 pb-4 scrollbar-thin"
      >
        <div
          ref={navContainerRef}
          className="gradian-markdown-nav relative ps-3 min-w-0 w-full"
          dir="auto"
        >
          {/* Vertical line connecting items */}
          <div className="absolute start-0 top-0 bottom-0 w-px bg-slate-200 dark:bg-slate-700 pointer-events-none" />
          {!skeletonDone ? (
            <MarkdownNavSkeleton />
          ) : (
            <MarkdownNavbarLib
              source={navSource}
              headingTopOffset={headingTopOffset}
              ordered={ordered}
              updateHashAuto={updateHashAuto}
              declarative={declarative}
              className="border-0"
              onNavItemClick={handleNavItemClick}
              onHashChange={handleHashChange}
            />
          )}
        </div>
      </div>
    </nav>
  );
}

MarkdownNavigation.displayName = 'MarkdownNavigation';
