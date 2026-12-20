'use client';

import type { JWTPayload } from '@/domains/auth/types';
import { getFingerprintCookie, DEVICE_FINGERPRINT_HEADER } from '@/domains/auth/utils/fingerprint-cookie.util';
import { DEFAULT_TENANT, DEMO_MODE } from '@/gradian-ui/shared/configs/env-config';
import { authTokenManager } from '@/gradian-ui/shared/utils/auth-token-manager';
import { decodeJwtPayloadUnsafe } from '@/gradian-ui/shared/utils/sync-user-from-token';

export type AuthCheckResult = {
  valid: boolean;
  /** Network/timeout/5xx — do not force logout; session may still be valid. */
  transientFailure?: boolean;
  /** Upstream or BFF returned 429 — callers must back off. */
  rateLimited?: boolean;
  payload?: JWTPayload;
  accessToken?: string;
};

/**
 * How long a *waiter* may block on the shared /refresh flight.
 * Aligns with BFF IdP timeout (~3s) plus Redis/cache headroom — does NOT abort the fetch.
 */
const AUTH_PROBE_WAITER_TIMEOUT_MS = 4_000;
/** @deprecated Prefer AUTH_PROBE_WAITER_TIMEOUT_MS — kept for call sites / tests. */
const AUTH_PROBE_TIMEOUT_MS = AUTH_PROBE_WAITER_TIMEOUT_MS;
const AUTH_PROBE_RETRY_DELAY_MS = 400;
const REFRESH_RACE_RETRY_DELAY_MS = 400;
/** Reuse a successful probe briefly so AuthGuard + api client do not hammer /refresh. */
const REFRESH_PROBE_SUCCESS_CACHE_MS = 8_000;
/** Client-side backoff after 429 on /api/auth/token/refresh. */
const REFRESH_RATE_LIMIT_COOLDOWN_MS = 60_000;
/** Max cold-load attempts when upstream returns 5xx / network errors after a settled flight. */
const AUTH_PROBE_TRANSIENT_ATTEMPTS = 3;

/** Single-flight refresh probe shared across AuthGuard, tab-sync, and recovery paths. */
let inFlightRefreshProbe: Promise<AuthCheckResult> | null = null;
let lastSuccessfulProbe: { result: AuthCheckResult; at: number; epoch: number } | null = null;
let refreshRateLimitedUntil = 0;
/** Bumped by test reset so a late `promise.then` cannot revive a cleared success cache. */
let probeEpoch = 0;

function parseAccessTokenFromRefreshBody(data: unknown): string | undefined {
  if (!data || typeof data !== 'object') return undefined;
  const record = data as Record<string, unknown>;
  const direct = record.accessToken;
  if (typeof direct === 'string' && direct.length > 0) return direct;
  const tokens = record.tokens;
  if (tokens && typeof tokens === 'object') {
    const nested = (tokens as Record<string, unknown>).accessToken;
    if (typeof nested === 'string' && nested.length > 0) return nested;
  }
  return undefined;
}

function buildResultFromAccessToken(accessToken: string): AuthCheckResult {
  authTokenManager.setAccessToken(accessToken);
  const payload = decodeJwtPayloadUnsafe(accessToken) ?? undefined;
  return {
    valid: true,
    accessToken,
    payload,
  };
}

function buildRefreshRequestHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const fingerprint = getFingerprintCookie();
  if (fingerprint) {
    headers[DEVICE_FINGERPRINT_HEADER] = fingerprint;
    headers['x-fingerprint'] = fingerprint;
  }
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname?.trim();
    if (hostname && hostname !== 'localhost' && hostname !== '127.0.0.1') {
      headers['X-Tenant-Domain'] = hostname;
    } else if (DEMO_MODE && DEFAULT_TENANT) {
      headers['X-Tenant-Domain'] = DEFAULT_TENANT;
    }
  }
  return headers;
}

async function fetchRefreshSessionOnce(): Promise<AuthCheckResult> {
  try {
    const refreshResponse = await fetch('/api/auth/token/refresh', {
      method: 'POST',
      credentials: 'include',
      headers: buildRefreshRequestHeaders(),
      body: JSON.stringify({}),
    });

    if (refreshResponse.ok) {
      const data = await refreshResponse.json().catch(() => null);
      const accessToken = parseAccessTokenFromRefreshBody(data);
      if (accessToken) {
        return buildResultFromAccessToken(accessToken);
      }
      // REQUIRE_LOGIN=false refresh can return 200 with no token — keep soft.
      // Otherwise a success body without accessToken is not a live session.
      return { valid: false, transientFailure: true };
    }

    // Missing/invalid refresh cookie used to return 400 and was misclassified as
    // transient, leaving persisted user-store chrome ("zombie login"). 400/401
    // from refresh are auth failures — force logout eligible.
    if (refreshResponse.status === 429) {
      refreshRateLimitedUntil = Date.now() + REFRESH_RATE_LIMIT_COOLDOWN_MS;
      return { valid: false, transientFailure: true, rateLimited: true };
    }

    if (refreshResponse.status >= 500) {
      return { valid: false, transientFailure: true };
    }

    return { valid: false };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return { valid: false, transientFailure: true };
    }
    return { valid: false, transientFailure: true };
  }
}

function getCachedSuccessfulProbe(): AuthCheckResult | null {
  if (!lastSuccessfulProbe) return null;
  if (lastSuccessfulProbe.epoch !== probeEpoch) {
    lastSuccessfulProbe = null;
    return null;
  }
  if (Date.now() - lastSuccessfulProbe.at > REFRESH_PROBE_SUCCESS_CACHE_MS) {
    lastSuccessfulProbe = null;
    return null;
  }
  return lastSuccessfulProbe.result;
}

function rememberSuccessfulProbe(result: AuthCheckResult, epoch: number = probeEpoch): void {
  if (epoch !== probeEpoch) return;
  if (result.valid && result.accessToken) {
    lastSuccessfulProbe = { result, at: Date.now(), epoch };
  }
}

function isRefreshRateLimited(): boolean {
  return Date.now() < refreshRateLimitedUntil;
}

/**
 * Wait on a shared flight without canceling it.
 * Caller AbortSignal and/or waiter timeout only abandon *waiting*.
 */
function waitForSharedProbe(
  shared: Promise<AuthCheckResult>,
  options?: { signal?: AbortSignal; timeoutMs?: number },
): Promise<AuthCheckResult> {
  const timeoutMs = options?.timeoutMs ?? AUTH_PROBE_WAITER_TIMEOUT_MS;
  const signal = options?.signal;

  if (signal?.aborted) {
    return Promise.resolve({ valid: false, transientFailure: true });
  }

  return new Promise<AuthCheckResult>((resolve) => {
    let settled = false;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const finish = (result: AuthCheckResult) => {
      if (settled) return;
      settled = true;
      if (timeoutId !== undefined) clearTimeout(timeoutId);
      signal?.removeEventListener('abort', onAbort);
      resolve(result);
    };

    const onAbort = () => finish({ valid: false, transientFailure: true });

    if (timeoutMs > 0) {
      timeoutId = setTimeout(onAbort, timeoutMs);
    }
    signal?.addEventListener('abort', onAbort, { once: true });
    void shared.then(finish, () => finish({ valid: false, transientFailure: true }));
  });
}

/**
 * Probe session via POST /api/auth/token/refresh (HttpOnly cookie only).
 * Deduplicates concurrent probes in the same tab and caches recent successes.
 *
 * The shared in-flight fetch is never aborted by waiter timeout or caller
 * AbortSignal — those only abandon *waiting* (avoids Strict Mode / remount /
 * 8s-timeout cancel storms that show as canceled `/refresh` in DevTools).
 */
export async function probeSessionViaRefresh(options?: {
  signal?: AbortSignal;
  bypassCache?: boolean;
  timeoutMs?: number;
}): Promise<AuthCheckResult> {
  if (isRefreshRateLimited()) {
    return { valid: false, transientFailure: true, rateLimited: true };
  }

  if (!options?.bypassCache) {
    const cached = getCachedSuccessfulProbe();
    if (cached) return cached;
  }

  if (options?.signal?.aborted) {
    return { valid: false, transientFailure: true };
  }

  const timeoutMs = options?.timeoutMs ?? AUTH_PROBE_TIMEOUT_MS;

  if (inFlightRefreshProbe) {
    return waitForSharedProbe(inFlightRefreshProbe, {
      signal: options?.signal,
      timeoutMs,
    });
  }

  const flightEpoch = probeEpoch;
  // Shared fetch has no client AbortSignal — BFF owns upstream timeouts.
  const promise = fetchRefreshSessionOnce();

  inFlightRefreshProbe = promise;

  try {
    const result = await waitForSharedProbe(promise, {
      signal: options?.signal,
      timeoutMs,
    });
    // Always remember a successful shared flight even if this waiter aborted early.
    void promise.then((sharedResult) => {
      rememberSuccessfulProbe(sharedResult, flightEpoch);
    });
    rememberSuccessfulProbe(result, flightEpoch);
    return result;
  } finally {
    if (inFlightRefreshProbe === promise) {
      // Keep the flight registered until the underlying fetch settles so late joiners
      // still dedupe instead of starting a second refresh.
      void promise.finally(() => {
        if (inFlightRefreshProbe === promise) {
          inFlightRefreshProbe = null;
        }
      });
    }
  }
}

/**
 * After a refresh 401, a coordinated server refresh may have just completed.
 * Retry once before treating the session as invalid.
 */
export async function retryRefreshSessionAfterRace(): Promise<AuthCheckResult> {
  if (inFlightRefreshProbe) {
    const inFlight = await inFlightRefreshProbe;
    if (inFlight.valid) return inFlight;
  }
  await new Promise((resolve) => setTimeout(resolve, REFRESH_RACE_RETRY_DELAY_MS));
  if (isRefreshRateLimited()) {
    return { valid: false, transientFailure: true, rateLimited: true };
  }
  return probeSessionViaRefresh({ bypassCache: true });
}

/**
 * Full session probe with timeout + retries on transient 5xx/network.
 * Used on cold load and background revalidation.
 *
 * Waiter timeouts join the existing shared flight instead of aborting it and
 * starting a new /refresh (which previously produced canceled×N in DevTools).
 */
export async function checkAuthViaRefreshAPI(): Promise<AuthCheckResult> {
  let sawTransientFailure = false;

  for (let attempt = 1; attempt <= AUTH_PROBE_TRANSIENT_ATTEMPTS; attempt += 1) {
    // Prefer joining an unsettled shared flight over starting a parallel refresh.
    if (inFlightRefreshProbe) {
      const joined = await inFlightRefreshProbe;
      if (joined.valid) return joined;
      if (joined.rateLimited) {
        return { valid: false, transientFailure: true, rateLimited: true };
      }
      if (joined.transientFailure) {
        sawTransientFailure = true;
      } else if (!joined.valid) {
        return retryRefreshSessionAfterRace();
      }
      // Settled transient — fall through to a new probe attempt below.
    }

    const result = await probeSessionViaRefresh({
      bypassCache: attempt > 1,
    });

    if (result.valid) return result;
    if (result.rateLimited || isRefreshRateLimited()) {
      return { valid: false, transientFailure: true, rateLimited: true };
    }
    if (result.transientFailure) {
      sawTransientFailure = true;
      // Waiter abandoned while shared flight still runs — await that flight once
      // instead of scheduling another client /refresh.
      if (inFlightRefreshProbe) {
        const joined = await inFlightRefreshProbe;
        if (joined.valid) return joined;
        if (joined.rateLimited) {
          return { valid: false, transientFailure: true, rateLimited: true };
        }
        if (!joined.valid && !joined.transientFailure) {
          return retryRefreshSessionAfterRace();
        }
      }
      if (attempt < AUTH_PROBE_TRANSIENT_ATTEMPTS) {
        await new Promise((r) => setTimeout(r, AUTH_PROBE_RETRY_DELAY_MS * attempt));
        continue;
      }
      break;
    }

    // Hard auth failure (400/401) — one race retry, then done.
    return retryRefreshSessionAfterRace();
  }

  if (sawTransientFailure) {
    return { valid: false, transientFailure: true };
  }

  return retryRefreshSessionAfterRace();
}

/** @deprecated Use probeSessionViaRefresh — alias for existing call sites during migration. */
export const seedSessionFromRefreshCookie = probeSessionViaRefresh;

export function shouldForceLogoutForAuthFailure(result: AuthCheckResult): boolean {
  return !result.valid && !result.transientFailure;
}

/** @internal Test-only: clears single-flight refresh probe between vitest cases. */
export function __resetRefreshProbeInFlightForTests(): void {
  probeEpoch += 1;
  inFlightRefreshProbe = null;
  lastSuccessfulProbe = null;
  refreshRateLimitedUntil = 0;
}

/** Lightweight session confirmation for cross-tab sync and migration helpers. */
export async function confirmSessionViaRefresh(): Promise<boolean> {
  const result = await probeSessionViaRefresh();
  return result.valid;
}
