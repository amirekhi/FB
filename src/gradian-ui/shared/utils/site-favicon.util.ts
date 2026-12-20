/**
 * Resolve site hostnames and favicon URLs for search result cards.
 */

export function extractSiteHostname(
  url?: string | null,
  sourceHostFallback?: string | null,
): string {
  const trimmedFallback =
    typeof sourceHostFallback === 'string'
      ? sourceHostFallback.trim().replace(/^www\./i, '')
      : '';
  const raw = typeof url === 'string' && url.trim().length > 0 ? url.trim() : '';
  if (!raw) {
    return trimmedFallback || 'source';
  }
  try {
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const urlObj = new URL(normalized);
    return urlObj.hostname.replace(/^www\./i, '');
  } catch {
    const match = raw.match(/https?:\/\/(?:www\.)?([^/]+)/i);
    return match?.[1]?.replace(/^www\./i, '') || trimmedFallback || 'source';
  }
}

export type SiteFaviconSize = 16 | 32 | 64 | 128;

/** Public favicon proxy suitable for `<img src>` (no auth required). */
export function getSiteFaviconUrl(
  urlOrHost?: string | null,
  size: SiteFaviconSize = 32,
): string {
  const host = extractSiteHostname(urlOrHost);
  if (!host || host === 'source') {
    return '';
  }
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=${size}`;
}
