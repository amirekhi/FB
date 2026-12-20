// Centralized auth event bus and forced logout handler
import { performLogout } from './logout-flow';
import { shouldEnforceIdleLogout } from './user-activity';
import {
  recordAuthLogoutDiagnostics,
  type AuthLogoutDiagnosticContext,
} from './auth-logout-diagnostics.util';
import { authTokenManager } from './auth-token-manager';

export enum AuthEventType {
  FORCE_LOGOUT = 'FORCE_LOGOUT',
  SESSION_EXPIRED = 'SESSION_EXPIRED',
  REQUIRE_LOGIN = 'REQUIRE_LOGIN',
}

type AuthEventDetail = {
  type: AuthEventType;
  reason?: string;
  diagnostic?: Omit<AuthLogoutDiagnosticContext, 'reason'>;
};

const AUTH_EVENT_NAME = 'gradian:auth:event';

/** Prevents concurrent logout flows and duplicate 401/refresh work while redirecting. */
let logoutInProgress = false;
const logoutInProgressListeners = new Set<() => void>();

function notifyLogoutInProgressListeners(): void {
  logoutInProgressListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Listener errors must not block logout.
    }
  });
}

export function isLogoutInProgress(): boolean {
  return logoutInProgress;
}

export function getLogoutInProgressSnapshot(): boolean {
  return logoutInProgress;
}

/** Subscribe to logout-in-progress flag changes (for tearing down authenticated UI). */
export function subscribeLogoutInProgress(listener: () => void): () => void {
  logoutInProgressListeners.add(listener);
  return () => {
    logoutInProgressListeners.delete(listener);
  };
}

/** Returns false when a logout is already running (caller should no-op). */
export function markLogoutInProgress(): boolean {
  if (logoutInProgress) return false;
  logoutInProgress = true;
  notifyLogoutInProgressListeners();
  return true;
}

export function resetLogoutInProgress(): void {
  if (!logoutInProgress) return;
  logoutInProgress = false;
  notifyLogoutInProgressListeners();
}

export function dispatchAuthEvent(
  type: AuthEventType,
  reason?: string,
  diagnostic?: Omit<AuthLogoutDiagnosticContext, 'reason'>,
) {
  if (typeof window === 'undefined') return;
  const detail: AuthEventDetail = { type, reason, diagnostic };
  window.dispatchEvent(new CustomEvent<AuthEventDetail>(AUTH_EVENT_NAME, { detail }));
}

export function subscribeToAuthEvents(callback: (detail: AuthEventDetail) => void) {
  if (typeof window === 'undefined') return () => {};

  const handler = (event: Event) => {
    const custom = event as CustomEvent<AuthEventDetail>;
    if (!custom?.detail) return;
    callback(custom.detail);
  };

  window.addEventListener(AUTH_EVENT_NAME, handler);
  return () => window.removeEventListener(AUTH_EVENT_NAME, handler);
}

/**
 * Centralized forced logout: uses the centralized logout flow utility.
 * Uses event-driven approach so callers can simply dispatch an auth event.
 */
export function handleForceLogout(reason?: string, diagnostic?: Omit<AuthLogoutDiagnosticContext, 'reason'>) {
  if (typeof window === 'undefined') return;

  const logoutReason = reason || 'Session invalid or expired';

  const isIdleLogout =
    logoutReason === 'Idle timeout exceeded' ||
    logoutReason === 'Idle timeout exceeded before refresh';
  if (isIdleLogout && !shouldEnforceIdleLogout()) {
    return;
  }

  recordAuthLogoutDiagnostics(
    {
      reason: logoutReason,
      source: diagnostic?.source ?? 'auth-events.handleForceLogout',
      ...diagnostic,
    },
    { hasAccessTokenInMemory: authTokenManager.getAccessToken() !== null },
  );

  // performLogout marks logout-in-progress synchronously before any await,
  // which tears down authenticated chrome via AuthGuard.
  performLogout(logoutReason, false).catch((error) => {
    console.error('[AUTH_EVENTS] Error during forced logout:', error);
  });
}

