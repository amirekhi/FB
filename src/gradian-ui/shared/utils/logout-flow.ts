/**
 * Centralized logout flow utility
 * 
 * This module provides a single source of truth for logout functionality,
 * preventing code duplication across the application.
 * 
 * SECURITY:
 * - Calls logout API to invalidate server-side session
 * - Clears all authentication tokens and cookies
 * - Clears all persisted stores (localStorage, Zustand stores)
 * - Ensures complete cleanup even if API call fails
 */

'use client';

import { AUTH_CONFIG } from '../configs/auth-config';
import { loggingCustom } from './logging-custom';
import { LogType } from '../configs/log-config';
import { authTokenManager } from './auth-token-manager';
import { resetAuthSessionValidated } from './auth-session-bootstrap';
import { markLogoutInProgress, resetLogoutInProgress } from './auth-events';
import { broadcastAuthTabSyncEvent, redirectToLoginWithReturnUrl } from './auth-tab-sync';
import { shouldEnforceIdleLogout } from './user-activity';
import { clearLegacyAppStateCookiesClient, expireClientCookie } from './legacy-app-cookies';
import { fetchSchemaClearCache } from './clear-cache-client';
import { AUTH_TAB_SYNC_STORAGE_KEY as ACCESS_TOKEN_BROADCAST_KEY } from './auth-tab-sync.util';
import { flushRealtimeConnections } from '@/gradian-ui/websocket-management/realtime-subscription-manager';

/**
 * Clear all auth-related cookies by setting them to expire
 */
function clearAuthCookies(): void {
  if (typeof document === 'undefined') return;

  const cookiesToClear = [
    AUTH_CONFIG.ACCESS_TOKEN_COOKIE,
    AUTH_CONFIG.REFRESH_TOKEN_COOKIE,
    AUTH_CONFIG.SESSION_TOKEN_COOKIE,
    AUTH_CONFIG.USER_SESSION_ID_COOKIE,
    'access_token', // Legacy fallback
    'refresh_token', // Legacy fallback
  ];

  cookiesToClear.forEach((cookieName) => {
    try {
      expireClientCookie(cookieName);
    } catch (error) {
      loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] Failed to clear cookie: ${cookieName} ${JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
      })}`);
    }
  });

  clearLegacyAppStateCookiesClient();
}

/**
 * Clear all important localStorage keys
 */
function clearLocalStorageStores(): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;

  const keysToRemove = [
    // Plain persisted store keys (legacy / fallback)
    'user-store',
    'company-store',
    'menu-items-store',
    'tenant-store',
    'language-store',
    // Encrypted persisted store keys used by createEncryptedStorage (authoritative)
    'encrypted:user-store',
    'encrypted:company-store',
    'encrypted:menu-items-store',
    'encrypted:tenant-store',
    'encrypted:language-store',
    'access_token', // Legacy
    'refresh_token', // Legacy
    'last_interaction', // Idle timeout tracking
    'graph-viewer-data', // Legacy graph handoff (migrated to IndexedDB)
    ACCESS_TOKEN_BROADCAST_KEY, // Cross-tab access token broadcast (must not linger)
  ];

  keysToRemove.forEach((key) => {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] Failed to remove localStorage key: ${key} ${JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
      })}`);
    }
  });
}

/**
 * Clear in-memory access token
 */
function clearInMemoryAccessToken(): void {
  try {
    authTokenManager.clearAccessToken();
    loggingCustom(LogType.CLIENT_LOG, 'log', '[LOGOUT_FLOW] In-memory access token cleared');
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] Failed to clear in-memory access token ${JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
    })}`);
  }
}

/**
 * Clear all Zustand stores
 */
async function clearZustandStores(): Promise<void> {
  try {
    const { useUserStore } = require('@/stores/user.store');
    useUserStore.getState().clearUser();
    loggingCustom(LogType.CLIENT_LOG, 'log', '[LOGOUT_FLOW] User store cleared');
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] Failed to clear user store ${JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
    })}`);
  }

  try {
    const { useViewAsStore } = require('@/stores/view-as.store');
    useViewAsStore.getState().clearViewAs();
    loggingCustom(LogType.CLIENT_LOG, 'log', '[LOGOUT_FLOW] View-as store cleared');
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] Failed to clear view-as store ${JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
    })}`);
  }

  try {
    const { resetMeHydrateCoalesce } = require('@/gradian-ui/shared/utils/auth-session-user.util');
    resetMeHydrateCoalesce();
    const { resetViewAsHydrateCoalesce } = require('@/gradian-ui/shared/utils/view-as-session.util');
    resetViewAsHydrateCoalesce();
  } catch {
    // non-fatal
  }

  try {
    const { useFeatureAccessStore } = require('@/stores/feature-access.store');
    useFeatureAccessStore.getState().reset();
    loggingCustom(LogType.CLIENT_LOG, 'log', '[LOGOUT_FLOW] Feature access store reset');
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] Failed to refresh feature access ${JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
    })}`);
  }

  try {
    const { useProcessFlowEligibilityStore } = require('@/stores/process-flow-eligibility.store');
    useProcessFlowEligibilityStore.getState().reset();
    const {
      resetProcessFlowEligibilityEnsureDedupe,
    } = require('@/domains/process-flow/utils/ensure-process-flow-eligibility.util');
    resetProcessFlowEligibilityEnsureDedupe();
    loggingCustom(LogType.CLIENT_LOG, 'log', '[LOGOUT_FLOW] Process flow eligibility store reset');
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] Failed to reset process flow eligibility ${JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
    })}`);
  }

  try {
    const { clearProcessFlowEligibilityCache } = require('@/gradian-ui/indexdb-manager/process-flow-eligibility-cache');
    void clearProcessFlowEligibilityCache();
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] Failed to clear process flow eligibility cache ${JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
    })}`);
  }

  try {
    const { useCompanyStore } = require('@/stores/company.store');
    useCompanyStore.getState().clearSelectedCompany();
    loggingCustom(LogType.CLIENT_LOG, 'log', '[LOGOUT_FLOW] Company store cleared');
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] Failed to clear company store ${JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
    })}`);
  }

  try {
    const { clearCompanySelectorResolvedOptionsCache } = require('@/gradian-ui/shared/utils/company-bootstrap');
    if (typeof clearCompanySelectorResolvedOptionsCache === 'function') {
      clearCompanySelectorResolvedOptionsCache();
    }
    loggingCustom(LogType.CLIENT_LOG, 'log', '[LOGOUT_FLOW] Company selector resolved options cache cleared');
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] Failed to clear company selector options cache ${JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
    })}`);
  }

  try {
    const { useTenantStore } = require('@/stores/tenant.store');
    useTenantStore.getState().clearTenants();
    useTenantStore.getState().clearSelectedTenant();
    loggingCustom(LogType.CLIENT_LOG, 'log', '[LOGOUT_FLOW] Tenant store cleared');
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] Failed to clear tenant store ${JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
    })}`);
  }

  try {
    const { clearMenuItemsCache } = require('@/stores/menu-items.store');
    await clearMenuItemsCache();
    loggingCustom(LogType.CLIENT_LOG, 'log', '[LOGOUT_FLOW] Menu items cache cleared');
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] Failed to clear menu items cache ${JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
    })}`);
  }

  try {
    const { useDynamicFormContextStore } = require('@/stores/dynamic-form-context.store');
    useDynamicFormContextStore.getState().reset();
    loggingCustom(LogType.CLIENT_LOG, 'log', '[LOGOUT_FLOW] Dynamic form context store reset');
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] Failed to reset dynamic form context ${JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
    })}`);
  }
}

async function clearLogoutIndexedDbCaches(): Promise<void> {
  try {
    const graphDb = await import('@/domains/graph-designer/utils/graph-db');
    await graphDb.clearAllGraphDesignerDb();
    const outgoingKinds = await import(
      '@/domains/graph-designer/utils/graph-navigation/outgoing-kinds-cache'
    );
    await outgoingKinds.clearOutgoingKindsCache();
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] IndexedDB session cleanup failed ${JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
    })}`);
  }

  try {
    const { clearClientSchemaCache } = await import(
      '@/gradian-ui/schema-manager/utils/client-schema-cache'
    );
    await clearClientSchemaCache();
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] Client schema IndexedDB clear failed ${JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
    })}`);
  }

  try {
    const { clearSchemasSummaryCache } = await import(
      '@/gradian-ui/indexdb-manager/schemas-summary-cache'
    );
    await clearSchemasSummaryCache();
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] Schemas summary IndexedDB clear failed ${JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
    })}`);
  }

  // Shared-machine / kiosk: wipe all app KV rows (entity data caches, etc.) before redirect.
  try {
    const { clearAllIndexedDbKvStore } = await import('./indexdb-utils');
    await clearAllIndexedDbKvStore();
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] Full IndexedDB kvStore clear failed ${JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
    })}`);
  }
}

/**
 * Call client-side cache clear for user-scoped keys only (shared catalog Redis keys stay warm).
 */
function dispatchLogoutClientCacheClear(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('react-query-cache-clear', {
      detail: {
        queryKeys: ['user', 'entities'],
        skipRefetch: true,
        preserveAuthStores: true,
        clearUserIndexedDb: true,
      },
    }),
  );
}

async function callUserScopedServerCacheClear(logoutReason?: string): Promise<void> {
  loggingCustom(LogType.CLIENT_LOG, 'log', `[LOGOUT_FLOW] Clearing user-scoped server caches (${logoutReason ?? 'logout'})`);
  try {
    await fetchSchemaClearCache({
      initiator: 'logout-flow',
      reason: logoutReason,
      scope: 'user',
    });
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] User-scoped clear-cache API failed ${JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
    })}`);
  }
}

/**
 * Wipe in-memory and persisted client session state without calling logout API.
 * Used by logoutFlow and cross-tab logout handlers.
 *
 * @param options.awaitIndexedDb - When false, IndexedDB wipe is started but not awaited
 *   so forced logout can redirect without leaving authenticated chrome visible.
 */
export async function clearClientSessionStateAfterLogout(options?: {
  awaitIndexedDb?: boolean;
}): Promise<void> {
  const awaitIndexedDb = options?.awaitIndexedDb !== false;

  clearInMemoryAccessToken();
  await clearZustandStores();
  clearAuthCookies();
  clearLocalStorageStores();

  try {
    const { resetAuthGatedIndexedDbCacheIdentity } = await import('./client-auth-session.util');
    resetAuthGatedIndexedDbCacheIdentity();
  } catch {
    // non-fatal
  }

  try {
    const { clearUserRoleIdsMemoryCache } = await import(
      '@/gradian-ui/shared/utils/user-role-ids.cache'
    );
    clearUserRoleIdsMemoryCache();
  } catch {
    // non-fatal
  }

  try {
    const { clearFeatureManifestMemoryCache } = await import(
      '@/gradian-ui/shared/utils/feature-manifest.cache'
    );
    clearFeatureManifestMemoryCache();
  } catch {
    // non-fatal
  }

  if (awaitIndexedDb) {
    // Await full IndexedDB wipe so redirect cannot race past shared-device cleanup.
    await clearLogoutIndexedDbCaches();
  } else {
    // Fire-and-forget: page unload usually lets pending IDB work finish briefly.
    void clearLogoutIndexedDbCaches();
  }

  flushRealtimeConnections({ force: true });
  dispatchLogoutClientCacheClear();
}

/**
 * Call logout API endpoint to invalidate server-side session
 * Returns true if successful, false otherwise
 */
async function callLogoutAPI(timeoutMs: number = 8_000): Promise<boolean> {
  try {
    loggingCustom(LogType.CLIENT_LOG, 'log', '[LOGOUT_FLOW] Calling logout API...');

    const accessToken = authTokenManager.getAccessToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
      loggingCustom(LogType.CLIENT_LOG, 'log', '[LOGOUT_FLOW] Authorization header added for logout request');
    } else {
      loggingCustom(LogType.CLIENT_LOG, 'log', '[LOGOUT_FLOW] No access token in memory, sending logout request without Authorization header');
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId =
      controller && timeoutMs > 0
        ? window.setTimeout(() => controller.abort(), timeoutMs)
        : null;

    let response: Response;
    try {
      response = await fetch('/api/auth/logout', {
        method: 'POST',
        headers,
        credentials: 'include', // Important: send cookies with request
        signal: controller?.signal,
      });
    } finally {
      if (timeoutId != null) {
        window.clearTimeout(timeoutId);
      }
    }

    const data = await response.json().catch(() => ({}));
    
    if (response.ok && data.success) {
      loggingCustom(LogType.CLIENT_LOG, 'log', '[LOGOUT_FLOW] Logout API call successful');
      return true;
    }

    if (response.status === 401) {
      loggingCustom(LogType.CLIENT_LOG, 'log', '[LOGOUT_FLOW] Logout API returned 401 — session already ended server-side');
      return true;
    }

    loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] Logout API call failed ${JSON.stringify({
      status: response.status,
      success: data.success,
      error: data.error,
    })}`);
    return false;
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[LOGOUT_FLOW] Logout API call error ${JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
    })}`);
    return false;
  }
}

/**
 * Redirect to login page with optional return URL and notify other tabs.
 */
function redirectToLogin(currentPath?: string): void {
  if (typeof window === 'undefined') return;

  broadcastAuthTabSyncEvent('logout');
  redirectToLoginWithReturnUrl(currentPath);
}

/**
 * Unified logout flow
 * 
 * This function performs a complete logout:
 * 1. Marks logout-in-progress (authenticated UI must tear down immediately)
 * 2. Calls user-scoped clear-cache API (session Redis only) and dispatches client cache clear for user/entities queries
 * 3. Calls logout API to invalidate server-side session
 * 4. Clears in-memory access token
 * 5. Clears all Zustand stores
 * 6. Clears all auth cookies
 * 7. Clears all localStorage stores
 * 8. Redirects to login page (IndexedDB wipe is non-blocking on forced/session logout)
 * 
 * @param reason - Optional reason for logout (for logging)
 * @param skipRedirect - If true, skip redirect to login page (useful for testing or special cases)
 */
export async function logoutFlow(reason?: string, skipRedirect: boolean = false): Promise<void> {
  if (typeof window === 'undefined') {
    loggingCustom(LogType.CLIENT_LOG, 'warn', '[LOGOUT_FLOW] logoutFlow called on server, skipping');
    return;
  }

  // User-initiated logout calls performLogout directly (not via handleForceLogout).
  if (!markLogoutInProgress()) {
    loggingCustom(LogType.CLIENT_LOG, 'log', '[LOGOUT_FLOW] Logout already in progress, skipping duplicate');
    return;
  }

  const isIdleLogout =
    reason === 'Idle timeout exceeded' ||
    reason === 'Idle timeout exceeded before refresh';
  if (isIdleLogout && !shouldEnforceIdleLogout()) {
    resetLogoutInProgress();
    loggingCustom(LogType.CLIENT_LOG, 'log', '[LOGOUT_FLOW] Idle logout aborted — tab visible or recent activity');
    return;
  }

  const logoutReason = reason || 'User requested logout';
  const isUserRequestedLogout = logoutReason === 'User requested logout';
  // Forced / idle / session expiry: prefer leaving the page over waiting on IDB wipe.
  const preferQuickRedirect = !isUserRequestedLogout;
  resetAuthSessionValidated();
  if (typeof console !== 'undefined') {
    console.warn('[LOGOUT_FLOW] Logout started:', logoutReason);
  }
  loggingCustom(LogType.CLIENT_LOG, 'log', `[LOGOUT_FLOW] ========== LOGOUT STARTED ========== ${JSON.stringify({
    reason: logoutReason,
    preferQuickRedirect,
    timestamp: new Date().toISOString(),
  })}`);

  // Forced logout: strip local session + redirect immediately.
  // Network/IDB cleanup must never leave AuthSessionEndedScreen hung in production.
  if (preferQuickRedirect && !skipRedirect) {
    try {
      clearInMemoryAccessToken();
      clearAuthCookies();
      clearLocalStorageStores();
      void clearZustandStores();
      void clearLogoutIndexedDbCaches();
      flushRealtimeConnections({ force: true });
      dispatchLogoutClientCacheClear();
      void callUserScopedServerCacheClear(logoutReason);
      void callLogoutAPI(2_000);
    } catch (error) {
      loggingCustom(LogType.CLIENT_LOG, 'error', `[LOGOUT_FLOW] Quick logout cleanup error ${JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
      })}`);
    } finally {
      redirectToLogin();
    }
    return;
  }

  try {
    // Step 1: Clear user-scoped server caches while credentials still valid
    // Bound wait so a hung clear-cache cannot leave authenticated chrome on screen.
    await Promise.race([
      callUserScopedServerCacheClear(logoutReason),
      new Promise<void>((resolve) => setTimeout(resolve, 5_000)),
    ]);

    // Step 2: Call logout API (bounded — continue cleanup even if it fails/hangs)
    const apiSuccess = await callLogoutAPI(8_000);

    // Step 3–6: Clear client session state (token, stores, cookies, localStorage, websockets, RQ)
    await clearClientSessionStateAfterLogout({ awaitIndexedDb: true });
    
    loggingCustom(LogType.CLIENT_LOG, 'log', `[LOGOUT_FLOW] ========== LOGOUT CLEANUP COMPLETED ========== ${JSON.stringify({
      apiSuccess,
      preferQuickRedirect,
      reason: reason || 'User requested logout',
    })}`);
  } catch (error) {
    // Swallow errors to avoid masking redirect
    // We still want to redirect even if cleanup partially fails
    loggingCustom(LogType.CLIENT_LOG, 'error', `[LOGOUT_FLOW] Error during logout cleanup ${JSON.stringify({
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })}`);
  } finally {
    // Step 7: Redirect to login page (unless skipRedirect is true)
    if (!skipRedirect) {
      redirectToLogin();
    } else {
      loggingCustom(LogType.CLIENT_LOG, 'log', '[LOGOUT_FLOW] Skipping redirect (skipRedirect=true)');
    }
  }
}

// Export performLogout as alias for backward compatibility
export const performLogout = logoutFlow;

