/**
 * Tracks user activity for idle-timeout logout.
 * DOM events, API traffic, and tab visibility should call touchUserActivity()
 * so background fetches (e.g. task inbox) do not leave a stale timestamp.
 */

import { IDLE_TIMEOUT_MS } from '@/gradian-ui/shared/configs/session-config';

export const LAST_INTERACTION_KEY = 'last_interaction';

/** @deprecated Use IDLE_TIMEOUT_MS from session-config */
export const DEFAULT_IDLE_TIMEOUT_MS = IDLE_TIMEOUT_MS;

/** In-memory timestamp; can desync from localStorage after HMR — always prefer the newer value. */
let lastActivityAtMemory: number | null = null;

export function getLastUserActivityTimestamp(): number | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(LAST_INTERACTION_KEY);
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function getEffectiveLastActivity(): number | null {
  const fromStorage = getLastUserActivityTimestamp();
  if (lastActivityAtMemory == null) return fromStorage;
  if (fromStorage == null) return lastActivityAtMemory;
  return Math.max(lastActivityAtMemory, fromStorage);
}

export function touchUserActivity(): void {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  lastActivityAtMemory = now;
  try {
    window.localStorage.setItem(LAST_INTERACTION_KEY, String(now));
  } catch {
    // ignore localStorage errors
  }
}

export function isUserIdleExceeded(thresholdMs: number = IDLE_TIMEOUT_MS): boolean {
  if (typeof window === 'undefined') return false;
  const last = getEffectiveLastActivity();
  if (!last) return false;
  return Date.now() - last > thresholdMs;
}

/**
 * Whether idle timeout should force logout.
 * Only when the tab is hidden — avoids logging out while the user is actively
 * viewing the app (e.g. switching task-inbox tabs) due to stale timestamps.
 */
export function shouldEnforceIdleLogout(thresholdMs: number = IDLE_TIMEOUT_MS): boolean {
  if (typeof window === 'undefined') return false;
  if (document.visibilityState === 'visible') {
    return false;
  }
  return isUserIdleExceeded(thresholdMs);
}

export function isApiActivityUrl(url: string): boolean {
  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.origin !== window.location.origin) return false;
    const path = parsed.pathname;
    return path.startsWith('/api/') && !path.startsWith('/api/auth/');
  } catch {
    return false;
  }
}
