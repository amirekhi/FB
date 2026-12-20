export type ComponentUrlNavigationMode = 'same-page-hash' | 'new-tab';

export type ResolvedComponentUrlNavigation = {
  mode: ComponentUrlNavigationMode;
  /** Absolute href to open or apply. */
  href: string;
  /** Hash fragment without leading `#` when `mode === 'same-page-hash'`. */
  hashId: string | null;
};

function normalizePathname(pathname: string): string {
  if (!pathname) return '/';
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed.length > 0 ? trimmed : '/';
}

/**
 * Resolve how a dashboard `componentUrl` should navigate relative to the current location.
 * Same pathname (search ignored for match flexibility) + a hash → in-page tab switch.
 */
export function resolveComponentUrlNavigation(
  componentUrl: string,
  current: { pathname: string; href?: string; origin?: string } = typeof window !== 'undefined'
    ? { pathname: window.location.pathname, href: window.location.href, origin: window.location.origin }
    : { pathname: '/' },
): ResolvedComponentUrlNavigation | null {
  const raw = String(componentUrl ?? '').trim();
  if (!raw) return null;

  if (raw.startsWith('#')) {
    const hashId = decodeURIComponent(raw.replace(/^#/, '').trim());
    if (!hashId) return null;
    return {
      mode: 'same-page-hash',
      href: `${normalizePathname(current.pathname)}#${encodeURIComponent(hashId)}`,
      hashId,
    };
  }

  let url: URL;
  try {
    const origin = current.origin ?? 'http://localhost';
    const base = current.href || `${origin}${current.pathname || '/'}`;
    url = new URL(raw, base);
  } catch {
    return null;
  }

  const hashId = url.hash ? decodeURIComponent(url.hash.replace(/^#/, '').trim()) : '';
  const samePath =
    normalizePathname(url.pathname) === normalizePathname(current.pathname);

  if (samePath && hashId) {
    return {
      mode: 'same-page-hash',
      href: `${normalizePathname(url.pathname)}${url.search}#${encodeURIComponent(hashId)}`,
      hashId,
    };
  }

  // New-tab navigation stays same-origin only (block phishing / open redirects).
  const origin = current.origin ?? 'http://localhost';
  try {
    if (url.origin !== new URL(origin).origin) {
      return null;
    }
  } catch {
    return null;
  }

  return {
    mode: 'new-tab',
    href: `${url.pathname}${url.search}${url.hash}`,
    hashId: hashId || null,
  };
}

/**
 * Navigate using a `componentUrl`: same-page hash updates without reload; otherwise opens a new tab.
 * Returns the resolved mode, or `null` when the URL is invalid/empty.
 */
export function navigateComponentUrl(componentUrl: string): ComponentUrlNavigationMode | null {
  if (typeof window === 'undefined') return null;
  const resolved = resolveComponentUrlNavigation(componentUrl, {
    pathname: window.location.pathname,
    href: window.location.href,
    origin: window.location.origin,
  });
  if (!resolved) return null;

  if (resolved.mode === 'same-page-hash' && resolved.hashId) {
    const encoded = `#${encodeURIComponent(resolved.hashId)}`;
    if (window.location.hash !== encoded) {
      // Assignment fires `hashchange` so dashboard tab sync can react without a full navigation.
      window.location.hash = encoded;
    } else {
      // Already on this hash — still notify listeners so scroll-into-view can run.
      window.dispatchEvent(new Event('hashchange'));
    }
    return 'same-page-hash';
  }

  window.open(resolved.href, '_blank', 'noopener,noreferrer');
  return 'new-tab';
}
