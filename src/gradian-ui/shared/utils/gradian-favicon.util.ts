import { GRADIAN_FAVICON_URL } from '@/gradian-ui/layout/logo/constants/logo-paths';

export function resolveFaviconAssetUrl(path: string): string {
  if (path.startsWith('http')) return path;
  if (typeof window === 'undefined') return path;
  if (path.startsWith('/')) return `${window.location.origin}${path}`;
  return `${window.location.origin}/${path}`;
}

export function getAllFaviconLinks(): HTMLLinkElement[] {
  if (typeof document === 'undefined') return [];
  return Array.from(
    document.querySelectorAll<HTMLLinkElement>(
      'link[rel="icon"], link[rel="shortcut icon"], link[rel~="icon"], link[rel="apple-touch-icon"]',
    ),
  );
}

export function getOrCreateFaviconLink(
  faviconUrl: string = GRADIAN_FAVICON_URL,
): HTMLLinkElement | null {
  if (typeof document === 'undefined' || !document.head) return null;

  const links = getAllFaviconLinks();
  if (links.length > 0) return links[0];

  const link = document.createElement('link');
  link.rel = 'icon';
  link.href = resolveFaviconAssetUrl(faviconUrl);
  document.head.appendChild(link);
  return link;
}

/** Ensure document icon links point at the canonical Gradian favicon asset. */
export function syncGradianFaviconLinks(
  faviconUrl: string = GRADIAN_FAVICON_URL,
): void {
  if (typeof document === 'undefined' || !document.head) return;

  const resolved = resolveFaviconAssetUrl(faviconUrl);
  getOrCreateFaviconLink(faviconUrl);
  getAllFaviconLinks().forEach((link) => {
    if (link.href !== resolved) {
      link.href = resolved;
    }
  });
}
