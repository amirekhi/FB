const SKIP_CACHE_QUERY_KEY = 'skipCache';

type SearchParamsLike = {
  get(name: string): string | null;
};

/** True when the caller requests a fresh fetch (no server TTL / client IndexedDB). */
export function shouldSkipAnalyticsCache(searchParams: SearchParamsLike): boolean {
  for (const key of ['skipCache', 'skip-cache', 'nocache', 'refresh']) {
    const raw = searchParams.get(key)?.trim().toLowerCase();
    if (raw === '1' || raw === 'true' || raw === 'yes') return true;
  }
  return false;
}

/** Appends `skipCache=true` so analytics BFF routes bypass in-memory TTL caches. */
export function appendSkipCacheQueryParam(url: string): string {
  const base = url.trim();
  if (!base) return base;
  try {
    const resolved =
      base.startsWith('http://') || base.startsWith('https://')
        ? new URL(base)
        : new URL(base, 'http://local.invalid');
    resolved.searchParams.set(SKIP_CACHE_QUERY_KEY, 'true');
    if (base.startsWith('http://') || base.startsWith('https://')) {
      return resolved.toString();
    }
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}${SKIP_CACHE_QUERY_KEY}=true`;
  }
}
