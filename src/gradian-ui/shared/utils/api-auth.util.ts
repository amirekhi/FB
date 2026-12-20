/**
 * Unified API Authentication Utility
 * Provides server-side authentication for API routes
 *
 * Token signature verification uses `validateTokenAsync` (Octa: AUTH_PUBLIC_KEY / JWKS / /validate).
 *
 * This utility:
 * - Checks EXCLUDED_LOGIN_ROUTES from auth-config.ts
 * - Respects REQUIRE_LOGIN environment variable
 * - Validates tokens from Authorization header or cookies
 * - Returns 401 (not 200) for unauthenticated requests
 */

import { NextRequest, NextResponse } from 'next/server';
import { validateTokenAsync, extractTokenFromHeader, extractTokenFromCookies } from '@/domains/auth';
import { AUTH_CONFIG, EXCLUDED_LOGIN_ROUTES } from '@/gradian-ui/shared/configs/auth-config';
import { REQUIRE_LOGIN } from '@/gradian-ui/shared/configs/env-config';
import { resolveRawDeviceFingerprint } from '@/app/api/auth/helpers/external-auth.util';
import { loggingCustom } from './logging-custom';
import { LogType } from '../configs/log-config';
import {
  getAccessTokenAsync,
  getTokenCacheEntry,
  storeAccessToken,
  updateTokenOnRefresh,
  type CachedSessionEntityType,
} from '@/app/api/auth/helpers/server-token-cache';
import { decodeTokenWithoutVerification } from '@/domains/auth/utils/jwt.util';
import {
  resolveAccessTokenExpiresIn,
  resolveRefreshTokenExpiresIn,
} from '@/domains/auth/utils/token-expiry.util';
import {
  loadUserRecordForRequest,
  parseEntityTypeFromUserRow,
} from '@/domains/auth/server/load-user-record.server';
import {
  buildAuthServiceUrl,
  buildProxyHeaders,
  buildExternalRefreshRequestBody,
  resolveProxyTenantDomain,
} from '@/app/api/auth/helpers/external-auth.util';
import { enqueueServerRefresh } from '@/app/api/auth/helpers/server-refresh-cache';
import { enforceRateLimit } from '@/gradian-ui/shared/utils/rate-limit';
import { bindRequestLogContext, bindRequestLogContextFromRequest, formatApiRouteLabelFromRequest } from '@/gradian-ui/shared/infrastructure/request-log-context';
import { emitAppLog } from '@/lib/observability/emit-app-log.server';
import {
  bindRequestServerTrace,
  resolveRequestTraceIds,
  withRequestOtelContext,
} from '@/lib/observability/request-trace.server';
import { isBrowserHttpsRequest } from '@/domains/auth/server/set-refresh-token-cookie.server';

/**
 * Check if a route path matches any excluded login route
 * Supports exact matches and wildcard patterns (e.g., /api/auth/*)
 * Also excludes GET /api/data/tenants (tenant list for login/domain bootstrap; not single-tenant CRUD)
 */
function isExcludedRoute(pathname: string, method: string): boolean {
  // Tenant list: needed on login page and for domain auto-select before session exists
  if (method === 'GET' && pathname === '/api/data/tenants') {
    loggingCustom(
      LogType.LOGIN_LOG,
      'debug',
      `[API_AUTH] Tenant list excluded from auth (bootstrap): ${pathname}`
    );
    return true;
  }
  
  for (const excludedRoute of EXCLUDED_LOGIN_ROUTES) {
    // Exact match
    if (pathname === excludedRoute) {
      return true;
    }
    
    // Wildcard pattern support (e.g., /api/auth/*)
    if (excludedRoute.endsWith('/*')) {
      const prefix = excludedRoute.slice(0, -2); // Remove '/*'
      if (pathname.startsWith(prefix)) {
        return true;
      }
    }
    
    // Prefix match for API routes (e.g., /api/auth matches /api/auth/login)
    if (pathname.startsWith(excludedRoute + '/')) {
      return true;
    }
  }
  
  return false;
}

export type CoordinatedRefreshTimings = {
  idpMs: number;
  /** Always 0 on the response path — entityType hydrates in the background. */
  entityTypeMs: number;
};

export type CoordinatedRefreshResult = {
  accessToken: string | null;
  setCookieHeaders: string[];
  newRefreshToken?: string | null;
  expiresIn?: number;
  refreshTokenExpiresIn?: number;
  timings?: CoordinatedRefreshTimings;
};

/** Bound hung IdP /refresh so BFF cannot sit open indefinitely (Postman IdP is ~60ms). */
const EXTERNAL_REFRESH_TIMEOUT_MS = 3_000;

function createExternalRefreshAbortSignal(): AbortSignal | undefined {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return AbortSignal.timeout(EXTERNAL_REFRESH_TIMEOUT_MS);
  }
  return undefined;
}

/**
 * Hydrate session entityType into the server token cache without blocking the
 * refresh response. Genora latency must not delay access-token delivery.
 */
function hydrateSessionEntityTypeInBackground(
  request: NextRequest,
  refreshTokenForLookup: string,
  cacheRefreshToken: string,
  accessToken: string,
  expiresIn: number,
): void {
  void (async () => {
    try {
      const sessionEntityType = await resolveSessionEntityTypeForRefresh(
        request,
        refreshTokenForLookup,
      );
      if (!sessionEntityType?.length) return;
      storeAccessToken(cacheRefreshToken, accessToken, expiresIn, {
        entityType: sessionEntityType,
      });
    } catch {
      // Non-fatal — JWT/session entityType can be resolved on later requests.
    }
  })();
}

function userIdFromRefreshToken(refreshToken: string): string | null {
  try {
    const decoded = decodeTokenWithoutVerification(refreshToken) as Record<string, unknown>;
    const userId = decoded.id ?? decoded.sub ?? decoded.userId;
    if (userId == null || userId === '') return null;
    return String(userId);
  } catch {
    return null;
  }
}

/** Preserve entityType across access-token rotation when the in-memory cache entry expired. */
async function resolveSessionEntityTypeForRefresh(
  request: NextRequest,
  refreshToken: string,
): Promise<CachedSessionEntityType | undefined> {
  const cached = getTokenCacheEntry(refreshToken)?.entityType;
  if (cached?.length) return cached;

  const userId = userIdFromRefreshToken(refreshToken);
  if (!userId) return undefined;

  try {
    const userRow = await loadUserRecordForRequest(request, userId);
    if (!userRow) return undefined;
    return parseEntityTypeFromUserRow(userRow);
  } catch {
    // Live Genora outage: keep JWT/session entityType; never fall back to seed JSON.
    return undefined;
  }
}

/**
 * Refresh access token using a refresh token (coordinated single-flight).
 * Used by /api/auth/token/refresh and internal proxy auth so concurrent refreshes
 * do not consume one-time refresh tokens twice.
 */
export async function coordinatedTokenRefresh(
  request: NextRequest,
  refreshToken: string,
): Promise<CoordinatedRefreshResult> {
  return enqueueServerRefresh(refreshToken, async () => {
    loggingCustom(
      LogType.LOGIN_LOG,
      'debug',
      `[API_AUTH] Refreshing token using external authentication service`
    );

      const refreshUrl = buildAuthServiceUrl('/refresh');
      const headers = buildProxyHeaders(request);
      const idpStartedAt = Date.now();

      try {
        const response = await fetch(refreshUrl, {
          method: 'POST',
          headers: {
            ...headers,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(buildExternalRefreshRequestBody(refreshToken)),
          signal: createExternalRefreshAbortSignal(),
        });
        const idpMs = Date.now() - idpStartedAt;

        if (!response.ok) {
          let errorData: any = { error: 'Token refresh failed' };
          try {
            const responseText = await response.text();
            if (responseText) {
              try {
                errorData = JSON.parse(responseText);
              } catch {
                errorData = { error: responseText || 'Token refresh failed' };
              }
            }
          } catch {
            // Ignore parse errors
          }

          loggingCustom(
            LogType.LOGIN_LOG,
            'warn',
            `[API_AUTH] External refresh failed ${JSON.stringify({
              status: response.status,
              error: errorData.error || errorData.message,
              idpMs,
            })}`
          );

          return {
            accessToken: null,
            setCookieHeaders: [],
            timings: { idpMs, entityTypeMs: 0 },
          };
        }

        // Parse successful response
        let data: any;
        try {
          const responseText = await response.text();
          if (responseText) {
            data = JSON.parse(responseText);
          } else {
            data = {};
          }
        } catch (parseError) {
          loggingCustom(
            LogType.LOGIN_LOG,
            'error',
            `[API_AUTH] Failed to parse external refresh response: ${parseError instanceof Error ? parseError.message : String(parseError)}`
          );
          return {
            accessToken: null,
            setCookieHeaders: [],
            timings: { idpMs, entityTypeMs: 0 },
          };
        }

        // Handle both nested (tokens.accessToken) and flat (accessToken) response formats
        const accessToken = data?.tokens?.accessToken || data?.accessToken;
        const newRefreshToken = data?.tokens?.refreshToken || data?.refreshToken;
        const backendExpiresIn = data?.tokens?.expiresIn ?? data?.expiresIn;
        const backendRefreshExpiresIn =
          data?.tokens?.refreshTokenExpiresIn ?? data?.refreshTokenExpiresIn;

        if (!accessToken) {
          loggingCustom(
            LogType.LOGIN_LOG,
            'error',
            `[API_AUTH] No access token in external refresh response`
          );
          return {
            accessToken: null,
            setCookieHeaders: [],
            timings: { idpMs, entityTypeMs: 0 },
          };
        }

        const expiresIn = resolveAccessTokenExpiresIn(accessToken, backendExpiresIn);
        const refreshTokenExpiresIn = resolveRefreshTokenExpiresIn(
          newRefreshToken ?? refreshToken,
          backendRefreshExpiresIn,
        );

        // Return tokens immediately — do not await Genora entityType on the critical path.
        const cacheRefreshToken =
          newRefreshToken && newRefreshToken !== refreshToken
            ? newRefreshToken
            : refreshToken;

        if (newRefreshToken && newRefreshToken !== refreshToken) {
          updateTokenOnRefresh(refreshToken, newRefreshToken, accessToken, expiresIn);
          loggingCustom(
            LogType.LOGIN_LOG,
            'debug',
            `[API_AUTH] ✅ External refresh successful, stored in server cache (refresh token rotated)`
          );
        } else {
          storeAccessToken(refreshToken, accessToken, expiresIn);
          loggingCustom(
            LogType.LOGIN_LOG,
            'debug',
            `[API_AUTH] ✅ External refresh successful, stored in server cache`
          );
        }

        hydrateSessionEntityTypeInBackground(
          request,
          refreshToken,
          cacheRefreshToken,
          accessToken,
          expiresIn,
        );

        // Extract Set-Cookie headers from response
        const setCookieHeaders: string[] = [];
        const setCookieHeader = response.headers.get('set-cookie');
        if (setCookieHeader) {
          setCookieHeaders.push(setCookieHeader);
        }
        const getSetCookie = (response.headers as any).getSetCookie;
        if (typeof getSetCookie === 'function') {
          try {
            const cookies = getSetCookie();
            if (Array.isArray(cookies)) {
              setCookieHeaders.push(...cookies);
            }
          } catch {
            // Ignore errors
          }
        }

        return {
          accessToken,
          setCookieHeaders,
          newRefreshToken,
          expiresIn,
          refreshTokenExpiresIn,
          timings: { idpMs, entityTypeMs: 0 },
        };
      } catch (error) {
        const idpMs = Date.now() - idpStartedAt;
        loggingCustom(
          LogType.LOGIN_LOG,
          'error',
          `[API_AUTH] Error during external refresh: ${error instanceof Error ? error.message : String(error)} ${JSON.stringify({ idpMs })}`
        );
        return {
          accessToken: null,
          setCookieHeaders: [],
          timings: { idpMs, entityTypeMs: 0 },
        };
      }
  });
}

async function stampRotatedRefreshCookie(
  request: NextRequest,
  result: CoordinatedRefreshResult,
): Promise<boolean> {
  const rotated = result.newRefreshToken?.trim();
  if (!rotated) return true;

  try {
    const { cookies } = await import('next/headers');
    const jar = await cookies();
    const maxAge = resolveRefreshTokenExpiresIn(rotated, result.refreshTokenExpiresIn);
    jar.set(AUTH_CONFIG.REFRESH_TOKEN_COOKIE, rotated, {
      httpOnly: true,
      secure: isBrowserHttpsRequest(request),
      sameSite: 'lax',
      maxAge,
      path: '/',
    });
    return true;
  } catch (error) {
    loggingCustom(
      LogType.LOGIN_LOG,
      'warn',
      `[API_AUTH] Could not stamp rotated refresh cookie on this response: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
    void import('@/domains/auth/server/schema-acl-diagnostic-log.server')
      .then(({ emitSchemaAclEventThrottled, SchemaAclEvent }) => {
        emitSchemaAclEventThrottled(
          SchemaAclEvent.REFRESH_STAMP_FAILED,
          {
            error: error instanceof Error ? error.message : String(error),
            hint: 'Access token refreshed but Set-Cookie did not land; retrying Octa with new JWT only',
          },
          { key: 'refresh_stamp_failed', minIntervalMs: 15_000 },
        );
      })
      .catch(() => undefined);
    return false;
  }
}

function requestCanRotateRefreshCookie(request: NextRequest): boolean {
  return formatApiRouteLabelFromRequest(request).startsWith('API ');
}

/**
 * Same coordinator as POST /api/auth/token/refresh.
 * Stamps a rotated refresh cookie when Next allows it (Route Handlers).
 * PAGE/RSC must not call coordinated refresh: cookies().set usually cannot run
 * there, and rotation would consume the browser refresh cookie.
 * If stamp fails after rotation on an API route, keeps the new access token
 * keyed by the cookie the browser still has so this pod does not 401 the user.
 */
export async function refreshAccessTokenUsingCookie(
  request: NextRequest,
  options?: { force?: boolean },
): Promise<string | null> {
  const cookieHeader = request.headers.get('cookie');
  const refreshToken = extractTokenFromCookies(
    cookieHeader,
    AUTH_CONFIG.REFRESH_TOKEN_COOKIE,
  )?.trim();
  if (!refreshToken) return null;

  const sourceApiRoute = formatApiRouteLabelFromRequest(request);
  const cached = await getAccessTokenAsync(refreshToken, { sourceApiRoute });
  const canRotate = requestCanRotateRefreshCookie(request);

  if (!canRotate) {
    if (cached) return cached;
    loggingCustom(
      LogType.LOGIN_LOG,
      'debug',
      `[API_AUTH] Skipping coordinated refresh on non-API route (${sourceApiRoute})`,
    );
    return null;
  }

  if (!options?.force && cached) return cached;

  loggingCustom(
    LogType.LOGIN_LOG,
    'debug',
    `[API_AUTH] Coordinated token refresh (${options?.force ? 'force after upstream 401' : 'cache miss'}) (${sourceApiRoute})`,
  );

  const result = await coordinatedTokenRefresh(request, refreshToken);
  const accessToken = result?.accessToken?.trim() || null;
  if (!accessToken) return null;

  const stamped = await stampRotatedRefreshCookie(request, result);
  const rotated = result.newRefreshToken?.trim();
  if (rotated && rotated !== refreshToken && !stamped) {
    const expiresIn = resolveAccessTokenExpiresIn(accessToken, result.expiresIn);
    storeAccessToken(refreshToken, accessToken, expiresIn);
  }

  return accessToken;
}

async function resolveTokenFromRefreshCookie(
  request: NextRequest,
): Promise<string | null> {
  return refreshAccessTokenUsingCookie(request);
}

/**
 * Resolve access token for the request: valid Authorization header, else
 * server cache by refresh cookie, else coordinated refresh on API routes only
 * (same as POST /api/auth/token/refresh). PAGE/RSC never rotates the cookie.
 * Returns raw access token or null.
 */
export async function getResolvedToken(request: NextRequest): Promise<string | null> {
  bindRequestLogContextFromRequest(request);

  const authHeader = request.headers.get('authorization');
  const headerToken = extractTokenFromHeader(authHeader);
  if (headerToken) {
    const fingerprint = resolveRawDeviceFingerprint(request);
    const headerResult = await validateTokenAsync(headerToken, { fingerprint });
    if (headerResult.valid) {
      return headerToken;
    }
    loggingCustom(
      LogType.LOGIN_LOG,
      'debug',
      `[API_AUTH] Ignoring expired/invalid Authorization header; falling back to refresh cookie`,
    );
  }

  return resolveTokenFromRefreshCookie(request);
}

/**
 * Authorization header for proxied requests: Bearer from header, cache, or coordinated refresh.
 */
export async function getResolvedAccessTokenForProxy(request: NextRequest): Promise<string | null> {
  const token = await getResolvedToken(request);
  if (!token) return null;
  return token.toLowerCase().startsWith('bearer ') ? token : `Bearer ${token}`;
}

/**
 * Proxy headers for upstream auth-backend calls.
 * Uses the resolved access token (header → server cache by refresh cookie), not the raw
 * client Authorization header, which may be expired while the session is still valid server-side.
 */
export async function buildAuthenticatedProxyHeaders(
  request: NextRequest,
): Promise<Record<string, string>> {
  const headers = { ...(buildProxyHeaders(request) as Record<string, string>) };
  const authorization = await getResolvedAccessTokenForProxy(request);
  if (authorization) {
    headers.authorization = authorization;
  } else {
    delete headers.authorization;
  }
  return headers;
}

/**
 * Extract and validate user ID from request.
 * Token from: Authorization header, or server cache keyed by refresh cookie.
 */
async function getUserIdFromRequest(request: NextRequest): Promise<string | null> {
  const token = await getResolvedToken(request);

  if (!token) {
    loggingCustom(
      LogType.LOGIN_LOG,
      'debug',
      `[API_AUTH] No token found after all checks`
    );
    return null;
  }

  loggingCustom(
    LogType.LOGIN_LOG,
    'debug',
    `[API_AUTH] Validating token ${JSON.stringify({
      tokenPreview: `${token.substring(0, 30)}...`,
      tokenLength: token.length,
    })}`
  );

  try {
    const fingerprint = resolveRawDeviceFingerprint(request);
    const result = await validateTokenAsync(token, { fingerprint });
    loggingCustom(
      LogType.LOGIN_LOG,
      'debug',
      `[API_AUTH] Token validation result ${JSON.stringify({
        valid: result.valid,
        hasPayload: !!result.payload,
        userId: result.payload?.userId || null,
        error: result.error || null,
      })}`
    );
    
    if (result.valid && result.payload?.userId) {
      loggingCustom(
        LogType.LOGIN_LOG,
        'debug',
        `[API_AUTH] ✅ Authentication successful, userId: ${result.payload.userId}`
      );
      return result.payload.userId;
    } else {
      loggingCustom(
        LogType.LOGIN_LOG,
        'warn',
        `[API_AUTH] ❌ Token validation failed ${JSON.stringify({
          valid: result.valid,
          hasPayload: !!result.payload,
          hasUserId: !!result.payload?.userId,
          error: result.error || 'No error message',
        })}`
      );
    }
  } catch (error) {
    loggingCustom(
      LogType.LOGIN_LOG,
      'error',
      `[API_AUTH] Exception during token validation: ${error instanceof Error ? error.message : String(error)} ${error instanceof Error && error.stack ? `\nStack: ${error.stack}` : ''}`
    );
  }

  return null;
}

/**
 * Require authentication for API routes
 * 
 * This function:
 * 1. Checks if route is in EXCLUDED_LOGIN_ROUTES - if yes, allows request
 * 2. Checks if REQUIRE_LOGIN is true
 * 3. If REQUIRE_LOGIN is false, allows request (backward compatibility)
 * 4. If REQUIRE_LOGIN is true, validates token
 * 5. Returns { userId } on success or NextResponse with 401 on failure
 * 
 * @param request - NextRequest object
 * @returns { userId: string } on success, NextResponse with 401 on failure
 */
export async function requireApiAuth(request: NextRequest): Promise<{ userId: string } | NextResponse> {
  const pathname = request.nextUrl.pathname;

  // Observability only — must never affect auth decisions or abort the request.
  try {
    const ids = resolveRequestTraceIds(request);
    const bound = bindRequestServerTrace(request, ids);
    let tenantDomain: string | undefined;
    try {
      tenantDomain = resolveProxyTenantDomain(request);
    } catch {
      tenantDomain = request.headers.get('x-tenant-domain')?.trim() || undefined;
    }
    bindRequestLogContext(formatApiRouteLabelFromRequest(request), {
      correlationId: ids.correlationId,
      requestId: ids.requestId,
      requestHop: ids.requestHop,
      tenantDomain,
      otelCtx: bound.otelCtx,
    });
    withRequestOtelContext(bound.otelCtx, () => {
      emitAppLog('info', `API ${request.method} ${pathname}`, {
        method: request.method,
        path: pathname,
        requestId: ids.requestId,
        correlationId: ids.correlationId,
        requestHop: ids.requestHop,
        event: 'api.request',
        logType: LogType.ENDPOINT_LOG,
        ...(tenantDomain ? { 'x-tenant-domain': tenantDomain } : {}),
      });
    });
  } catch {
    try {
      bindRequestLogContextFromRequest(request);
    } catch {
      // ignore
    }
  }
  
  // Check if route is excluded from authentication
  if (isExcludedRoute(pathname, request.method)) {
    loggingCustom(
      LogType.LOGIN_LOG,
      'debug',
      `[API_AUTH] Route excluded from authentication: ${pathname}`
    );
    // Return a special marker to indicate excluded route
    // The caller should allow the request to proceed
    return { userId: '' }; // Empty userId indicates excluded route
  }

  const optionalUserId = await getUserIdFromRequest(request);
  const rateLimitResponse = await enforceRateLimit(
    request,
    optionalUserId ? { userId: optionalUserId } : undefined,
  );
  if (rateLimitResponse) {
    return rateLimitResponse;
  }
  
  // If REQUIRE_LOGIN is false, allow request (backward compatibility).
  // Still surface the session user when a token/cookie is present so APIs that
  // gate on assignee (send, sticky, todo) match the client user store.
  if (!REQUIRE_LOGIN) {
    loggingCustom(
      LogType.LOGIN_LOG,
      'debug',
      `[API_AUTH] REQUIRE_LOGIN is false, allowing request: ${pathname}`
    );
    return { userId: optionalUserId ?? '' };
  }
  
  // REQUIRE_LOGIN is true - validate authentication
  loggingCustom(
    LogType.LOGIN_LOG,
    'debug',
    `[API_AUTH] REQUIRE_LOGIN is true, checking authentication for: ${pathname}`
  );
  
  const userId = optionalUserId ?? (await getUserIdFromRequest(request));
  
  if (!userId) {
    loggingCustom(
      LogType.LOGIN_LOG,
      'warn',
      `[API_AUTH] Authentication failed for: ${pathname}`
    );
    
    return NextResponse.json(
      {
        success: false,
        error: AUTH_CONFIG.ERROR_MESSAGES.UNAUTHORIZED,
        message: AUTH_CONFIG.ERROR_MESSAGES.MISSING_TOKEN,
      },
      { 
        status: 401, 
        headers: { 'Content-Type': 'application/json' } 
      }
    );
  }
  
  loggingCustom(
    LogType.LOGIN_LOG,
    'debug',
    `[API_AUTH] Authentication successful for: ${pathname}, userId: ${userId}`
  );
  
  return { userId };
}

/**
 * Helper to check if auth result indicates excluded route or no auth required
 * Useful for routes that need to know if auth was skipped
 */
export function isAuthSkipped(authResult: { userId: string } | NextResponse): boolean {
  if (authResult instanceof NextResponse) {
    return false; // Error response means auth was required but failed
  }
  
  return authResult.userId === ''; // Empty userId means auth was skipped
}

