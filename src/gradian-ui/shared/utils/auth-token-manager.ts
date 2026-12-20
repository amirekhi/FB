/**
 * Client-side authentication token manager
 * 
 * Handles access token storage (memory only) and refresh token coordination.
 * Implements single-flight pattern to prevent race conditions during token refresh.
 * 
 * SECURITY:
 * - Access tokens stored in memory only (never in cookies/localStorage/sessionStorage)
 * - Refresh tokens remain in HttpOnly cookies (handled by server)
 * - Tokens cleared on refresh failure to prevent stale auth state
 * 
 * ARCHITECTURE:
 * - Single-flight refresh: Only one refresh request runs at a time
 * - Request queuing: Failed requests wait for refresh to complete
 * - Proactive refresh: renews access token before JWT exp (see PROACTIVE_REFRESH_LEAD_MS)
 * - Cross-tab sync: BroadcastChannel notifies other tabs when refresh succeeds
 */

import { loggingCustom } from './logging-custom';
import { LogType } from '../configs/log-config';
import { buildLoginRedirectUrl } from './login-redirect.util';
import { REQUIRE_LOGIN } from '../configs/env-config';
import { handleForceLogout, isLogoutInProgress } from './auth-events';
import { apiRequest } from './api';
import { IDLE_TIMEOUT_MS, PROACTIVE_REFRESH_LEAD_MS } from '@/gradian-ui/shared/configs/session-config';
import {
  isUserIdleExceeded,
  shouldEnforceIdleLogout,
  touchUserActivity,
} from './user-activity';
import { waitForAuthSessionBootstrap, isWithinPostLoginAuthGrace } from './auth-session-bootstrap';
import { retryRefreshSessionAfterRace, probeSessionViaRefresh } from './auth-guard-session.util';
import {
  broadcastAccessTokenRefreshed,
  clearAccessTokenBroadcastStorage,
  subscribeAccessTokenRefresh,
} from './auth-tab-sync.util';

type QueuedRequest = {
  resolve: (token: string | null) => void;
  reject: (error: Error) => void;
};

/**
 * Custom error class for rate limiting
 * Allows API client to distinguish rate limit errors from auth errors
 */
export class RateLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RateLimitError';
    Object.setPrototypeOf(this, RateLimitError.prototype);
  }
}

class AuthTokenManager {
  // Access token stored in memory only (never persisted)
  private accessToken: string | null = null;
  
  // Single-flight refresh coordination
  private refreshPromise: Promise<string | null> | null = null;
  
  // Queue of requests waiting for token refresh
  private queuedRequests: QueuedRequest[] = [];
  
  // Flag to prevent infinite refresh loops
  private isRefreshing: boolean = false;
  
  // Rate limiting: track when we last received 429 and cooldown period
  private lastRateLimitError: number | null = null;
  private rateLimitCooldownMs: number = 60000; // 60 seconds default cooldown
  private rateLimitRetryCount: number = 0;

  private proactiveRefreshTimer: ReturnType<typeof setTimeout> | null = null;
  private tabSyncUnsubscribe: (() => void) | null = null;
  private applyingPeerTabToken = false;

  constructor() {
    this.ensureTabSyncListener();
  }

  private ensureTabSyncListener(): void {
    if (typeof window === 'undefined' || this.tabSyncUnsubscribe) return;
    this.tabSyncUnsubscribe = subscribeAccessTokenRefresh((token) => {
      if (isLogoutInProgress()) return;
      this.applyAccessTokenFromPeerTab(token);
    });
  }

  private clearProactiveRefreshTimer(): void {
    if (this.proactiveRefreshTimer) {
      clearTimeout(this.proactiveRefreshTimer);
      this.proactiveRefreshTimer = null;
    }
  }

  private scheduleProactiveRefresh(token: string): void {
    this.clearProactiveRefreshTimer();
    if (!REQUIRE_LOGIN || typeof window === 'undefined') return;

    const exp = this.decodeTokenExpiration(token);
    if (!exp) return;

    const refreshAtMs = exp * 1000 - PROACTIVE_REFRESH_LEAD_MS;
    const delayMs = refreshAtMs - Date.now();
    if (delayMs <= 0) {
      queueMicrotask(() => {
        void this.runProactiveRefresh();
      });
      return;
    }

    this.proactiveRefreshTimer = setTimeout(() => {
      void this.runProactiveRefresh();
    }, delayMs);

    loggingCustom(LogType.CLIENT_LOG, 'debug', `[AUTH_TOKEN] Proactive refresh scheduled ${JSON.stringify({
      delayMs,
      leadMs: PROACTIVE_REFRESH_LEAD_MS,
    })}`);
  }

  private async runProactiveRefresh(): Promise<void> {
    if (this.isOnLoginPage() || isLogoutInProgress() || this.refreshPromise) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (REQUIRE_LOGIN && shouldEnforceIdleLogout(IDLE_TIMEOUT_MS)) return;

    loggingCustom(LogType.CLIENT_LOG, 'log', '[AUTH_TOKEN] Proactive refresh — access token nearing expiry');
    try {
      await this.refreshAccessToken();
    } catch {
      // Transient failures are handled inside performRefresh; do not force logout here.
    }
  }

  /** Apply token from another tab without re-broadcasting or cache warm. */
  private applyAccessTokenFromPeerTab(token: string): void {
    this.applyingPeerTabToken = true;
    try {
      this.accessToken = token;
      this.scheduleProactiveRefresh(token);
      touchUserActivity();
      loggingCustom(LogType.CLIENT_LOG, 'log', '[AUTH_TOKEN] Access token synced from peer tab');
    } finally {
      this.applyingPeerTabToken = false;
    }
  }

  /**
   * Get current access token from memory
   * Returns null if no token is stored
   */
  getAccessToken(): string | null {
    const hasToken = this.accessToken !== null;
    loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TOKEN] getAccessToken() ${JSON.stringify({
      hasToken,
      tokenLength: this.accessToken?.length || 0,
      tokenPreview: this.accessToken ? `${this.accessToken.substring(0, 20)}...` : null,
    })}`);
    return this.accessToken;
  }

  /**
   * Set access token in memory
   * Called after successful login or token refresh
   * 
   * IMPORTANT: Access token is stored in MEMORY ONLY (not in cookies/localStorage)
   * This is a security best practice - tokens in memory are cleared on page refresh
   */
  setAccessToken(token: string | null): void {
    const hadToken = this.accessToken !== null;
    this.accessToken = token;
    this.clearProactiveRefreshTimer();
    
    let expirationInfo: { expiresAt?: string; expiresInSeconds?: number } = {};
    if (token) {
      const exp = this.decodeTokenExpiration(token);
      if (exp) {
        const now = Math.floor(Date.now() / 1000);
        const expiresInSeconds = exp - now;
        expirationInfo = {
          expiresAt: new Date(exp * 1000).toISOString(),
          expiresInSeconds: expiresInSeconds > 0 ? expiresInSeconds : 0,
        };
      }
      touchUserActivity();
      this.scheduleProactiveRefresh(token);

      if (!this.applyingPeerTabToken) {
        broadcastAccessTokenRefreshed(token);
        // Warm critical IndexedDB-backed caches after login / token refresh.
        void apiRequest<any>('/api/data/application-config/application-config');
      }
    }
    
    loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TOKEN] setAccessToken() ${JSON.stringify({
      hadToken,
      hasToken: token !== null,
      tokenLength: token?.length || 0,
      tokenPreview: token ? `${token.substring(0, 20)}...` : null,
      storage: 'MEMORY_ONLY (not in cookies/localStorage)',
      ...expirationInfo,
    })}`);
  }

  /**
   * Clear access token from memory
   * Called on logout or refresh failure
   */
  clearAccessToken(): void {
    const hadToken = this.accessToken !== null;
    this.accessToken = null;
    this.clearProactiveRefreshTimer();

    this.queuedRequests.forEach(({ resolve }) => {
      resolve(null);
    });
    this.queuedRequests = [];
    this.refreshPromise = null;
    this.isRefreshing = false;

    clearAccessTokenBroadcastStorage();

    loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TOKEN] clearAccessToken() ${JSON.stringify({
      hadToken,
      reason: 'Token cleared from memory',
    })}`);
  }

  /**
   * Check if refresh token exists in HttpOnly cookie
   * Uses document.cookie check (refresh token is HttpOnly, so this is a best-effort check)
   * Actual validation happens server-side
   */
  private hasRefreshToken(): boolean {
    // HttpOnly cookies are not accessible via JavaScript
    // This is a best-effort check - actual validation happens server-side
    // We assume refresh token exists if we're attempting to refresh
    return true;
  }

  /**
   * Decode JWT token to check expiration (client-side, no signature verification)
   * Returns expiration timestamp in seconds, or null if token is invalid or has no exp claim
   */
  private decodeTokenExpiration(token: string): number | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) {
        return null;
      }

      // Decode the payload (second part)
      const payload = parts[1];
      // Add padding if needed
      let base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
      while (base64.length % 4) {
        base64 += '=';
      }

      const decoded = atob(base64);
      const parsed = JSON.parse(decoded) as { exp?: number };
      
      return parsed.exp || null;
    } catch (error) {
      loggingCustom(LogType.CLIENT_LOG, 'warn', `[AUTH_TOKEN] Failed to decode token expiration ${JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
      })}`);
      return null;
    }
  }

  /**
   * Check if access token is expired
   * Returns true if expired, false if valid, null if cannot determine
   */
  private isTokenExpired(token: string): boolean | null {
    const exp = this.decodeTokenExpiration(token);
    if (exp === null) {
      return null; // Cannot determine
    }

    const now = Math.floor(Date.now() / 1000);
    const isExpired = exp < now;
    
    if (isExpired) {
      const expiredSecondsAgo = now - exp;
      loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TOKEN] Token is expired ${JSON.stringify({
        expirationTime: new Date(exp * 1000).toISOString(),
        currentTime: new Date(now * 1000).toISOString(),
        expiredSecondsAgo,
        exp,
        now,
      })}`);
    } else {
      const expiresInSeconds = exp - now;
      loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TOKEN] Token is valid ${JSON.stringify({
        expirationTime: new Date(exp * 1000).toISOString(),
        currentTime: new Date(now * 1000).toISOString(),
        expiresInSeconds,
        exp,
        now,
      })}`);
    }

    return isExpired;
  }

  /**
   * Refresh access token using refresh token from HttpOnly cookie
   * Implements single-flight pattern: only one refresh runs at a time
   * Queues concurrent requests while refresh is in progress
   */
  async refreshAccessToken(): Promise<string | null> {
    loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TOKEN] refreshAccessToken() called ${JSON.stringify({
      isOnLoginPage: this.isOnLoginPage(),
      hasRefreshPromise: this.refreshPromise !== null,
      isRefreshing: this.isRefreshing,
      queuedRequests: this.queuedRequests.length,
      requireLogin: REQUIRE_LOGIN,
    })}`);

    // Don't refresh if we're on login page (prevents redirect loops)
    if (this.isOnLoginPage()) {
      loggingCustom(LogType.CLIENT_LOG, 'log', '[AUTH_TOKEN] refreshAccessToken() skipped - on login page');
      return null;
    }

    // If refresh is already in progress, wait for it
    if (this.refreshPromise) {
      loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TOKEN] refreshAccessToken() - waiting for existing refresh ${JSON.stringify({
        queuedRequests: this.queuedRequests.length,
      })}`);
      return this.refreshPromise;
    }

    // Prevent infinite refresh loops
    if (this.isRefreshing) {
      loggingCustom(LogType.CLIENT_LOG, 'log', '[AUTH_TOKEN] refreshAccessToken() skipped - already refreshing');
      return Promise.resolve(null);
    }

    this.isRefreshing = true;
    loggingCustom(LogType.CLIENT_LOG, 'log', '[AUTH_TOKEN] refreshAccessToken() - starting new refresh');

    // Create refresh promise that all concurrent requests will share
    this.refreshPromise = this.performRefresh();

    try {
      const token = await this.refreshPromise;
      
      loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TOKEN] refreshAccessToken() - refresh completed ${JSON.stringify({
        success: token !== null,
        tokenLength: token?.length || 0,
        queuedRequestsResolved: this.queuedRequests.length,
      })}`);
      
      // Resolve all queued requests with new token
      this.queuedRequests.forEach(({ resolve }) => {
        resolve(token);
      });
      this.queuedRequests = [];
      
      return token;
    } catch (error) {
      const err = error instanceof Error ? error : new Error('Token refresh failed');
      loggingCustom(LogType.CLIENT_LOG, 'error', `[AUTH_TOKEN] refreshAccessToken() - refresh failed ${JSON.stringify({
        error: err.message,
        queuedRequestsRejected: this.queuedRequests.length,
      })}`);
      
      // Reject all queued requests
      this.queuedRequests.forEach(({ reject }) => {
        reject(err);
      });
      this.queuedRequests = [];
      
      // Clear auth state on refresh failure
      this.clearAccessToken();
      
      throw err;
    } finally {
      this.refreshPromise = null;
      this.isRefreshing = false;
      loggingCustom(LogType.CLIENT_LOG, 'log', '[AUTH_TOKEN] refreshAccessToken() - cleanup complete');
    }
  }

  /**
   * Perform actual token refresh request
   * Backend reads refresh token from HttpOnly cookie automatically
   */
  private dispatchForceLogoutIfNeeded(reason: string): void {
    if (!REQUIRE_LOGIN || isLogoutInProgress()) return;
    // Call logout directly — CustomEvent is lost if AuthEventListener has not mounted yet.
    handleForceLogout(reason, { source: 'auth-token-manager.dispatchForceLogoutIfNeeded' });
  }

  private async performRefresh(): Promise<string | null> {
    if (isLogoutInProgress()) {
      loggingCustom(LogType.CLIENT_LOG, 'log', '[AUTH_TOKEN] performRefresh() - skipped (logout in progress)');
      return null;
    }

    const startTime = Date.now();
    loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TOKEN] performRefresh() - calling /api/auth/token/refresh ${JSON.stringify({
      timestamp: new Date().toISOString(),
      refreshTokenSource: 'HttpOnly cookie (sent automatically with credentials: include)',
      coordinatedWith: 'probeSessionViaRefresh single-flight',
    })}`);

    // Do not attempt refresh if idle threshold exceeded (only when login is required)
    if (REQUIRE_LOGIN && isUserIdleExceeded(IDLE_TIMEOUT_MS)) {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        touchUserActivity();
      } else {
        loggingCustom(LogType.CLIENT_LOG, 'warn', '[AUTH_TOKEN] performRefresh() - skipped due to idle timeout');
        queueMicrotask(() => {
          if (!shouldEnforceIdleLogout(IDLE_TIMEOUT_MS)) return;
          this.dispatchForceLogoutIfNeeded('Idle timeout exceeded before refresh');
        });
        return null;
      }
    }

    try {
      let result = await probeSessionViaRefresh();
      if (!result.valid && !result.transientFailure && !result.rateLimited) {
        result = await retryRefreshSessionAfterRace();
      }

      const duration = Date.now() - startTime;

      if (result.valid && result.accessToken) {
        this.lastRateLimitError = null;
        this.rateLimitRetryCount = 0;
        this.rateLimitCooldownMs = 60000;
        loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TOKEN] performRefresh() - SUCCESS ${JSON.stringify({
          tokenStored: true,
          storageLocation: 'MEMORY (not in cookies)',
          tokenLength: result.accessToken.length,
          duration: `${duration}ms`,
        })}`);
        return result.accessToken;
      }

      if (result.rateLimited) {
        this.lastRateLimitError = Date.now();
        loggingCustom(LogType.CLIENT_LOG, 'warn', `[AUTH_TOKEN] performRefresh() - rate limited ${JSON.stringify({
          duration: `${duration}ms`,
          cooldownMs: this.rateLimitCooldownMs,
        })}`);
        return null;
      }

      if (result.transientFailure) {
        loggingCustom(LogType.CLIENT_LOG, 'warn', `[AUTH_TOKEN] performRefresh() - transient failure ${JSON.stringify({
          duration: `${duration}ms`,
          action: 'Not forcing logout',
        })}`);
        return null;
      }

      this.clearAccessToken();
      loggingCustom(LogType.CLIENT_LOG, 'warn', `[AUTH_TOKEN] performRefresh() - refresh failed (auth) ${JSON.stringify({
        reason: 'Invalid or missing refresh token',
        duration: `${duration}ms`,
        action: REQUIRE_LOGIN ? 'Calling handleForceLogout' : 'Returning null (REQUIRE_LOGIN is false)',
      })}`);
      this.dispatchForceLogoutIfNeeded('Refresh token invalid');
      return null;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.clearAccessToken();

      if (error instanceof TypeError && error.message.includes('fetch')) {
        loggingCustom(LogType.CLIENT_LOG, 'error', `[AUTH_TOKEN] performRefresh() - network error ${JSON.stringify({
          error: error.message,
          duration: `${duration}ms`,
          action: 'Not redirecting - letting caller handle',
        })}`);
        throw new Error('Network error during token refresh');
      }

      loggingCustom(LogType.CLIENT_LOG, 'error', `[AUTH_TOKEN] performRefresh() - error ${JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
        duration: `${duration}ms`,
      })}`);
      this.dispatchForceLogoutIfNeeded('Refresh error');
      throw error;
    }
  }

  /**
   * Get access token, refreshing if necessary
   * Queues request if refresh is in progress
   * Returns null if on login page (no token needed)
   * Automatically refreshes if token is expired
   */
  async getValidAccessToken(): Promise<string | null> {
    const isOnLogin = this.isOnLoginPage();
    const hasToken = this.accessToken !== null;
    
    loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TOKEN] getValidAccessToken() called ${JSON.stringify({
      isOnLoginPage: isOnLogin,
      hasTokenInMemory: hasToken,
      hasRefreshPromise: this.refreshPromise !== null,
      queuedRequests: this.queuedRequests.length,
      requireLogin: REQUIRE_LOGIN,
    })}`);

    // After login the URL is still /authentication/login, but the access token
    // is already in memory. Returning null here made ApiClient omit Authorization
    // and then POST /api/auth/token/refresh with no cookie, which force-logged out.
    if (isOnLogin) {
      if (this.accessToken && this.isTokenExpired(this.accessToken) !== true) {
        loggingCustom(
          LogType.CLIENT_LOG,
          'log',
          '[AUTH_TOKEN] getValidAccessToken() - on login page, returning in-memory token',
        );
        return this.accessToken;
      }
      loggingCustom(LogType.CLIENT_LOG, 'log', '[AUTH_TOKEN] getValidAccessToken() - skipped (on login page)');
      return null;
    }

    // Hard load: wait for AuthGuard validate before attempting client refresh.
    await waitForAuthSessionBootstrap();

    // Enforce idle timeout before attempting refresh (only when login is required)
    if (REQUIRE_LOGIN && isUserIdleExceeded(IDLE_TIMEOUT_MS)) {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        touchUserActivity();
      } else {
        loggingCustom(LogType.CLIENT_LOG, 'warn', '[AUTH_TOKEN] getValidAccessToken() - idle threshold exceeded, scheduling logout check');
        queueMicrotask(() => {
          if (!shouldEnforceIdleLogout(IDLE_TIMEOUT_MS)) return;
          this.dispatchForceLogoutIfNeeded('Idle timeout exceeded');
        });
        return null;
      }
    }

    // If we have a token, check if it's expired
    if (hasToken && this.accessToken) {
      const expired = this.isTokenExpired(this.accessToken);
      
      if (expired === true) {
        // In demo/legacy mode, keep sending the expired token so optional APIs (presence, counts)
        // can still resolve the user when external refresh is unavailable locally.
        if (!REQUIRE_LOGIN) {
          loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TOKEN] getValidAccessToken() - token expired, REQUIRE_LOGIN false — returning stale token ${JSON.stringify({
            tokenLength: this.accessToken.length,
          })}`);
          return this.accessToken;
        }
        // Token is expired - clear it and refresh
        loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TOKEN] getValidAccessToken() - token expired, clearing and refreshing ${JSON.stringify({
          tokenLength: this.accessToken.length,
        })}`);
        this.clearAccessToken();
        // Fall through to refresh logic below
      } else if (expired === false) {
        const exp = this.decodeTokenExpiration(this.accessToken);
        const nowSec = Math.floor(Date.now() / 1000);
        const expiresInSec = exp ? exp - nowSec : null;
        if (
          REQUIRE_LOGIN &&
          expiresInSec !== null &&
          expiresInSec > 0 &&
          expiresInSec * 1000 <= PROACTIVE_REFRESH_LEAD_MS &&
          !this.refreshPromise
        ) {
          loggingCustom(LogType.CLIENT_LOG, 'log', '[AUTH_TOKEN] getValidAccessToken() - token near expiry, proactive refresh');
          void this.runProactiveRefresh();
        }
        touchUserActivity();
        loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TOKEN] getValidAccessToken() - returning valid token from memory ${JSON.stringify({
          tokenLength: this.accessToken.length,
          tokenPreview: `${this.accessToken.substring(0, 20)}...`,
        })}`);
        return this.accessToken;
      } else {
        // Cannot determine expiration (invalid token format) - still return it
        // Server will reject if truly invalid and trigger 401 handling
        // Update last interaction since user is actively using the app
        touchUserActivity();
        loggingCustom(LogType.CLIENT_LOG, 'warn', `[AUTH_TOKEN] getValidAccessToken() - cannot determine expiration, returning token anyway ${JSON.stringify({
          tokenLength: this.accessToken.length,
        })}`);
        return this.accessToken;
      }
    }

    // No token in memory — when login is not required, allow anonymous API usage
    if (!REQUIRE_LOGIN) {
      loggingCustom(LogType.CLIENT_LOG, 'log', '[AUTH_TOKEN] getValidAccessToken() - no token and REQUIRE_LOGIN is false, returning null');
      return null;
    }

    // No token or token expired - check if refresh token exists
    if (!this.hasRefreshToken()) {
      loggingCustom(LogType.CLIENT_LOG, 'warn', '[AUTH_TOKEN] getValidAccessToken() - no refresh token, redirecting to login');
      this.redirectToLogin();
      return null;
    }

    // If refresh is in progress, queue this request
    if (this.refreshPromise) {
      loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TOKEN] getValidAccessToken() - refresh in progress, queuing request ${JSON.stringify({
        queuePosition: this.queuedRequests.length + 1,
      })}`);
      return new Promise<string | null>((resolve, reject) => {
        this.queuedRequests.push({ resolve, reject });
      });
    }

    // Start refresh
    loggingCustom(LogType.CLIENT_LOG, 'log', '[AUTH_TOKEN] getValidAccessToken() - no valid token, starting refresh');
    return this.refreshAccessToken();
  }

  /**
   * Handle 401 response by refreshing token and retrying request
   * Returns new token if refresh succeeds, null otherwise
   * Throws RateLimitError if refresh fails due to rate limiting (429)
   */
  async handleUnauthorized(): Promise<string | null> {
    loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TOKEN] handleUnauthorized() - 401 received ${JSON.stringify({
      requireLogin: REQUIRE_LOGIN,
    })}`);

    if (isLogoutInProgress()) {
      loggingCustom(LogType.CLIENT_LOG, 'log', '[AUTH_TOKEN] handleUnauthorized() - skipped (logout in progress)');
      return null;
    }

    const previousToken = this.accessToken;
    
    // Clear stale token
    this.clearAccessToken();
    
    // Check if we're in rate limit cooldown before attempting refresh
    if (this.lastRateLimitError) {
      const now = Date.now();
      const timeSinceLast429 = now - this.lastRateLimitError;
      if (timeSinceLast429 < this.rateLimitCooldownMs) {
        const remainingCooldown = Math.ceil((this.rateLimitCooldownMs - timeSinceLast429) / 1000);
        loggingCustom(LogType.CLIENT_LOG, 'warn', `[AUTH_TOKEN] handleUnauthorized() - rate limit cooldown active ${JSON.stringify({
          remainingCooldownSeconds: remainingCooldown,
        })}`);
        throw new RateLimitError(`Too many requests. Please wait ${remainingCooldown} seconds before retrying.`);
      }
    }
    
    // Attempt refresh
    const newToken = await this.refreshAccessToken();
    
    // If refresh returned null and we have a recent rate limit error, throw RateLimitError
    if (newToken === null && this.lastRateLimitError) {
      const now = Date.now();
      const timeSinceLast429 = now - this.lastRateLimitError;
      if (timeSinceLast429 < this.rateLimitCooldownMs) {
        const remainingCooldown = Math.ceil((this.rateLimitCooldownMs - timeSinceLast429) / 1000);
        throw new RateLimitError(`Too many requests. Please wait ${remainingCooldown} seconds before retrying.`);
      }
    }
    
    // Update last interaction if refresh succeeded (user is actively using the app)
    if (newToken) {
      touchUserActivity();
      loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TOKEN] handleUnauthorized() - refresh result ${JSON.stringify({
        success: true,
        tokenLength: newToken.length,
      })}`);
      return newToken;
    }

    if (previousToken && isWithinPostLoginAuthGrace()) {
      this.accessToken = previousToken;
      loggingCustom(
        LogType.CLIENT_LOG,
        'warn',
        '[AUTH_TOKEN] handleUnauthorized() - refresh failed during post-login grace; keeping login access token',
      );
      return previousToken;
    }

    loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TOKEN] handleUnauthorized() - refresh result ${JSON.stringify({
      success: false,
      tokenLength: 0,
    })}`);
    return null;
  }

  /**
   * Check if we're currently on the login page
   */
  private isOnLoginPage(): boolean {
    if (typeof window === 'undefined') {
      return false;
    }
    return window.location.pathname.startsWith('/authentication/login');
  }

  /**
   * Redirect to login page
   * Preserves current URL as returnUrl for post-login redirect
   * Does nothing if already on login page to prevent redirect loops
   */
  private redirectToLogin(): void {
    if (typeof window === 'undefined') {
      return;
    }

    // Don't redirect if already on login page (prevents infinite loops)
    if (this.isOnLoginPage()) {
      return;
    }

    const currentPath = window.location.pathname + window.location.search;
    const loginUrl = buildLoginRedirectUrl(currentPath);
    window.location.replace(loginUrl);
  }
}

// Singleton instance - shared across entire application
export const authTokenManager = new AuthTokenManager();

