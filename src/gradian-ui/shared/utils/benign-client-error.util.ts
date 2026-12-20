/**
 * Client-side rejections that are expected/noisy and should not paint the Next.js dev overlay.
 * Keep this module dependency-free so `instrumentation-client.ts` can import it at boot.
 */

/** React Query cache clear / remount cancels in-flight fetches with CancelledError. */
export function isBenignCancelledQueryError(reason: unknown): boolean {
  if (reason == null) return false;
  if (typeof reason === 'string') {
    return reason.includes('CancelledError');
  }
  if (typeof reason !== 'object') return false;
  const err = reason as {
    name?: string;
    message?: string;
    constructor?: { name?: string };
  };
  return (
    err.name === 'CancelledError' ||
    err.message === 'CancelledError' ||
    err.constructor?.name === 'CancelledError'
  );
}

/** Browser fetch() network/CSP failures (CDN or offline). */
export function isBrowserNetworkFetchError(reason: unknown): boolean {
  if (reason == null) return false;
  const message =
    typeof reason === 'string'
      ? reason
      : reason instanceof Error
        ? reason.message
        : typeof (reason as { message?: unknown }).message === 'string'
          ? String((reason as { message: string }).message)
          : '';
  if (!message.includes('Failed to fetch')) return false;
  if (reason instanceof TypeError) return true;
  return message === 'Failed to fetch';
}

/** Unhandled rejections that should not escalate to the Next.js runtime overlay. */
export function isBenignUnhandledRejection(reason: unknown): boolean {
  return isBenignCancelledQueryError(reason) || isBrowserNetworkFetchError(reason);
}
