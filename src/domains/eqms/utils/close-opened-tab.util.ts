/**
 * Close a workspace tab after save when it was opened from a related-table
 * quick action (`window.open` + `closeOnSave=1`).
 *
 * Browsers only allow scripts to close tabs they opened. Next.js / auth redirects
 * often make `history.length > 1`, so we rely on the query marker rather than history alone.
 */

export const CLOSE_ON_SAVE_QUERY_PARAM = 'closeOnSave';

/** Wait this long for the tab to go away before running the fallback navigation. */
export const CLOSE_OPENED_TAB_FALLBACK_DELAY_MS = 300;

/** Append `closeOnSave=1` so the target page can close itself after a successful save. */
export function withCloseOnSaveQuery(url: string): string {
  const raw = String(url ?? '').trim();
  if (!raw) return raw;
  try {
    const base =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'http://localhost';
    const absolute = /^https?:\/\//i.test(raw);
    const parsed = new URL(raw, base);
    parsed.searchParams.set(CLOSE_ON_SAVE_QUERY_PARAM, '1');
    if (absolute) return parsed.toString();
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    if (new RegExp(`[?&]${CLOSE_ON_SAVE_QUERY_PARAM}=`).test(raw)) return raw;
    return `${raw}${raw.includes('?') ? '&' : '?'}${CLOSE_ON_SAVE_QUERY_PARAM}=1`;
  }
}

export function hasCloseOnSaveQuery(
  search: string | null | undefined = typeof window !== 'undefined' ? window.location.search : '',
): boolean {
  if (!search) return false;
  try {
    return new URLSearchParams(search.startsWith('?') ? search : `?${search}`).get(
      CLOSE_ON_SAVE_QUERY_PARAM,
    ) === '1';
  } catch {
    return false;
  }
}

/**
 * Try to close the current tab after a successful save.
 * Returns true when a close was attempted. Callers must still run a fallback
 * if the browser ignores the close.
 */
export function tryCloseOpenedTab(): boolean {
  if (typeof window === 'undefined') return false;
  const marked = hasCloseOnSaveQuery(window.location.search);
  // Legacy: script-opened tab with no further navigation history.
  if (!marked && window.history.length > 1) return false;
  window.close();
  return true;
}
