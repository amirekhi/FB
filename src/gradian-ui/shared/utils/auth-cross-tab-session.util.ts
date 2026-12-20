'use client';

import { SESSION_STALE_MAX_AGE_MS } from '@/gradian-ui/shared/configs/session-config';

export const CROSS_TAB_SESSION_HINT_KEY = 'gradian:auth:session-hint' as const;

type CrossTabSessionHint = { v: 1; ts: number; userId?: string };

function readHint(): CrossTabSessionHint | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CROSS_TAB_SESSION_HINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CrossTabSessionHint>;
    if (parsed?.v !== 1 || typeof parsed.ts !== 'number') return null;
    return parsed as CrossTabSessionHint;
  } catch {
    return null;
  }
}

export function publishCrossTabSessionHint(meta?: { userId?: string }): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: CrossTabSessionHint = {
      v: 1,
      ts: Date.now(),
      ...(meta?.userId ? { userId: meta.userId } : {}),
    };
    localStorage.setItem(CROSS_TAB_SESSION_HINT_KEY, JSON.stringify(payload));
  } catch {
    // ignore quota errors
  }
}

export function clearCrossTabSessionHint(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(CROSS_TAB_SESSION_HINT_KEY);
  } catch {
    // ignore
  }
}

export function getCrossTabSessionHintAgeMs(now: number = Date.now()): number | null {
  const hint = readHint();
  if (!hint) return null;
  const age = now - hint.ts;
  if (age < 0 || age > SESSION_STALE_MAX_AGE_MS) return null;
  return age;
}

export function getCrossTabSessionHintUserId(): string | undefined {
  const hint = readHint();
  if (!hint?.userId) return undefined;
  return hint.userId;
}

/**
 * True when another tab still has a non-stale session hint (within
 * SESSION_STALE_MAX_AGE_MS). Used to defer blocking AuthGuard chrome — not to
 * skip background refresh. SESSION_DEFER_REFRESH_MS remains for revalidate TTL.
 */
export function shouldDeferFromCrossTabHint(now: number = Date.now()): boolean {
  const age = getCrossTabSessionHintAgeMs(now);
  return age !== null;
}
