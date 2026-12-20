'use client';

type RouterNavigateOptions = { scroll?: boolean };

/** Hard navigation if App Router push does not update the URL within this window. */
export const ROUTER_NAVIGATION_FALLBACK_MS = 2_000;

type NavigationListener = (generation: number) => void;

let navigationGeneration = 0;
let pendingNavigationClaim: ((generation: number) => void) | null = null;
const navigationListeners = new Set<NavigationListener>();
let pendingPushTimer: number | null = null;
let pendingFallbackTimer: number | null = null;

function clearPendingNavigationTimers(): void {
  if (typeof window === 'undefined') {
    pendingPushTimer = null;
    pendingFallbackTimer = null;
    return;
  }
  if (pendingPushTimer != null) {
    window.clearTimeout(pendingPushTimer);
    pendingPushTimer = null;
  }
  if (pendingFallbackTimer != null) {
    window.clearTimeout(pendingFallbackTimer);
    pendingFallbackTimer = null;
  }
}

/**
 * Register the component that is about to start a navigation so it can keep its
 * busy state when listeners are told the previous navigation was cancelled.
 * Consumed by the next {@link cancelInFlightClientNavigation}.
 */
export function claimNextClientNavigation(claim: (generation: number) => void): void {
  pendingNavigationClaim = claim;
}

/** Drop any deferred push / hard-assign from an older click and notify listeners. */
export function cancelInFlightClientNavigation(): number {
  navigationGeneration += 1;
  clearPendingNavigationTimers();
  const generation = navigationGeneration;
  const claim = pendingNavigationClaim;
  pendingNavigationClaim = null;
  claim?.(generation);
  for (const listener of navigationListeners) {
    listener(generation);
  }
  return generation;
}

export function subscribeClientNavigation(listener: NavigationListener): () => void {
  navigationListeners.add(listener);
  return () => {
    navigationListeners.delete(listener);
  };
}

/** Clears module timers between unit tests. */
export function resetInFlightClientNavigationForTests(): void {
  navigationGeneration = 0;
  pendingNavigationClaim = null;
  clearPendingNavigationTimers();
}

function normalizePathname(pathname: string): string {
  const trimmed = pathname.trim() || '/';
  if (trimmed.length > 1 && trimmed.endsWith('/')) {
    return trimmed.slice(0, -1);
  }
  return trimmed;
}

function normalizePath(href: string): string {
  if (typeof window === 'undefined') return href;
  try {
    const url = new URL(href, window.location.origin);
    return `${normalizePathname(url.pathname)}${url.search}${url.hash}`;
  } catch {
    return href;
  }
}

/** Full client URL path used for sidebar navigation completion checks. */
export function getCurrentNavigationPath(): string {
  if (typeof window === 'undefined') return '';
  return `${normalizePathname(window.location.pathname)}${window.location.search}${window.location.hash}`;
}

export function isSameNavigationTarget(href: string): boolean {
  if (typeof window === 'undefined') return false;
  return normalizePath(href) === getCurrentNavigationPath();
}

function deferRouterAction(run: () => void | Promise<void>): void {
  if (typeof window === 'undefined') return;
  window.setTimeout(() => {
    try {
      const out = run();
      if (out != null && typeof (out as Promise<void>).catch === 'function') {
        void (out as Promise<void>).catch(() => {});
      }
    } catch {
      // Sync failure during HMR / router teardown — ignore
    }
  }, 0);
}

/**
 * Run App Router actions on the next macrotask so they do not collide with Turbopack HMR /
 * App Router initialization ("Router action dispatched before initialization").
 */
export function safeRouterRefresh(router: { refresh: () => void | Promise<void> }): void {
  deferRouterAction(() => router.refresh());
}

export function safeRouterReplace(
  router: { replace: (href: string, options?: RouterNavigateOptions) => void },
  href: string,
  options?: RouterNavigateOptions,
): void {
  if (isSameNavigationTarget(href)) return;
  deferRouterAction(() => router.replace(href, options));
}

export function safeRouterPush(
  router: { push: (href: string, options?: RouterNavigateOptions) => void },
  href: string,
  options?: RouterNavigateOptions,
): void {
  navigateWithRouterFallback(router, href, options);
}

/**
 * App Router push with a hard `location.assign` fallback when the URL does not change
 * (HMR races, replaceState desync, or silent router failures).
 */
export function navigateWithRouterFallback(
  router: { push: (href: string, options?: RouterNavigateOptions) => void },
  href: string,
  options?: RouterNavigateOptions,
): void {
  if (typeof window === 'undefined') {
    pendingNavigationClaim = null;
    return;
  }
  if (isSameNavigationTarget(href)) {
    pendingNavigationClaim = null;
    return;
  }

  const generation = cancelInFlightClientNavigation();
  const targetPath = normalizePath(href);
  const startPath = getCurrentNavigationPath();

  pendingPushTimer = window.setTimeout(() => {
    pendingPushTimer = null;
    if (generation !== navigationGeneration) return;
    try {
      router.push(href, { scroll: true, ...options });
    } catch {
      if (generation !== navigationGeneration) return;
      window.location.assign(href);
    }
  }, 0);

  pendingFallbackTimer = window.setTimeout(() => {
    pendingFallbackTimer = null;
    if (generation !== navigationGeneration) return;
    const now = getCurrentNavigationPath();
    if (now === targetPath) return;
    if (now !== startPath) return;
    window.location.assign(href);
  }, ROUTER_NAVIGATION_FALLBACK_MS);
}
