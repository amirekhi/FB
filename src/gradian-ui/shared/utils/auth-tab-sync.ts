/**
 * Cross-tab authentication sync via localStorage `storage` events
 * (and BroadcastChannel mirror for environments where storage events are flaky).
 *
 * - Logout in one tab notifies others to redirect to login with their own returnUrl.
 * - Login in one tab notifies other auth tabs to redirect to their own returnUrl.
 */

'use client';

import { loggingCustom } from './logging-custom';
import { LogType } from '../configs/log-config';
import { decryptReturnUrl } from './url-encryption.util';
import { buildLoginRedirectUrl } from './login-redirect.util';
import { confirmSessionViaRefresh } from './auth-guard-session.util';
import { authTokenManager } from './auth-token-manager';
import { markLogoutInProgress } from './auth-events';

export const AUTH_TAB_SYNC_STORAGE_KEY = 'gradian:auth:tab-sync' as const;
/** BroadcastChannel name for login/logout events (not access tokens). */
export const AUTH_TAB_SYNC_EVENT_CHANNEL = 'gradian-auth-tab-events' as const;

export type AuthTabSyncEvent = 'login' | 'logout';

type AuthTabSyncPayload = {
  event: AuthTabSyncEvent;
  timestamp: number;
};

const LOGIN_REDIRECT_DELAY_MS = 500;

/** Ignore BroadcastChannel echoes in the tab that just broadcast. */
let suppressBroadcastEchoUntil = 0;
let crossTabLoginInFlight = false;

/**
 * Login destinations that must collapse to `/` after sign-in (canonical login, alias, auth root).
 */
export function isAuthLoginReturnPath(path: string): boolean {
  const [pathname] = path.split('?', 1);
  if (pathname === '/login' || pathname === '/authentication') {
    return true;
  }
  return (
    pathname.startsWith('/authentication/login') &&
    !pathname.startsWith('/authentication/login-modal')
  );
}

function isOnLoginPage(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname;
  if (path === '/login') return true;
  // login-modal is embed/postMessage-only — do not auto-redirect it.
  return path.startsWith('/authentication/login') && !path.startsWith('/authentication/login-modal');
}

/**
 * Auth routes that should leave after a sibling tab signs in
 * (login with returnUrl, or other auth pages → home).
 */
function shouldHandleCrossTabLogin(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname;
  if (!path.startsWith('/authentication/')) return false;
  if (path.startsWith('/authentication/login-modal')) return false;
  return true;
}

/**
 * Resolve the post-login redirect path from the current URL search string.
 */
export function resolvePostLoginRedirect(search: string): string {
  const params = new URLSearchParams(search);
  const encryptedReturnUrl = params.get('returnUrl');
  let redirectTo = '/';

  if (encryptedReturnUrl) {
    const decrypted = decryptReturnUrl(encryptedReturnUrl);
    if (decrypted) {
      redirectTo = decrypted;
    }
  }

  if (isAuthLoginReturnPath(redirectTo)) {
    redirectTo = '/';
  }

  return redirectTo;
}

/**
 * Build a login URL preserving the given path (or current location) as returnUrl.
 */
export function buildLoginUrlWithReturnUrl(path?: string): string {
  const pathToUse =
    path ??
    (typeof window !== 'undefined'
      ? window.location.pathname + window.location.search
      : '/');

  return buildLoginRedirectUrl(pathToUse);
}

/**
 * Redirect to login, preserving the current page as returnUrl.
 */
export function redirectToLoginWithReturnUrl(path?: string): void {
  if (typeof window === 'undefined') return;

  const pathToUse = path ?? window.location.pathname + window.location.search;
  if (isAuthLoginReturnPath(pathToUse)) {
    return;
  }

  const loginUrl = buildLoginUrlWithReturnUrl(pathToUse);
  loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TAB_SYNC] Redirecting to login: ${loginUrl}`);
  window.location.replace(loginUrl);
}

export function broadcastAuthTabSyncEvent(event: AuthTabSyncEvent): void {
  if (typeof window === 'undefined') return;

  const payload: AuthTabSyncPayload = { event, timestamp: Date.now() };
  // BC delivers to the sender too — skip handling our own echo briefly.
  suppressBroadcastEchoUntil = Date.now() + 1500;

  try {
    localStorage.setItem(AUTH_TAB_SYNC_STORAGE_KEY, JSON.stringify(payload));
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[AUTH_TAB_SYNC] Failed to broadcast ${event}: ${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel(AUTH_TAB_SYNC_EVENT_CHANNEL);
      channel.postMessage(payload);
      channel.close();
    }
  } catch (error) {
    loggingCustom(
      LogType.CLIENT_LOG,
      'warn',
      `[AUTH_TAB_SYNC] BroadcastChannel ${event} failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * Subscribe to cross-tab login/logout (storage + BroadcastChannel).
 * Returns an unsubscribe function.
 */
export function subscribeAuthTabSyncEvents(
  onEvent: (event: AuthTabSyncEvent) => void,
): () => void {
  if (typeof window === 'undefined') return () => {};

  let lastHandledTimestamp = 0;

  const dispatch = (payload: AuthTabSyncPayload | null, fromBroadcastChannel: boolean) => {
    if (!payload) return;
    if (fromBroadcastChannel && Date.now() < suppressBroadcastEchoUntil) {
      return;
    }
    // Storage + BroadcastChannel can deliver the same payload; handle once.
    if (payload.timestamp <= lastHandledTimestamp) {
      return;
    }
    lastHandledTimestamp = payload.timestamp;
    onEvent(payload.event);
  };

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== AUTH_TAB_SYNC_STORAGE_KEY || !event.newValue) return;
    dispatch(parseAuthTabSyncPayload(event.newValue), false);
  };

  window.addEventListener('storage', handleStorage);

  let channel: BroadcastChannel | null = null;
  if ('BroadcastChannel' in window) {
    try {
      channel = new BroadcastChannel(AUTH_TAB_SYNC_EVENT_CHANNEL);
      channel.onmessage = (messageEvent) => {
        const data = messageEvent.data;
        if (!data || typeof data !== 'object') return;
        const payload = data as AuthTabSyncPayload;
        if (payload.event !== 'login' && payload.event !== 'logout') return;
        if (typeof payload.timestamp !== 'number') return;
        dispatch(payload, true);
      };
    } catch {
      channel = null;
    }
  }

  return () => {
    window.removeEventListener('storage', handleStorage);
    channel?.close();
  };
}

export function parseAuthTabSyncPayload(raw: string | null): AuthTabSyncPayload | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as AuthTabSyncPayload;
    if (parsed?.event !== 'login' && parsed?.event !== 'logout') return null;
    if (typeof parsed.timestamp !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Other tabs: session was cleared elsewhere — wipe client state and redirect to login.
 * Does not call logout API (initiating tab already invalidated the session).
 */
export async function handleCrossTabLogout(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (isOnLoginPage()) return;

  if (!markLogoutInProgress()) {
    loggingCustom(LogType.CLIENT_LOG, 'log', '[AUTH_TAB_SYNC] Logout already in progress in this tab, skipping cross-tab redirect');
    return;
  }

  authTokenManager.clearAccessToken();

  try {
    const { clearClientSessionStateAfterLogout } = await import('./logout-flow');
    await Promise.race([
      clearClientSessionStateAfterLogout({ awaitIndexedDb: false }),
      new Promise<void>((resolve) => setTimeout(resolve, 1500)),
    ]);
  } catch (error) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[AUTH_TAB_SYNC] Cross-tab client cleanup failed: ${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    const { clearAccessTokenBroadcastStorage } = await import('./auth-tab-sync.util');
    clearAccessTokenBroadcastStorage();
  } catch {
    // non-fatal
  }

  redirectToLoginWithReturnUrl();
}

/**
 * After login, hard-navigate to the destination.
 * Client-side App Router navigation can race cookie propagation and trigger
 * AuthGuard / API 401 forced logout on the returnUrl page.
 *
 * When the session is already confirmed and this tab holds an access token,
 * skip the initial wait. Otherwise wait briefly for Set-Cookie, then probe
 * /refresh (with one retry). A confirmed session still continues if that probe
 * fails, so a successful login is not stranded on the login page.
 *
 * Do not POST /refresh just to confirm the cookie when this tab already holds a
 * fresh access token — that probe often fails on the login URL (cookie lag / 429)
 * and previously aborted navigation, leaving the user stuck after a successful login.
 */
export async function performPostLoginRedirect(
  redirectTo: string,
  options?: { sessionConfirmed?: boolean },
): Promise<void> {
  if (typeof window === 'undefined') return;

  let hasInMemoryAccessToken = Boolean(authTokenManager.getAccessToken());
  if (!(options?.sessionConfirmed && hasInMemoryAccessToken)) {
    await new Promise((resolve) => setTimeout(resolve, LOGIN_REDIRECT_DELAY_MS));
    hasInMemoryAccessToken = Boolean(authTokenManager.getAccessToken());
  }

  let sessionValid = hasInMemoryAccessToken;

  if (!sessionValid) {
    sessionValid = await confirmSessionViaRefresh();
    if (!sessionValid) {
      await new Promise((resolve) => setTimeout(resolve, LOGIN_REDIRECT_DELAY_MS));
      sessionValid = await confirmSessionViaRefresh();
    }
  }

  if (!sessionValid && options?.sessionConfirmed) {
    loggingCustom(
      LogType.CLIENT_LOG,
      'warn',
      `[AUTH_TAB_SYNC] Refresh cookie not confirmed after login; continuing redirect to ${redirectTo}`,
    );
    sessionValid = true;
  }

  if (!sessionValid) {
    loggingCustom(
      LogType.CLIENT_LOG,
      'warn',
      `[AUTH_TAB_SYNC] Refresh cookie not visible after login; skipping hard navigation to ${redirectTo} (would 307 back to login)`,
    );
    return;
  }

  loggingCustom(LogType.CLIENT_LOG, 'log', `[AUTH_TAB_SYNC] Post-login redirect to: ${redirectTo}`);
  window.location.replace(redirectTo);
}

/**
 * Other auth tabs: a sibling tab signed in — redirect to this tab's returnUrl
 * (login) or home (sign-up / reset / change-password).
 */
export async function handleCrossTabLogin(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (!shouldHandleCrossTabLogin()) return;
  if (crossTabLoginInFlight) return;

  crossTabLoginInFlight = true;
  try {
    try {
      const { useUserStore } = await import('@/stores/user.store');
      await useUserStore.persist.rehydrate();
    } catch {
      // non-fatal — cookies may still be valid
    }

    let sessionValid = await confirmSessionViaRefresh();
    if (!sessionValid) {
      await new Promise((resolve) => setTimeout(resolve, LOGIN_REDIRECT_DELAY_MS));
      sessionValid = await confirmSessionViaRefresh();
    }
    if (!sessionValid) {
      loggingCustom(LogType.CLIENT_LOG, 'warn', '[AUTH_TAB_SYNC] Cross-tab login: session not ready yet');
      return;
    }

    try {
      const { clearLoginCatalogCaches } = await import('./clear-login-catalog-caches');
      await clearLoginCatalogCaches();
    } catch (error) {
      loggingCustom(
        LogType.CLIENT_LOG,
        'warn',
        `[AUTH_TAB_SYNC] Cross-tab login catalog cache clear failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    try {
      const { markAuthSessionValidated, markPostLoginAuthGrace } = await import('./auth-session-bootstrap');
      markAuthSessionValidated();
      markPostLoginAuthGrace();
    } catch {
      // non-fatal
    }

    const redirectTo = isOnLoginPage()
      ? resolvePostLoginRedirect(window.location.search)
      : '/';
    await performPostLoginRedirect(redirectTo, { sessionConfirmed: true });
  } finally {
    crossTabLoginInFlight = false;
  }
}
