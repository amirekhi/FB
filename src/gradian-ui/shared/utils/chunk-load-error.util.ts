export const CHUNK_LOAD_RELOAD_KEY = 'chunk_load_reload_attempted';

export const CHUNK_LOAD_ERROR_PATTERNS = [
  'Loading chunk',
  'Failed to load chunk',
  'ChunkLoadError',
  'Loading CSS chunk',
  'Failed to fetch dynamically imported module',
] as const;

function chunkErrorText(reason: unknown): string {
  if (reason instanceof Error) {
    return `${reason.name} ${reason.message}`;
  }
  if (typeof reason === 'string') return reason;
  if (reason && typeof reason === 'object' && 'message' in reason) {
    return String((reason as { message?: unknown }).message ?? '');
  }
  return '';
}

export function isChunkLoadError(reason: unknown): boolean {
  const text = chunkErrorText(reason);
  if (!text) return false;
  return CHUNK_LOAD_ERROR_PATTERNS.some((pattern) => text.includes(pattern));
}

/**
 * True when automatic full-page reload should run for stale chunks.
 * Skipped in development and on localhost: opening another route tab often
 * invalidates shared chunks in sibling tabs; auto-reload then refreshes every
 * open tab and can leave the sidebar empty until a manual refresh.
 * Real deployed hosts still recover via reload after a deploy.
 */
export function shouldAutoReloadOnChunkLoadError(): boolean {
  if (process.env.NODE_ENV === 'development') return false;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') {
      return false;
    }
  }
  return true;
}

/** Reload once per tab session when a stale/missing chunk is detected. */
export function reloadOnceForChunkError(): boolean {
  if (typeof window === 'undefined') return false;
  if (!shouldAutoReloadOnChunkLoadError()) return false;
  try {
    if (sessionStorage.getItem(CHUNK_LOAD_RELOAD_KEY)) return false;
    sessionStorage.setItem(CHUNK_LOAD_RELOAD_KEY, '1');
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

export function clearChunkLoadReloadFlag(): void {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(CHUNK_LOAD_RELOAD_KEY);
    }
  } catch {
    // ignore
  }
}

/** Retry dynamic imports once via full reload (production deploy stale chunks). */
export async function importWithChunkRetry<T>(loader: () => Promise<T>): Promise<T> {
  try {
    const loaded = await loader();
    clearChunkLoadReloadFlag();
    return loaded;
  } catch (err) {
    if (isChunkLoadError(err) && reloadOnceForChunkError()) {
      return new Promise(() => {
        /* reload in progress */
      });
    }
    throw err;
  }
}
