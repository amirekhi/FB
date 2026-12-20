/**
 * AuthGuard chrome policy for route / auth-requirement changes.
 *
 * Soft navigations between authenticated pages must never tear down the shell
 * (AuthLoadingSkeleton). Cold-load probe vs deferred is decided only on mount.
 */

export type AuthChromeNavAction = 'keep-chrome' | 'release-optional-auth';

export type AuthBootstrapMode = 'deferred' | 'probe';

/**
 * Pathname is intentionally not an input — re-resolving bootstrap on every
 * route change caused a full-page auth skeleton in production.
 */
export function resolveAuthChromeNavAction(input: {
  logoutInProgress: boolean;
  requiresAuth: boolean;
}): AuthChromeNavAction {
  if (input.logoutInProgress) return 'keep-chrome';
  if (!input.requiresAuth) return 'release-optional-auth';
  return 'keep-chrome';
}

/**
 * Whether AuthGuard may paint authenticated chrome without a blocking refresh probe.
 *
 * Recent sessionStorage / cross-tab hints alone are enough — hard refresh and
 * Turbopack remounts clear the in-memory access token but keep the tab hint.
 * Requiring a live memory token forced AuthLoadingSkeleton for the full
 * /refresh round-trip (often multi-second under load) on every remount.
 *
 * A live memory token without a hint also defers (early probe may have reseeded).
 * Cold tabs with neither hint nor token still probe fail-closed.
 */
export function canDeferAuthProbe(input: {
  hasAccessToken: boolean;
  shouldDeferFromSessionHint: boolean;
}): boolean {
  if (input.shouldDeferFromSessionHint) return true;
  return input.hasAccessToken;
}

export function resolveAuthBootstrapMode(input: {
  requireLogin: boolean;
  isPublicPath: boolean;
  hasAccessToken: boolean;
  shouldDeferFromSessionHint: boolean;
}): AuthBootstrapMode {
  if (!input.requireLogin) return 'deferred';
  if (input.isPublicPath) return 'deferred';
  return canDeferAuthProbe({
    hasAccessToken: input.hasAccessToken,
    shouldDeferFromSessionHint: input.shouldDeferFromSessionHint,
  })
    ? 'deferred'
    : 'probe';
}

/**
 * Header / AuthGuard policy when the encrypted user store has not resolved a profile.
 *
 * Waiting on persist + `/api/auth/me` prevents a false "Sign in" (ورود) flash.
 * After a definitive unauthenticated / missing-user result, send the browser to login
 * instead of painting the guest apps catalog.
 */
export type AuthMissingUserChrome =
  | 'paint-profile'
  | 'hold-skeleton'
  | 'redirect-login'
  | 'paint-sign-in';

export type SessionMeAttemptStatus = 'pending' | 'ok' | 'unauthenticated' | 'unavailable';

export function resolveMissingUserChrome(input: {
  requireLogin: boolean;
  persistHydrated: boolean;
  identityResolved: boolean;
  sessionMeStatus: SessionMeAttemptStatus;
  postLoginGrace?: boolean;
  /** After AUTH_SESSION_BOOTSTRAP_WAIT_MS on /me pending or unavailable — stop infinite skeleton. */
  unavailableHoldExpired?: boolean;
}): AuthMissingUserChrome {
  if (input.identityResolved) return 'paint-profile';
  if (!input.persistHydrated) return 'hold-skeleton';
  if (!input.requireLogin) return 'paint-sign-in';
  if (input.postLoginGrace) return 'hold-skeleton';
  if (input.sessionMeStatus === 'pending') {
    if (input.unavailableHoldExpired) return 'redirect-login';
    return 'hold-skeleton';
  }
  if (input.sessionMeStatus === 'unavailable') {
    if (input.unavailableHoldExpired) return 'redirect-login';
    return 'hold-skeleton';
  }
  return 'redirect-login';
}
