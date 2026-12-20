/**
 * Shared helpers for redirecting unauthenticated users to login
 * while preserving a safe relative returnUrl.
 */

import { encryptReturnUrl } from './url-encryption.util';
import { isSafeRelativeAppPath, sanitizeRelativeAppPath } from './app-url-security.util';

/**
 * Build `/authentication/login?returnUrl=...` for a relative app path.
 * Login and other auth routes fall back to `/` to avoid redirect loops.
 */
export function buildLoginRedirectUrl(returnPath?: string | null): string {
  const trimmed = (returnPath ?? '/').trim() || '/';
  let path = sanitizeRelativeAppPath(trimmed);

  if (
    path.startsWith('/authentication') ||
    !isSafeRelativeAppPath(path)
  ) {
    path = '/';
  }

  return `/authentication/login?returnUrl=${encodeURIComponent(encryptReturnUrl(path))}`;
}
