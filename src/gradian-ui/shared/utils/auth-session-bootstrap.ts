'use client';

import { REQUIRE_LOGIN } from '@/gradian-ui/shared/configs/env-config';
import {
  SESSION_DEFER_REFRESH_MS,
  SESSION_STALE_MAX_AGE_MS,
} from '@/gradian-ui/shared/configs/session-config';
import {
  CROSS_TAB_SESSION_HINT_KEY,
  clearCrossTabSessionHint,
  getCrossTabSessionHintUserId,
  publishCrossTabSessionHint,
  shouldDeferFromCrossTabHint,
} from './auth-cross-tab-session.util';

const SESSION_VALIDATED_STORAGE_KEY = 'gradian-auth-session-validated';
const SESSION_VALIDATED_CHANGE_EVENT = 'gradian:auth:session-validated-change';
/** Armed only on real login / cross-tab login — not on AuthGuard optimistic marks. */
const POST_LOGIN_GRACE_STORAGE_KEY = 'gradian-auth-post-login-grace';

/** localStorage keys that may signal cross-tab auth session changes (not activity heartbeats). */
function isAuthSessionStorageKey(key: string | null): boolean {
  // `null` = Storage.clear() in another tab.
  return key === null || key === CROSS_TAB_SESSION_HINT_KEY || key === SESSION_VALIDATED_STORAGE_KEY;
}

export { SESSION_DEFER_REFRESH_MS, SESSION_STALE_MAX_AGE_MS };

/** @deprecated Use SESSION_DEFER_REFRESH_MS */
export const SESSION_HARD_REFRESH_SKIP_MS = SESSION_DEFER_REFRESH_MS;

let bootstrapPromise: Promise<void> | null = null;
let resolveBootstrap: (() => void) | null = null;
let authSessionValidated = false;
let bootstrapCompleted = false;

type StoredSessionValidated =
  | '1'
  | { v: 1; ts: number }
  | { v: 2; ts: number; userId?: string };

function dispatchSessionValidatedChange(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(SESSION_VALIDATED_CHANGE_EVENT));
}

function readValidatedRecordFromStorage(): StoredSessionValidated | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(SESSION_VALIDATED_STORAGE_KEY);
    if (!raw) return null;
    if (raw === '1') return '1';
    const parsed = JSON.parse(raw) as Partial<StoredSessionValidated>;
    if (parsed && typeof parsed === 'object' && (parsed as { v?: number }).v === 1 && typeof (parsed as { ts?: number }).ts === 'number') {
      return parsed as StoredSessionValidated;
    }
    if (parsed && typeof parsed === 'object' && (parsed as { v?: number }).v === 2 && typeof (parsed as { ts?: number }).ts === 'number') {
      return parsed as StoredSessionValidated;
    }
    return null;
  } catch {
    return null;
  }
}

function resolveValidatedTimestamp(rec: StoredSessionValidated): number {
  if (rec === '1') return Date.now();
  return rec.ts;
}

/**
 * True when a tab session hint is still within SESSION_STALE_MAX_AGE_MS.
 * Defer chrome for any non-stale hint (not only the shorter SESSION_DEFER_REFRESH_MS
 * revalidate window) so idle-but-logged-in hard reloads paint like post-login.
 */
function isNonStaleSessionBootstrap(now: number, ageMs: number | null): boolean {
  if (ageMs === null) return false;
  return ageMs >= 0 && ageMs < SESSION_STALE_MAX_AGE_MS && now - ageMs >= 0;
}

/** True after AuthGuard completed session bootstrap for this browser tab. */
export function hasAuthSessionValidated(): boolean {
  return authSessionValidated || getAuthSessionValidatedAgeMs() !== null;
}

export function getAuthSessionValidatedAgeMs(): number | null {
  if (typeof window === 'undefined') return null;
  const rec = readValidatedRecordFromStorage();
  if (!rec) return null;
  const ts = resolveValidatedTimestamp(rec);
  if (!Number.isFinite(ts) || ts <= 0) return null;
  const age = Date.now() - ts;
  if (age < 0) return null;
  if (age > SESSION_STALE_MAX_AGE_MS) return null;
  return age;
}

/**
 * Hard refresh (F5): defer blocking POST /refresh chrome when this tab or a
 * sibling tab still has a non-stale session hint (up to SESSION_STALE_MAX_AGE_MS).
 * Background refresh still reseeds the memory access token.
 */
export function shouldDeferAuthProbeOnHardRefresh(now: number = Date.now()): boolean {
  if (typeof window === 'undefined') return false;

  const tabAge = getAuthSessionValidatedAgeMs();
  if (isNonStaleSessionBootstrap(now, tabAge)) return true;

  return shouldDeferFromCrossTabHint(now);
}

/** @deprecated Use shouldDeferAuthProbeOnHardRefresh */
export const shouldSkipValidateOnHardRefresh = shouldDeferAuthProbeOnHardRefresh;

export function getStoredSessionUserId(): string | undefined {
  const rec = readValidatedRecordFromStorage();
  if (rec && rec !== '1' && rec.v === 2 && typeof rec.userId === 'string' && rec.userId.length > 0) {
    return rec.userId;
  }
  return getCrossTabSessionHintUserId();
}

export function markAuthSessionValidated(meta?: { userId?: string }): void {
  authSessionValidated = true;
  completeAuthSessionBootstrap();
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(
      SESSION_VALIDATED_STORAGE_KEY,
      JSON.stringify({
        v: 2,
        ts: Date.now(),
        ...(meta?.userId ? { userId: meta.userId } : {}),
      }),
    );
    publishCrossTabSessionHint(meta);
    dispatchSessionValidatedChange();
  } catch {
    // Ignore quota / private mode errors
  }
}

export function resetAuthSessionValidated(): void {
  authSessionValidated = false;
  bootstrapCompleted = false;
  clearBootstrapWatchdog();
  if (bootstrapPromise) {
    resolveBootstrap?.();
    resolveBootstrap = null;
    bootstrapPromise = null;
  }
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(SESSION_VALIDATED_STORAGE_KEY);
    sessionStorage.removeItem(POST_LOGIN_GRACE_STORAGE_KEY);
    clearCrossTabSessionHint();
    dispatchSessionValidatedChange();
  } catch {
    // Ignore
  }
}

export function subscribeAuthSessionValidated(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => callback();
  // Only auth session keys — `touchUserActivity()` writes `last_interaction` on every API
  // success; listening to all storage events caused a cross-tab /api/data/tenants storm.
  const storageHandler = (event: StorageEvent) => {
    if (!isAuthSessionStorageKey(event.key)) return;
    callback();
  };
  window.addEventListener(SESSION_VALIDATED_CHANGE_EVENT, handler);
  window.addEventListener('storage', storageHandler);
  return () => {
    window.removeEventListener(SESSION_VALIDATED_CHANGE_EVENT, handler);
    window.removeEventListener('storage', storageHandler);
  };
}

export function getAuthSessionValidatedSnapshot(): boolean {
  return hasAuthSessionValidated();
}

/** Grace window after login — avoid force-logout from refresh races on returnUrl. */
export const POST_LOGIN_AUTH_GRACE_MS = 15_000;

/**
 * Arm the post-login grace window. Call only from real login / cross-tab login —
 * never from AuthGuard deferred/probe optimistic `markAuthSessionValidated`.
 */
export function markPostLoginAuthGrace(now: number = Date.now()): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(POST_LOGIN_GRACE_STORAGE_KEY, String(now));
  } catch {
    // Ignore quota / private mode errors
  }
}

/**
 * True only shortly after a real login (see `markPostLoginAuthGrace`).
 * Optimistic AuthGuard session marks must not suppress 401 force-logout.
 */
function readPostLoginAuthGraceStartedAt(now: number = Date.now()): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(POST_LOGIN_GRACE_STORAGE_KEY);
    if (!raw) return null;
    const ts = Number(raw);
    if (!Number.isFinite(ts) || ts <= 0) return null;
    const age = now - ts;
    if (age < 0) return null;
    return ts;
  } catch {
    return null;
  }
}

/** Milliseconds until post-login grace ends; 0 when not in grace. */
export function getPostLoginAuthGraceRemainingMs(now: number = Date.now()): number {
  const startedAt = readPostLoginAuthGraceStartedAt(now);
  if (startedAt === null) return 0;
  const remaining = POST_LOGIN_AUTH_GRACE_MS - (now - startedAt);
  return remaining > 0 ? remaining : 0;
}

export function isWithinPostLoginAuthGrace(now: number = Date.now()): boolean {
  const startedAt = readPostLoginAuthGraceStartedAt(now);
  if (startedAt === null) return false;
  const age = now - startedAt;
  if (age >= POST_LOGIN_AUTH_GRACE_MS) {
    try {
      sessionStorage.removeItem(POST_LOGIN_GRACE_STORAGE_KEY);
    } catch {
      // Ignore
    }
    return false;
  }
  return true;
}

/**
 * Upper bound for waitForAuthSessionBootstrap. If AuthGuardProtected never mounts
 * (chunk load hang) or never calls completeAuthSessionBootstrap, API callers must
 * fail open — otherwise schemas / view-as stay on skeleton forever.
 */
export const AUTH_SESSION_BOOTSTRAP_WAIT_MS = 12_000;

let bootstrapWatchdogTimer: ReturnType<typeof setTimeout> | null = null;

function clearBootstrapWatchdog(): void {
  if (bootstrapWatchdogTimer == null) return;
  clearTimeout(bootstrapWatchdogTimer);
  bootstrapWatchdogTimer = null;
}

function armBootstrapWatchdog(): void {
  if (typeof window === 'undefined') return;
  if (bootstrapWatchdogTimer != null) return;
  bootstrapWatchdogTimer = setTimeout(() => {
    bootstrapWatchdogTimer = null;
    if (bootstrapCompleted || !bootstrapPromise) return;
    console.warn(
      `[AuthSessionBootstrap] Timed out after ${AUTH_SESSION_BOOTSTRAP_WAIT_MS}ms — completing so API calls are not blocked forever`,
    );
    completeAuthSessionBootstrap();
  }, AUTH_SESSION_BOOTSTRAP_WAIT_MS);
}

export function beginAuthSessionBootstrap(): void {
  if (typeof window === 'undefined' || !REQUIRE_LOGIN) return;
  if (bootstrapCompleted || hasAuthSessionValidated()) return;
  if (bootstrapPromise) return;
  bootstrapPromise = new Promise<void>((resolve) => {
    resolveBootstrap = resolve;
  });
  armBootstrapWatchdog();
}

export function completeAuthSessionBootstrap(): void {
  bootstrapCompleted = true;
  clearBootstrapWatchdog();
  resolveBootstrap?.();
  resolveBootstrap = null;
  bootstrapPromise = null;
}

export async function waitForAuthSessionBootstrap(): Promise<void> {
  if (typeof window === 'undefined' || !REQUIRE_LOGIN) return;
  if (bootstrapCompleted || hasAuthSessionValidated()) return;
  if (!bootstrapPromise) {
    beginAuthSessionBootstrap();
  }
  if (bootstrapPromise) {
    await bootstrapPromise;
  }
}
