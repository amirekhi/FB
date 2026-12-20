/**
 * Cross-tab access token sync after refresh (BroadcastChannel only).
 * Refresh cookies are shared; access tokens live in memory per tab.
 * Never persists the access token to localStorage (shared-device risk).
 */

export const AUTH_TAB_SYNC_CHANNEL = 'gradian-auth-tab-sync';
/** Legacy key — cleared on logout / subscribe teardown; no longer written. */
export const AUTH_TAB_SYNC_STORAGE_KEY = 'gradian_auth_access_token_broadcast';

export type AuthTabSyncMessage = {
  type: 'access-token-refreshed';
  accessToken: string;
  at: number;
};

export function clearAccessTokenBroadcastStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(AUTH_TAB_SYNC_STORAGE_KEY);
  } catch {
    // ignore localStorage errors
  }
}

export function broadcastAccessTokenRefreshed(accessToken: string): void {
  if (typeof window === 'undefined' || !accessToken) return;

  const message: AuthTabSyncMessage = {
    type: 'access-token-refreshed',
    accessToken,
    at: Date.now(),
  };

  try {
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel(AUTH_TAB_SYNC_CHANNEL);
      channel.postMessage(message);
      channel.close();
    }
  } catch {
    // ignore BroadcastChannel errors (SSR, privacy mode)
  }

  // Intentionally no localStorage fallback — tokens must not touch disk.
}

export function subscribeAccessTokenRefresh(
  onToken: (accessToken: string) => void,
): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleMessage = (raw: unknown): void => {
    if (!raw || typeof raw !== 'object') return;
    const message = raw as AuthTabSyncMessage;
    if (message.type !== 'access-token-refreshed' || !message.accessToken) return;
    onToken(message.accessToken);
  };

  let channel: BroadcastChannel | null = null;
  if ('BroadcastChannel' in window) {
    channel = new BroadcastChannel(AUTH_TAB_SYNC_CHANNEL);
    channel.onmessage = (event) => handleMessage(event.data);
  }

  // Drain any leftover legacy key from older clients.
  clearAccessTokenBroadcastStorage();

  return () => {
    channel?.close();
  };
}
