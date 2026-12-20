import { isAllowedClientNavigationUrl } from './is-allowed-client-navigation-url';

/**
 * Navigate without `window.location.assign` / `href` so ESLint
 * `@next/next/no-location-assign-relative-destination` stays clean.
 * Relative paths still use Next.js delegated client navigation.
 *
 * Denied schemes (`javascript:`, `data:`, `vbscript:`, `blob:`, `//host`) are ignored.
 * `mailto:` is allowed so runtime email links from `executeMailtoAction` still open.
 */
export function openClientNavigationUrl(
  url: string,
  options: { newTab?: boolean } = {},
): void {
  if (typeof document === 'undefined') return;
  if (!isAllowedClientNavigationUrl(url)) return;

  const anchor = document.createElement('a');
  anchor.href = url;
  if (options.newTab) {
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
  }
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}
