'use client';

import { authTokenManager } from './auth-token-manager';
import { isLogoutInProgress } from './auth-events';

export type FetchWithAuthInit = RequestInit & {
  /** Skip Authorization header (e.g. public endpoints). */
  skipAuth?: boolean;
};

/**
 * Browser fetch that attaches the in-memory access token (Bearer) and sends cookies.
 * Use instead of raw fetch() for authenticated API routes when not going through apiRequest.
 */
export async function fetchWithAuth(
  url: string,
  init: FetchWithAuthInit = {},
): Promise<Response> {
  const { skipAuth, headers: initHeaders, credentials, ...rest } = init;
  const headers = new Headers(initHeaders);

  if (!skipAuth && !isLogoutInProgress()) {
    const token = await authTokenManager.getValidAccessToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  return fetch(url, {
    ...rest,
    headers,
    credentials: credentials ?? 'include',
  });
}
