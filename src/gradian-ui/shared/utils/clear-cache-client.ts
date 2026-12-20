'use client';

/**
 * Client helper for POST/GET /api/schemas/clear-cache with traceable initiator.
 *
 * Chrome Network "Initiator" is often empty for async fetch in bundled code.
 * Use Request Headers (X-Gradian-Initiator) and the console trace from this module.
 */

export const CLEAR_CACHE_PATH = '/api/schemas/clear-cache';
export const CLEAR_CACHE_ALL_PATH = '/api/schemas/clear-cache/all';
export const CLEAR_CACHE_INITIATOR_HEADER = 'X-Gradian-Initiator';
export const CLEAR_CACHE_REASON_HEADER = 'X-Gradian-Initiator-Reason';

export type ClearCacheScope = 'user' | 'all';

export type FetchSchemaClearCacheOptions = {
  /** Short stable id, e.g. "logout-flow", "tenant-selector" */
  initiator: string;
  /** Optional detail (logout reason, user action, etc.) */
  reason?: string;
  /** `user` = session Redis only; `all` = full catalog + Redis wipe */
  scope?: ClearCacheScope;
  method?: 'GET' | 'POST';
  searchParams?: URLSearchParams | string;
  body?: BodyInit | null;
  headers?: HeadersInit;
  credentials?: RequestCredentials;
};

function resolveClearCachePath(scope: ClearCacheScope = 'user'): string {
  return scope === 'all' ? CLEAR_CACHE_ALL_PATH : CLEAR_CACHE_PATH;
}

function resolveClearCacheUrl(
  initiator: string,
  scope: ClearCacheScope = 'user',
  searchParams?: URLSearchParams | string,
): string {
  const params = new URLSearchParams(typeof searchParams === 'string' ? searchParams : searchParams?.toString());
  params.set('_gi', initiator);
  const qs = params.toString();
  const path = resolveClearCachePath(scope);
  return qs ? `${path}?${qs}` : path;
}

function logClearCacheInitiator(initiator: string, reason?: string): void {
  if (process.env.NODE_ENV === 'production') return;
  const label = reason ? `[clear-cache] ${initiator} — ${reason}` : `[clear-cache] ${initiator}`;
  console.groupCollapsed(label);
  console.trace('Initiator (see also Network → Headers → X-Gradian-Initiator)');
  console.groupEnd();
}

/**
 * POST/GET clear-cache with initiator header + dev console trace.
 */
export async function fetchSchemaClearCache(
  options: FetchSchemaClearCacheOptions,
): Promise<Response> {
  const {
    initiator,
    reason,
    scope = 'user',
    method = 'POST',
    searchParams,
    body,
    credentials = 'include',
    headers: initHeaders,
  } = options;

  logClearCacheInitiator(initiator, reason);

  const headers = new Headers(initHeaders);
  headers.set(CLEAR_CACHE_INITIATOR_HEADER, initiator);
  if (reason) {
    headers.set(CLEAR_CACHE_REASON_HEADER, reason.slice(0, 240));
  }
  if (!headers.has('Content-Type') && body != null && method !== 'GET') {
    headers.set('Content-Type', 'application/json');
  }

  return fetch(resolveClearCacheUrl(initiator, scope, searchParams), {
    method,
    headers,
    credentials,
    body,
  });
}
