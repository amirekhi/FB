'use client';

/** Minimal persist API used by skipHydration stores. */
export type ZustandPersistApi = {
  hasHydrated?: () => boolean;
  onFinishHydration?: (fn: () => void) => () => void;
  rehydrate?: () => void | Promise<void>;
};

/**
 * Wait until a Zustand persist store finishes rehydration.
 *
 * Stores with `skipHydration: true` never hydrate until `rehydrate()` is called.
 * Callers that only listen for `onFinishHydration` (without kicking rehydrate)
 * hang forever on routes that do not mount AuthGuardProtected.
 *
 * Subscribe first, then rehydrate, then re-check — avoids missing a finish that
 * races between the hasHydrated check and the listener.
 */
export async function waitForZustandPersistHydration(
  persist: ZustandPersistApi | undefined,
  timeoutMs = 3000,
): Promise<void> {
  if (typeof window === 'undefined') return;
  if (!persist?.hasHydrated) return;
  if (persist.hasHydrated()) return;

  const done = new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const unsub = persist.onFinishHydration?.(finish);
    // Already finished between the early return and subscribe.
    if (persist.hasHydrated?.()) {
      unsub?.();
      finish();
    }
  });

  void persist.rehydrate?.();

  await Promise.race([
    done,
    new Promise<void>((resolve) => {
      setTimeout(resolve, timeoutMs);
    }),
  ]);
}
