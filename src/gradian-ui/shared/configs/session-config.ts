/**
 * Central session timing configuration.
 * Override via env when set (client reads NEXT_PUBLIC_* at build time).
 */

const MS_PER_MINUTE = 60 * 1000;

function readPositiveIntMs(
  publicEnvKey: string,
  serverEnvKey: string,
  fallbackMs: number,
): number {
  if (typeof process === 'undefined') return fallbackMs;
  const raw =
    process.env[publicEnvKey as keyof NodeJS.ProcessEnv] ??
    process.env[serverEnvKey as keyof NodeJS.ProcessEnv];
  if (raw === undefined || raw === null) return fallbackMs;
  const trimmed = String(raw).trim();
  if (!trimmed) return fallbackMs;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallbackMs;
  return Math.floor(parsed);
}

/** Idle logout threshold — enforced when tab is hidden (`shouldEnforceIdleLogout`). */
export const IDLE_TIMEOUT_MS = readPositiveIntMs(
  'NEXT_PUBLIC_IDLE_TIMEOUT_MS',
  'IDLE_TIMEOUT_MS',
  15 * MS_PER_MINUTE,
);

/** Refresh access token this many ms before JWT exp (proactive client refresh). */
export const PROACTIVE_REFRESH_LEAD_MS = readPositiveIntMs(
  'NEXT_PUBLIC_PROACTIVE_REFRESH_LEAD_MS',
  'PROACTIVE_REFRESH_LEAD_MS',
  60 * 1000,
);

/** Hard refresh (F5): defer upfront refresh probe when session was recently bootstrapped. */
export const SESSION_DEFER_REFRESH_MS = readPositiveIntMs(
  'NEXT_PUBLIC_SESSION_DEFER_REFRESH_MS',
  'SESSION_DEFER_REFRESH_MS',
  30 * MS_PER_MINUTE,
);

/** Max age before sessionStorage / cross-tab hints are ignored. */
export const SESSION_STALE_MAX_AGE_MS = readPositiveIntMs(
  'NEXT_PUBLIC_SESSION_STALE_MAX_AGE_MS',
  'SESSION_STALE_MAX_AGE_MS',
  2 * 60 * MS_PER_MINUTE,
);

/** @deprecated Use IDLE_TIMEOUT_MS */
export const DEFAULT_IDLE_TIMEOUT_MS = IDLE_TIMEOUT_MS;

/** @deprecated Use SESSION_DEFER_REFRESH_MS */
export const SESSION_HARD_REFRESH_SKIP_MS = SESSION_DEFER_REFRESH_MS;
