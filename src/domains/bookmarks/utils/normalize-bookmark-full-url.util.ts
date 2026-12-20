/** Canonical bookmark URL for list/status/toggle comparisons. */
export function normalizeBookmarkFullUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';

  const qIndex = trimmed.indexOf('?');
  const rawPath = qIndex >= 0 ? trimmed.slice(0, qIndex) : trimmed;
  const rawSearch = qIndex >= 0 ? trimmed.slice(qIndex + 1) : '';

  let normalizedPath: string;
  try {
    normalizedPath = decodeURIComponent(rawPath).replace(/\/+$/, '') || '/';
  } catch {
    normalizedPath = rawPath.replace(/\/+$/, '') || '/';
  }

  if (!rawSearch) return normalizedPath;

  const params = new URLSearchParams(rawSearch);
  const sorted = [...params.entries()].sort(([a], [b]) => a.localeCompare(b));
  const qs = new URLSearchParams(sorted).toString();
  return qs ? `${normalizedPath}?${qs}` : normalizedPath;
}

export function bookmarkFullUrlsMatch(a: string, b: string): boolean {
  const left = normalizeBookmarkFullUrl(a);
  const right = normalizeBookmarkFullUrl(b);
  return Boolean(left && right && left === right);
}

export function isActiveBookmark(bookmark: { unbookmarkedAt?: string | null }): boolean {
  return bookmark.unbookmarkedAt == null;
}
