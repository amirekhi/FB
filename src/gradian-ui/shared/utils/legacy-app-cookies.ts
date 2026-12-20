/**
 * Legacy / app-state cookies that must not hold user or company data.
 * Company and user profile live in encrypted localStorage (Zustand persist).
 */

export const LEGACY_APP_STATE_COOKIE_NAMES = ['auth_user', 'selectedCompanyId'] as const;

const EXPIRES_PAST = 'Thu, 01 Jan 1970 00:00:00 GMT';

/** Best-effort delete for non-HttpOnly cookies (client). */
export function expireClientCookie(cookieName: string): void {
  if (typeof document === 'undefined') return;

  try {
    document.cookie = `${cookieName}=; path=/; expires=${EXPIRES_PAST}; SameSite=Lax`;
    document.cookie = `${cookieName}=; path=/; expires=${EXPIRES_PAST}; SameSite=None; Secure`;
    document.cookie = `${cookieName}=; path=/; domain=${window.location.hostname}; expires=${EXPIRES_PAST}; SameSite=Lax`;

    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      document.cookie = `${cookieName}=; path=/; expires=${EXPIRES_PAST}`;
    }
  } catch {
    // ignore
  }
}

export function clearLegacyAppStateCookiesClient(): void {
  LEGACY_APP_STATE_COOKIE_NAMES.forEach(expireClientCookie);
}

type CookieDeleter = {
  cookies: {
    set: (name: string, value: string, options: Record<string, unknown>) => void;
  };
};

/** Delete legacy cookies on logout API response (HttpOnly and non-HttpOnly variants). */
export function clearLegacyAppStateCookiesOnResponse(
  response: CookieDeleter,
  deleteOptions: Record<string, unknown>,
): void {
  for (const name of LEGACY_APP_STATE_COOKIE_NAMES) {
    response.cookies.set(name, '', { ...deleteOptions, httpOnly: true });
    response.cookies.set(name, '', { ...deleteOptions, httpOnly: false });
  }
}
