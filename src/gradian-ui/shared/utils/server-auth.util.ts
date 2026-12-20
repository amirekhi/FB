/**
 * Server-side Authentication Utilities
 * Functions to get user information from cookies/headers in server components.
 *
 * IMPORTANT:
 * - Access tokens are stored in server memory (ServerTokenCache) keyed by refresh token.
 * - Browsers only hold the refresh token in an httpOnly cookie.
 * - To keep SSR auth consistent with API routes, derive access token from ServerTokenCache
 *   using the refresh token, or decode the refresh token for external JWTs.
 */

import { cookies, headers } from 'next/headers';
import { NextRequest } from 'next/server';
import { validateTokenAsync, extractTokenFromHeader } from '@/domains/auth';
import { AUTH_CONFIG } from '@/gradian-ui/shared/configs/auth-config';
import { isSafeRelativeAppPath } from '@/gradian-ui/shared/utils/app-url-security.util';
import {
  loadUserRecordForRequest,
  parseEntityTypeFromUserRow,
} from '@/domains/auth/server/load-user-record.server';
import { User } from '@/types';
import { getAccessTokenAsync, getTokenCacheEntry } from '@/app/api/auth/helpers/server-token-cache';
import { resolveSourceApiRouteFromHeaders } from '@/gradian-ui/shared/infrastructure/request-log-context';
import { isLiveDataUnavailableError } from '@/gradian-ui/shared/domain/utils/live-data-mode.server';

function isDynamicServerUsageError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'digest' in error &&
    (error as { digest?: string }).digest === 'DYNAMIC_SERVER_USAGE'
  );
}

function resolveEntityTypeForRequest(
  cookieStore: Awaited<ReturnType<typeof cookies>>,
  payloadEntityType: User['entityType'] | undefined
): User['entityType'] | undefined {
  const rt = cookieStore.get(AUTH_CONFIG.REFRESH_TOKEN_COOKIE)?.value?.trim();
  const cached = rt ? getTokenCacheEntry(rt) : null;
  if (cached?.entityType?.length) {
    return cached.entityType;
  }
  return payloadEntityType;
}

async function createNextRequestFromServerContext(
  headersList: Awaited<ReturnType<typeof headers>>,
  cookieStore: Awaited<ReturnType<typeof cookies>>,
): Promise<NextRequest> {
  const host = headersList.get('x-forwarded-host') ?? headersList.get('host') ?? 'localhost';
  const protocol = headersList.get('x-forwarded-proto') ?? 'https';
  const reqHeaders = new Headers();
  headersList.forEach((value, key) => {
    reqHeaders.set(key, value);
  });
  const cookieHeader = cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join('; ');
  if (cookieHeader) {
    reqHeaders.set('cookie', cookieHeader);
  }
  return new NextRequest(`${protocol}://${host}/`, { headers: reqHeaders });
}

/**
 * Resolve entityType for SSR access checks.
 * Matches `/api/auth/me` and API mutation guards: token cache / JWT first,
 * then the authoritative users schema record when IdP tokens omit entityType.
 */
async function resolveEntityTypeForCurrentUser(
  userId: string | undefined,
  cookieStore: Awaited<ReturnType<typeof cookies>>,
  payloadEntityType: User['entityType'] | undefined,
  headersList: Awaited<ReturnType<typeof headers>>,
): Promise<User['entityType'] | undefined> {
  const fromSession = resolveEntityTypeForRequest(cookieStore, payloadEntityType);
  if (fromSession?.length) {
    return fromSession;
  }

  const trimmedUserId = userId?.trim();
  if (!trimmedUserId) {
    return undefined;
  }

  try {
    const request = await createNextRequestFromServerContext(headersList, cookieStore);
    const row = await loadUserRecordForRequest(request, trimmedUserId);
    return row ? parseEntityTypeFromUserRow(row) : undefined;
  } catch (error) {
    // Live Genora outage: do not fall back to seed JSON. Keep JWT/session entityType.
    if (isLiveDataUnavailableError(error)) {
      return undefined;
    }
    return undefined;
  }
}

/**
 * Get current user from cookies/headers in server components.
 * Returns null if no valid token is found.
 *
 * Token resolution order:
 * 1) ServerTokenCache entry keyed by refresh_token cookie (if JWT still valid)
 * 2) refresh_token cookie itself (decoded via validateToken for external JWTs)
 * 3) Authorization header (for server-to-server requests)
 */
async function userFromValidatedToken(
  token: string,
  cookieStore: Awaited<ReturnType<typeof cookies>>,
  headersList: Awaited<ReturnType<typeof headers>>,
): Promise<User | null> {
  const result = await validateTokenAsync(token);
  if (!result.valid || !result.payload) {
    return null;
  }

  const payload = result.payload;
  const entityType = await resolveEntityTypeForCurrentUser(
    payload.userId,
    cookieStore,
    payload.entityType,
    headersList,
  );

  return {
    id: payload.userId,
    email: payload.email,
    name: payload.name,
    role: payload.role,
    entityType,
    ...(payload.isAdmin === true ? { isAdmin: true } : {}),
  } as User;
}

/**
 * True when the HttpOnly refresh cookie is present (session may still be recoverable
 * client-side even if SSR cannot resolve a user from cache).
 */
export async function hasRefreshSessionCookie(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    return Boolean(cookieStore.get(AUTH_CONFIG.REFRESH_TOKEN_COOKIE)?.value?.trim());
  } catch {
    return false;
  }
}

/**
 * Decode-only check: refresh cookie looks like a JWT whose `exp` is already past.
 * Aligns SSR soft-allow with edge proxy document-nav expiry handling so we do not
 * mount the authenticated shell for a clearly dead session cookie.
 */
export async function isRefreshSessionCookieJwtExpired(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const refreshToken = cookieStore.get(AUTH_CONFIG.REFRESH_TOKEN_COOKIE)?.value?.trim();
    if (!refreshToken) return false;

    const parts = refreshToken.split('.');
    if (parts.length !== 3) return false;

    let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) {
      base64 += '=';
    }

    const decoded =
      typeof atob === 'function'
        ? atob(base64)
        : Buffer.from(base64, 'base64').toString('utf8');
    const parsed = JSON.parse(decoded) as { exp?: number };
    if (typeof parsed.exp !== 'number') return false;

    return parsed.exp < Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

function pathFromHeaderValue(raw: string | null | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;

  // Absolute or proto-relative → take pathname + search only.
  if (value.startsWith('http://') || value.startsWith('https://') || value.startsWith('//')) {
    try {
      const url = new URL(value.startsWith('//') ? `https:${value}` : value);
      const full = `${url.pathname}${url.search || ''}`;
      return isSafeRelativeAppPath(full) ? full : null;
    } catch {
      return null;
    }
  }

  const withSlash = value.startsWith('/') ? value : `/${value}`;
  if (!isSafeRelativeAppPath(withSlash)) return null;
  return withSlash;
}

/**
 * Relative path for post-login return.
 * Prefer middleware `x-gradian-pathname` (+ search). Fall back to common
 * proxy/nginx forwarded URI headers when the middleware pin is missing.
 */
export async function getRequestReturnPath(): Promise<string> {
  try {
    const headersList = await headers();
    const pinned = headersList.get('x-gradian-pathname')?.trim();
    if (pinned && isSafeRelativeAppPath(pinned)) {
      const search = headersList.get('x-gradian-search')?.trim() ?? '';
      const safeSearch = search.startsWith('?') ? search : search ? `?${search}` : '';
      if (!safeSearch) return pinned;
      const full = `${pinned}${safeSearch}`;
      return isSafeRelativeAppPath(full) ? full : pinned;
    }

    const fallbacks = [
      headersList.get('x-forwarded-uri'),
      headersList.get('x-original-uri'),
      headersList.get('x-url'),
      headersList.get('next-url'),
    ];
    for (const candidate of fallbacks) {
      const path = pathFromHeaderValue(candidate);
      if (path && path !== '/') return path;
    }

    return '/';
  } catch {
    return '/';
  }
}

export async function getCurrentUser(): Promise<User | null> {
  try {
    const headersList = await headers();
    const sourceApiRoute = resolveSourceApiRouteFromHeaders(headersList);

    const cookieStore = await cookies();

    const refreshTokenCookie = cookieStore.get(AUTH_CONFIG.REFRESH_TOKEN_COOKIE);
    const refreshToken = refreshTokenCookie?.value?.trim();

    if (refreshToken) {
      const cachedAccessToken = await getAccessTokenAsync(refreshToken, { sourceApiRoute });
      if (cachedAccessToken) {
        const fromCache = await userFromValidatedToken(cachedAccessToken, cookieStore, headersList);
        if (fromCache) {
          return fromCache;
        }
        // Cached access token may be JWT-expired while refresh is still valid — fall through.
      }

      const fromRefresh = await userFromValidatedToken(refreshToken, cookieStore, headersList);
      if (fromRefresh) {
        return fromRefresh;
      }
    }

    const authHeader = headersList.get('authorization');
    const bearer = extractTokenFromHeader(authHeader);
    if (bearer) {
      return userFromValidatedToken(bearer, cookieStore, headersList);
    }

    return null;
  } catch (error) {
    // Expected when Next.js probes static generation; not a real auth failure.
    if (!isDynamicServerUsageError(error)) {
      console.error('Error getting current user from server:', error);
    }
    return null;
  }
}

