/**
 * Server-side Access Token Cache
 * 
 * Stores access tokens in server memory, keyed by refresh token.
 * This provides better security than storing tokens in client-side memory.
 * 
 * Architecture:
 * - Access token stored in SERVER memory (not accessible to client JavaScript)
 * - Refresh token stored in HttpOnly cookie (sent with every request)
 * - Proxy functions use refresh token from cookie to look up access token from server memory
 * 
 * Security Benefits:
 * - Access token never exposed to client-side JavaScript (prevents XSS attacks)
 * - Only refresh token in HttpOnly cookie (XSS cannot access it)
 * - Server controls token lifecycle
 */

import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import {
  readSessionTokenFromRedis,
  removeSessionTokenFromRedis,
  writeSessionTokenToRedis,
} from '@/gradian-ui/shared/infrastructure/redis/session-token-redis.store';
import {
  resolveSourceApiRouteForLog,
  formatApiRouteLabelFromRequest,
} from '@/gradian-ui/shared/infrastructure/request-log-context';
import type { NextRequest } from 'next/server';

export type TokenCacheLogContext = {
  sourceApiRoute?: string | null;
};

/** Carried from login/refresh for SSR; IdP access tokens often omit this claim. */
export type CachedSessionEntityType = Array<{
  id: string;
  icon?: string;
  color?: string;
  label?: string;
}>;

/** Login cost center snapshot stamped on creates as `creatorCostCenter`. */
export type CachedCreatorCostCenter = {
  id: string;
  label: unknown;
};

type TokenEntry = {
  accessToken: string;
  expiresAt: number; // Unix timestamp in milliseconds
  refreshToken: string; // Used as key
  entityType?: CachedSessionEntityType;
  creatorCostCenter?: CachedCreatorCostCenter;
};

// In-memory token cache: refresh_token -> access_token mapping
// Use globalThis to persist across module reloads in serverless/edge environments
const GLOBAL_CACHE_KEY = '__GRADIAN_TOKEN_CACHE__';
const GLOBAL_CLEANUP_KEY = '__GRADIAN_TOKEN_CLEANUP_INTERVAL__';

function getTokenCache(): Map<string, TokenEntry> {
  // @ts-expect-error - globalThis may not have our cache key in types
  if (!globalThis[GLOBAL_CACHE_KEY]) {
    // @ts-expect-error - globalThis accessed with dynamic key for server-side token cache
    globalThis[GLOBAL_CACHE_KEY] = new Map<string, TokenEntry>();
    loggingCustom(
      LogType.INFRA_LOG,
      'debug',
      `[ServerTokenCache] Initialized global token cache`
    );
  }
  // @ts-expect-error - globalThis accessed with dynamic key for server-side token cache
  return globalThis[GLOBAL_CACHE_KEY];
}

// Cleanup interval: Remove expired tokens every 15 minutes
const CLEANUP_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes

/**
 * Clean up expired tokens from cache
 * Called periodically and on access
 */
function cleanupExpiredTokens(): void {
  const tokenCache = getTokenCache();
  const now = Date.now();
  const keysToDelete: string[] = [];

  for (const [refreshToken, entry] of tokenCache.entries()) {
    if (now >= entry.expiresAt) {
      keysToDelete.push(refreshToken);
    }
  }

  for (const refreshToken of keysToDelete) {
    tokenCache.delete(refreshToken);
  }

  if (keysToDelete.length > 0) {
    loggingCustom(
      LogType.INFRA_LOG,
      'log',
      `[ServerTokenCache] 🗑️ Cleaned up ${keysToDelete.length} expired token entry/entries`
    );
  }
}

/** One timer per process; started lazily on first cache use so idle workers avoid setInterval. */
function ensurePeriodicCleanupInterval(): void {
  if (typeof setInterval === 'undefined') {
    return;
  }
  // @ts-expect-error - globalThis accessed with dynamic key for cleanup interval tracking
  if (globalThis[GLOBAL_CLEANUP_KEY]) {
    return;
  }
  // @ts-expect-error - globalThis accessed with dynamic key to store cleanup interval
  globalThis[GLOBAL_CLEANUP_KEY] = setInterval(cleanupExpiredTokens, CLEANUP_INTERVAL_MS);
  // @ts-expect-error - globalThis accessed with dynamic key to read cleanup interval handle
  const handle = globalThis[GLOBAL_CLEANUP_KEY] as ReturnType<typeof setInterval>;
  if (typeof (handle as NodeJS.Timeout).unref === 'function') {
    (handle as NodeJS.Timeout).unref();
  }
  loggingCustom(
    LogType.INFRA_LOG,
    'debug',
    `[ServerTokenCache] Started periodic cleanup interval`
  );
}

/**
 * Resolve a non-expired cache entry for the given refresh token (exact key, trim, or encoding match).
 * Normalizes key to the requested `refreshToken` when a fuzzy match is found.
 */
function resolveTokenEntry(refreshToken: string): { canonicalKey: string; entry: TokenEntry } | null {
  if (!refreshToken) {
    return null;
  }

  ensurePeriodicCleanupInterval();
  cleanupExpiredTokens();

  const cache = getTokenCache();
  let entry = cache.get(refreshToken);

  if (!entry) {
    let foundEntry: TokenEntry | null = null;
    let foundKey: string | null = null;

    for (const [key, value] of cache.entries()) {
      if (key.trim() === refreshToken.trim()) {
        foundEntry = value;
        foundKey = key;
        break;
      }
      try {
        const decodedKey = decodeURIComponent(key);
        const decodedRefresh = decodeURIComponent(refreshToken);
        if (decodedKey === decodedRefresh || decodedKey === refreshToken || key === decodedRefresh) {
          foundEntry = value;
          foundKey = key;
          break;
        }
      } catch {
        // Ignore encoding errors
      }
    }

    if (foundEntry && foundKey) {
      loggingCustom(
        LogType.INFRA_LOG,
        'warn',
        `[ServerTokenCache] ⚠️ Found token with different key (encoding/whitespace mismatch). Using found entry. ${JSON.stringify({
          requestedKeyPreview: `${refreshToken.substring(0, 30)}...`,
          foundKeyPreview: `${foundKey.substring(0, 30)}...`,
          keysMatch: foundKey === refreshToken,
        })}`
      );
      cache.delete(foundKey);
      cache.set(refreshToken, foundEntry);
      entry = foundEntry;
    }
  }

  if (!entry) {
    return null;
  }

  const now = Date.now();
  if (now >= entry.expiresAt) {
    cache.delete(refreshToken);
    loggingCustom(
      LogType.INFRA_LOG,
      'log',
      `[ServerTokenCache] ⏰ Access token expired, removed from cache for refresh token: ${refreshToken.substring(0, 30)}...`
    );
    return null;
  }

  return { canonicalKey: refreshToken, entry };
}

/**
 * Session fields cached alongside the access token (for SSR user profile).
 */
export function getTokenCacheEntry(refreshToken: string | null | undefined): TokenEntry | null {
  if (!refreshToken?.trim()) {
    return null;
  }
  return resolveTokenEntry(refreshToken.trim())?.entry ?? null;
}

/**
 * Store access token in server memory, keyed by refresh token
 *
 * @param refreshToken - Refresh token (used as key)
 * @param accessToken - Access token to store
 * @param expiresIn - Token expiration time in seconds
 * @param session - Optional fields from login; merged with any existing cache value
 */
export function storeAccessToken(
  refreshToken: string,
  accessToken: string,
  expiresIn: number,
  session?: {
    entityType?: CachedSessionEntityType;
    creatorCostCenter?: CachedCreatorCostCenter;
  }
): void {
  ensurePeriodicCleanupInterval();

  if (!refreshToken || !accessToken) {
    loggingCustom(
      LogType.INFRA_LOG,
      'warn',
      `[ServerTokenCache] ⚠️ Cannot store token: missing refreshToken or accessToken`
    );
    return;
  }

  const tokenCache = getTokenCache();
  const expiresAt = Date.now() + expiresIn * 1000;

  const existing = resolveTokenEntry(refreshToken);
  const entityType =
    session?.entityType?.length ? session.entityType : existing?.entry.entityType;
  const creatorCostCenter =
    session?.creatorCostCenter?.id?.trim()
      ? {
          id: session.creatorCostCenter.id.trim(),
          label: session.creatorCostCenter.label ?? session.creatorCostCenter.id.trim(),
        }
      : existing?.entry.creatorCostCenter;

  tokenCache.set(refreshToken, {
    accessToken,
    expiresAt,
    refreshToken,
    ...(entityType?.length ? { entityType } : {}),
    ...(creatorCostCenter?.id ? { creatorCostCenter } : {}),
  });

  void writeSessionTokenToRedis(refreshToken, {
    accessToken,
    expiresAt,
    ...(entityType?.length ? { entityType } : {}),
    ...(creatorCostCenter?.id ? { creatorCostCenter } : {}),
  });

  loggingCustom(
    LogType.INFRA_LOG,
    'log',
    `[ServerTokenCache] ✅ Stored access token in server memory ${JSON.stringify({
      refreshTokenPreview: `${refreshToken.substring(0, 30)}...`,
      accessTokenLength: accessToken.length,
      expiresIn: `${expiresIn}s`,
      expiresAt: new Date(expiresAt).toISOString(),
      cacheSize: tokenCache.size,
      usingGlobalCache: true,
      hasEntityType: !!entityType?.length,
      hasCreatorCostCenter: !!creatorCostCenter?.id,
    })}`
  );

  cleanupExpiredTokens();
}

function resolveLogSource(
  logContext?: TokenCacheLogContext,
  request?: Pick<NextRequest, 'headers' | 'method' | 'nextUrl'>,
): string | null {
  return resolveSourceApiRouteForLog(logContext?.sourceApiRoute, request);
}

/**
 * Get access token from server memory using refresh token
 *
 * @param refreshToken - Refresh token (used as key)
 * @param logContext - Optional route label for infra logs (pass when NextRequest is available)
 * @returns Access token if found and not expired, null otherwise
 */
export function getAccessToken(
  refreshToken: string,
  logContext?: TokenCacheLogContext,
): string | null {
  if (!refreshToken) {
    return null;
  }

  const sourceApiRoute = resolveLogSource(logContext);

  ensurePeriodicCleanupInterval();

  const cache = getTokenCache();
  cleanupExpiredTokens();

  loggingCustom(
    LogType.INFRA_LOG,
    'debug',
    `[ServerTokenCache] Looking up access token ${JSON.stringify({
      sourceApiRoute,
      refreshTokenPreview: `${refreshToken.substring(0, 30)}...`,
      refreshTokenLength: refreshToken.length,
      cacheSize: cache.size,
      cacheKeys: Array.from(cache.keys()).map((k) => `${k.substring(0, 30)}...`),
      usingGlobalCache: true,
    })}`
  );

  const resolved = resolveTokenEntry(refreshToken);
  if (!resolved) {
    loggingCustom(
      LogType.INFRA_LOG,
      'debug',
      `[ServerTokenCache] ❌ Access token not found in cache for refresh token: ${refreshToken.substring(0, 30)}... ${JSON.stringify({
        sourceApiRoute,
      })}`
    );
    return null;
  }

  const { entry } = resolved;
  const now = Date.now();
  const timeUntilExpiry = entry.expiresAt - now;
  loggingCustom(
    LogType.INFRA_LOG,
    'debug',
    `[ServerTokenCache] ✅ Retrieved access token from server memory ${JSON.stringify({
      sourceApiRoute,
      refreshTokenPreview: `${refreshToken.substring(0, 30)}...`,
      accessTokenLength: entry.accessToken.length,
      expiresIn: `${Math.floor(timeUntilExpiry / 1000)}s`,
      cacheSize: cache.size,
      usingGlobalCache: true,
    })}`
  );

  return entry.accessToken;
}

/** Look up access token with route label derived from NextRequest. */
export function getAccessTokenForRequest(
  request: Pick<NextRequest, 'headers' | 'method' | 'nextUrl'>,
  refreshToken: string,
): string | null {
  return getAccessToken(refreshToken, {
    sourceApiRoute: formatApiRouteLabelFromRequest(request as NextRequest),
  });
}

/** Async cache lookup with route label derived from NextRequest. */
export async function getAccessTokenAsyncForRequest(
  request: Pick<NextRequest, 'headers' | 'method' | 'nextUrl'>,
  refreshToken: string,
): Promise<string | null> {
  return getAccessTokenAsync(refreshToken, {
    sourceApiRoute: formatApiRouteLabelFromRequest(request as NextRequest),
  });
}

/**
 * Resolve access token from in-memory cache, then Redis (multi-instance).
 */
export async function getAccessTokenAsync(
  refreshToken: string,
  logContext?: TokenCacheLogContext,
): Promise<string | null> {
  const sync = getAccessToken(refreshToken, logContext);
  if (sync) {
    return sync;
  }
  const fromRedis = await readSessionTokenFromRedis(refreshToken);
  if (!fromRedis) {
    return null;
  }
  storeAccessToken(
    refreshToken,
    fromRedis.accessToken,
    Math.max(1, Math.floor((fromRedis.expiresAt - Date.now()) / 1000)),
    {
      ...(fromRedis.entityType?.length ? { entityType: fromRedis.entityType } : {}),
      ...(fromRedis.creatorCostCenter?.id
        ? { creatorCostCenter: fromRedis.creatorCostCenter }
        : {}),
    },
  );
  return fromRedis.accessToken;
}

/**
 * Remove access token from server memory
 * Called on logout or when token is invalidated
 * 
 * @param refreshToken - Refresh token (used as key)
 */
export function removeAccessToken(refreshToken: string): void {
  if (!refreshToken) {
    return;
  }

  ensurePeriodicCleanupInterval();

  const tokenCache = getTokenCache();
  const deleted = tokenCache.delete(refreshToken);
  void removeSessionTokenFromRedis(refreshToken);
  void import('@/gradian-ui/shared/infrastructure/redis/session-view-as-redis.store')
    .then((m) => m.removeSessionViewAs(refreshToken))
    .catch(() => undefined);
  
  if (deleted) {
    loggingCustom(
      LogType.INFRA_LOG,
      'log',
      `[ServerTokenCache] 🗑️ Removed access token from server memory for refresh token: ${refreshToken.substring(0, 30)}...`
    );
  }
}

/**
 * Update access token when refresh token is rotated
 * 
 * @param oldRefreshToken - Old refresh token (to remove)
 * @param newRefreshToken - New refresh token (to use as new key)
 * @param accessToken - New access token
 * @param expiresIn - Token expiration time in seconds
 */
export function updateTokenOnRefresh(
  oldRefreshToken: string,
  newRefreshToken: string,
  accessToken: string,
  expiresIn: number
): void {
  const prev =
    oldRefreshToken.trim().length > 0 ? resolveTokenEntry(oldRefreshToken.trim()) : null;
  const preservedEntityType = prev?.entry.entityType;
  const preservedCreatorCostCenter = prev?.entry.creatorCostCenter;

  if (oldRefreshToken) {
    removeAccessToken(oldRefreshToken);
  }

  storeAccessToken(newRefreshToken, accessToken, expiresIn, {
    ...(preservedEntityType?.length ? { entityType: preservedEntityType } : {}),
    ...(preservedCreatorCostCenter?.id
      ? { creatorCostCenter: preservedCreatorCostCenter }
      : {}),
  });
}

/**
 * Get cache statistics (for debugging)
 */
export function getCacheStats(): {
  size: number;
  entries: Array<{ refreshTokenPreview: string; expiresAt: string; timeUntilExpiry: string }>;
} {
  ensurePeriodicCleanupInterval();
  cleanupExpiredTokens();
  
  const tokenCache = getTokenCache();
  const entries = Array.from(tokenCache.entries()).map(([refreshToken, entry]) => {
    const now = Date.now();
    const timeUntilExpiry = entry.expiresAt - now;
    return {
      refreshTokenPreview: `${refreshToken.substring(0, 30)}...`,
      expiresAt: new Date(entry.expiresAt).toISOString(),
      timeUntilExpiry: `${Math.floor(timeUntilExpiry / 1000)}s`,
    };
  });

  return {
    size: tokenCache.size,
    entries,
  };
}

