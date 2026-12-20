import { ApiResponse, PaginationParams } from '../types/common';
import { handleError } from '../errors';
import { config } from '@/lib/config';
import { getCacheConfigByPath } from '@/gradian-ui/shared/configs/cache-config';
import {
  getIndexedDbCacheStrategy,
  type CacheStrategyPreResult,
  type CacheStrategyContext,
} from '@/gradian-ui/indexdb-manager/cache-strategies';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType, LOG_CONFIG } from '@/gradian-ui/shared/configs/log-config';
import { toast } from '@/components/ui/sonner';
import { getFingerprintCookie, DEVICE_FINGERPRINT_HEADER } from '@/domains/auth/utils/fingerprint-cookie.util';
import { useTenantStore } from '@/stores/tenant.store';
import { useCompanyStore } from '@/stores/company.store';
import { alignPresenceTenantDomain } from '@/domains/presence/utils/resolve-presence-tenant-domain';
import { resolveXTenantDomainHeader, resolveOrchidLookupTenantHeader } from '@/domains/auth/utils/tenant-domain-header.util';
import { authTokenManager, RateLimitError } from './auth-token-manager';
import { handleForceLogout, isLogoutInProgress } from './auth-events';
import { DEFAULT_TENANT, DEMO_MODE, REQUIRE_LOGIN } from '@/gradian-ui/shared/configs/env-config';
import { shouldServeAuthGatedIndexedDbCache } from './client-auth-session.util';
import { touchUserActivity } from './user-activity';
import {
  resolveApiErrorFromPayload,
  looksLikeHtmlResponse,
  isConnectivityOutageForToast,
} from './api-error-message.util';
import { isWithinPostLoginAuthGrace } from './auth-session-bootstrap';
import { isSchemaCatalogEndpoint } from './schema-catalog-endpoint.util';

/**
 * Force logout after an unrecoverable 401 from a protected API route.
 * Schema/data catalog 401s must tear down the session — skipping them left Guest
 * chrome mounted with apps/schemas visible after soft-allow or deferred AuthGuard.
 *
 * Only the public tenant bootstrap endpoint stays exempt (login page needs it).
 */
function isForceLogoutExemptEndpoint(endpoint: string): boolean {
  return (
    endpoint.includes('/api/data/tenants') ||
    endpoint.includes('/api/auth/') ||
    endpoint.includes('/api/health')
  );
}

function forceLogoutAfterUnauthorized(reason: string, endpoint?: string): void {
  if (!REQUIRE_LOGIN || !isBrowserEnvironment() || isLogoutInProgress()) return;
  if (endpoint && isForceLogoutExemptEndpoint(endpoint)) {
    return;
  }
  // Presence / bookmarks / engagement counts are best-effort chrome. A 401 there
  // must soft-fail — never tear down a live session that just refreshed successfully.
  if (endpoint && isOptionalAuthEndpoint(endpoint)) {
    loggingCustom(
      LogType.CLIENT_LOG,
      'warn',
      `[API_CLIENT] Skipping force logout for optional auth endpoint ${JSON.stringify({ reason, endpoint })}`,
    );
    return;
  }
  // Right after login, warmup 401s and a missing refresh cookie are common
  // (Set-Cookie may not be visible yet; refresh then fails). AuthGuard re-probes
  // after navigation — do not wipe the fresh session during grace.
  if (isWithinPostLoginAuthGrace()) {
    loggingCustom(
      LogType.CLIENT_LOG,
      'warn',
      `[API_CLIENT] Skipping force logout within post-login grace ${JSON.stringify({ reason, endpoint })}`,
    );
    return;
  }
  // Call logout directly — CustomEvent is lost if AuthEventListener has not mounted yet.
  handleForceLogout(reason, {
    source: 'api.forceLogoutAfterUnauthorized',
    lastApiStatus: 401,
    extra: endpoint ? { endpoint } : undefined,
  });
}

function redactEndpointForLog(endpoint: string): string {
  const trimmed = endpoint.trim();
  if (!trimmed) return trimmed;
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const u = new URL(trimmed);
      return `${u.pathname}`;
    }
    const q = trimmed.indexOf('?');
    return q >= 0 ? trimmed.slice(0, q) : trimmed;
  } catch {
    const q = trimmed.indexOf('?');
    return q >= 0 ? trimmed.slice(0, q) : trimmed;
  }
}

// Helper function to resolve API endpoint URL
// IMPORTANT: Always use relative URLs so requests go through Next.js API routes
// The Next.js API routes will handle proxying to external backend when demo mode is false
function resolveApiUrl(endpoint: string): string {
  // Browser: never send credentials to absolute off-origin URLs. Same-origin
  // absolute URLs are rewritten to path-only so they stay on this app origin.
  if (endpoint.startsWith('http://') || endpoint.startsWith('https://')) {
    if (typeof window !== 'undefined') {
      try {
        const parsed = new URL(endpoint);
        if (parsed.origin === window.location.origin) {
          return `${parsed.pathname}${parsed.search}${parsed.hash}`;
        }
      } catch {
        // fall through
      }
      throw new Error('Off-origin absolute API URLs are not allowed in the browser');
    }
    return endpoint;
  }

  // Always use relative URLs for /api/data and /api/schemas
  // This ensures requests go through Next.js API routes which handle proxying
  // when demo mode is false. The API routes check isDemoModeEnabled() and
  // proxy to the backend using proxyDataRequest() when needed.
  // For other endpoints, use as-is (relative URLs)
  return endpoint;
}

const isDevEnvironment = (): boolean => process.env.NODE_ENV === 'development';

const extractCallerFromStack = (): string | undefined => {
  const stack = new Error().stack;
  if (!stack) return undefined;

  const frames = stack
    .split('\n')
    .map((line) => line.trim())
    // Skip the first frames which belong to Error creation and api helpers themselves
    .slice(3);

  const callerFrame = frames.find(
    (frame) =>
      frame &&
      !frame.includes('ApiClient') &&
      !frame.includes('apiRequest') &&
      !frame.includes('api.ts')
  );

  if (!callerFrame) return undefined;

  // Frame format examples:
  // at someFunction (path:line:column)
  // at path:line:column
  const cleaned = callerFrame.replace(/^at\s+/, '');
  const parts = cleaned.split(' ');

  if (parts.length > 1) {
    return parts[0];
  }

  return cleaned;
};

const isBrowserEnvironment = (): boolean => typeof window !== 'undefined';

const headersToObject = (headers?: HeadersInit): Record<string, string> => {
  if (!headers) {
    return {};
  }

  if (headers instanceof Headers) {
    return Object.fromEntries(headers.entries());
  }

  if (Array.isArray(headers)) {
    return headers.reduce<Record<string, string>>((acc, [key, value]) => {
      acc[key] = value;
      return acc;
    }, {});
  }

  return { ...(headers as Record<string, string>) };
};

/**
 * Extracts the tenant domain for API headers.
 * Delegates to resolveXTenantDomainHeader so demo/localhost use NEXT_PUBLIC_DEFAULT_TENANT
 * (a real Genora tenant domain) instead of app-shell hosts.
 */
const getTenantDomain = (): string | undefined => {
  if (!isBrowserEnvironment()) {
    return undefined;
  }

  try {
    const selectedTenant = useTenantStore.getState().selectedTenant;
    const resolved = resolveXTenantDomainHeader(selectedTenant);
    if (resolved) {
      return alignPresenceTenantDomain(resolved);
    }

    if (DEFAULT_TENANT) {
      return alignPresenceTenantDomain(DEFAULT_TENANT);
    }

    const hostname = window.location.hostname;
    if (hostname) {
      return alignPresenceTenantDomain(hostname);
    }

    return undefined;
  } catch {
    try {
      if (DEMO_MODE && DEFAULT_TENANT) {
        return alignPresenceTenantDomain(DEFAULT_TENANT);
      }
      const fallback = window.location.hostname || undefined;
      return fallback ? alignPresenceTenantDomain(fallback) : undefined;
    } catch {
      return undefined;
    }
  }
};

const appendFingerprintHeader = (headers?: HeadersInit): HeadersInit => {
  const fingerprint = getFingerprintCookie();
  if (!fingerprint) {
    return headers ?? {};
  }

  const headerObject = headersToObject(headers);
  headerObject[DEVICE_FINGERPRINT_HEADER] = fingerprint;
  headerObject['x-fingerprint'] = fingerprint;
  return headerObject;
};

const appendTenantDomainHeader = (headers?: HeadersInit): HeadersInit => {
  const tenantDomain = getTenantDomain();
  if (!tenantDomain) {
    return headers ?? {};
  }

  const headerObject = headersToObject(headers);
  headerObject['X-Tenant-Domain'] = tenantDomain;
  return headerObject;
};

/** Orchid integration slug (e.g. aryogen) — used by lookup BFF when DNS tenant is sent. */
const appendLookupTenantHeader = (headers?: HeadersInit): HeadersInit => {
  if (!isBrowserEnvironment()) {
    return headers ?? {};
  }

  try {
    const selectedTenant = useTenantStore.getState().selectedTenant;
    const lookupTenant = resolveOrchidLookupTenantHeader(selectedTenant);
    if (!lookupTenant) {
      return headers ?? {};
    }

    const headerObject = headersToObject(headers);
    headerObject['x-lookup-tenant'] = lookupTenant;
    return headerObject;
  } catch {
    return headers ?? {};
  }
};

/**
 * Selected company id from the company selector (skipped when none or sentinel -1).
 */
const getCompanyIdForHeader = (): string | undefined => {
  if (!isBrowserEnvironment()) {
    return undefined;
  }

  try {
    const companyId = useCompanyStore.getState().getCompanyId();
    if (companyId === null || companyId === undefined || companyId === -1) {
      return undefined;
    }
    return String(companyId);
  } catch {
    return undefined;
  }
};

const appendCompanyIdHeader = (headers?: HeadersInit): HeadersInit => {
  const companyId = getCompanyIdForHeader();
  if (!companyId) {
    return headers ?? {};
  }

  const headerObject = headersToObject(headers);
  headerObject['x-company-id'] = companyId;
  return headerObject;
};

/**
 * Checks if an error is a connection/timeout error.
 * HTTP 502/503/504 alone are not enough — use {@link isConnectivityOutageForToast}
 * when a response body may carry an application-level failure message.
 */
const isConnectionError = (error: any, statusCode?: number): boolean => {
  // Check for fetch failed errors
  if (error?.message?.toLowerCase().includes('fetch failed')) {
    return true;
  }

  // Check for timeout errors
  if (error?.code === 'UND_ERR_CONNECT_TIMEOUT' || 
      error?.name === 'ConnectTimeoutError' ||
      error?.message?.toLowerCase().includes('timeout') ||
      error?.message?.toLowerCase().includes('connect timeout')) {
    return true;
  }

  // Check for network errors
  if (error?.name === 'TypeError' && error?.message?.toLowerCase().includes('failed to fetch')) {
    return true;
  }

  // Check for connection refused or connection errors
  if (error?.message?.toLowerCase().includes('connection') && 
      (error?.message?.toLowerCase().includes('refused') || 
       error?.message?.toLowerCase().includes('out') ||
       error?.message?.toLowerCase().includes('failed'))) {
    return true;
  }

  // Bare 50x with no body message → treat as connectivity (gateway/proxy).
  if (
    (statusCode === 502 || statusCode === 503 || statusCode === 504) &&
    (error == null || (typeof error?.message === 'string' && !error.message.trim()))
  ) {
    return true;
  }

  return false;
};

/**
 * Extracts server name/URL from endpoint or error
 * - For full URLs: uses the hostname
 * - For relative /api/schemas and /api/data: uses URL_SCHEMA_CRUD / URL_DATA_CRUD
 */
const extractServerName = (endpoint?: string, error?: any): string | undefined => {
  // Try to extract from endpoint if it's a full URL
  if (endpoint && (endpoint.startsWith('http://') || endpoint.startsWith('https://'))) {
    try {
      const url = new URL(endpoint);
      return url.hostname || url.host;
    } catch {
      // ignore and fall through
    }
  }

  // For relative endpoints, map to backend URLs from env (prefer NEXT_PUBLIC_* so it's available in client bundle)
  const schemaUrl = process.env.NEXT_PUBLIC_URL_SCHEMA_CRUD || process.env.URL_SCHEMA_CRUD;
  const dataUrl = process.env.NEXT_PUBLIC_URL_DATA_CRUD || process.env.URL_DATA_CRUD;

  if (endpoint && endpoint.includes('/api/schemas') && schemaUrl) {
    try {
      const url = new URL(schemaUrl);
      return url.hostname || url.host;
    } catch {
      // ignore
    }
  }

  if (endpoint && endpoint.includes('/api/data') && dataUrl) {
    try {
      const url = new URL(dataUrl);
      return url.hostname || url.host;
    } catch {
      // ignore
    }
  }
  
  // Try to extract from error message if it contains a URL
  if (error?.message) {
    const urlMatch = error.message.match(/https?:\/\/([^\s\/]+)/i);
    if (urlMatch && urlMatch[1]) {
      return urlMatch[1];
    }
  }
  
  // Try to extract from error cause if available
  if (error?.cause) {
    if (typeof error.cause === 'string') {
      const urlMatch = error.cause.match(/https?:\/\/([^\s\/]+)/i);
      if (urlMatch && urlMatch[1]) {
        return urlMatch[1];
      }
    }
  }
  
  return undefined;
};

const CONNECTION_TOAST_COOLDOWN_MS = 30_000;
const connectionToastLastShown = new Map<string, number>();

/** Dev-tools admin routes can return 403 when JWT entityType labels are stale; refresh may recover. */
function isStaleAuthRetryEndpoint(endpoint: string): boolean {
  return endpoint.includes('/api/dev-tools/');
}

/**
 * Best-effort chrome endpoints: soft-fail on 401 (never force logout).
 * They still get a single shared refresh+retry via AuthTokenManager single-flight.
 */
function isOptionalAuthEndpoint(endpoint: string): boolean {
  return (
    endpoint.includes('/api/presence') ||
    endpoint.includes('/api/engagements/notifications/count') ||
    endpoint.includes('/api/engagements/counts/batch') ||
    endpoint.includes('/api/chrome/stats') ||
    endpoint.includes('/api/bookmarks') ||
    endpoint.includes('/api/notifications/')
  );
}

/**
 * Shows a connection error toast notification (only on client side)
 * @param endpoint - Optional endpoint URL to extract server name from
 * @param error - Optional error object to extract server name from
 * @param suppress - If true, don't show the toast (useful when caller will show a more specific toast)
 */
const showConnectionErrorToast = (endpoint?: string, error?: any, suppress: boolean = false): void => {
  if (suppress || !isBrowserEnvironment()) {
    return;
  }

  const toastKey = endpoint?.split('?')[0] || 'generic';
  const now = Date.now();
  const lastShown = connectionToastLastShown.get(toastKey) ?? 0;
  if (now - lastShown < CONNECTION_TOAST_COOLDOWN_MS) {
    return;
  }
  connectionToastLastShown.set(toastKey, now);
  
  // Only extract and show endpoint/server name if ENDPOINT_LOG is enabled
  const shouldShowEndpoint = LOG_CONFIG[LogType.ENDPOINT_LOG];
  const serverName = shouldShowEndpoint ? extractServerName(endpoint, error) : undefined;
  const endpointPath = shouldShowEndpoint && endpoint && !serverName ? endpoint : undefined;
  const description = serverName 
    ? `Unable to connect to the server "${serverName}". Please check your connection and try again.`
    : endpointPath
      ? `Unable to connect to the endpoint "${endpointPath}". Please check your connection and try again.`
      : 'Unable to connect to the server. Please check your connection and try again.';
  
  toast.error('Connection is out', {
    description,
    duration: 5000,
  });
};

function normalizeEndpointWithParams(endpoint: string, params?: Record<string, any>): string {
  const [basePath, queryString = ''] = endpoint.split('?');
  const searchParams = new URLSearchParams(queryString);

  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === null) {
        return;
      }

      searchParams.delete(key);
      if (Array.isArray(value)) {
        value.forEach((item) => searchParams.append(key, String(item)));
      } else {
        searchParams.append(key, String(value));
      }
    });
  }

  const mergedQuery = searchParams.toString();
  return mergedQuery ? `${basePath}?${mergedQuery}` : basePath;
}

// Request deduplication: Track in-flight requests to prevent duplicate concurrent calls
const inFlightRequests = new Map<string, Promise<any>>();

function createRequestKey(
  normalizedEndpoint: string,
  method: string,
  params?: Record<string, any>
): string {
  // Use the already-normalized endpoint (params are already in the URL)
  // For additional deduplication, we can include a hash of params if they exist separately
  // But since normalizeEndpointWithParams already merges params into the URL,
  // the normalizedEndpoint itself is sufficient as a key
  return `${method}:${normalizedEndpoint}`;
}

function getCacheStrategyContext(
  endpoint: string,
  originalEndpoint: string,
  options?: {
    params?: Record<string, any>;
  }
): CacheStrategyContext {
  return {
    endpoint,
    originalEndpoint,
    params: options?.params,
  };
}

export class ApiClient {
  private baseURL: string;

  constructor(baseURL: string = '') {
    this.baseURL = baseURL;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit & { suppressConnectionToast?: boolean } = {},
    retryOn401: boolean = true
  ): Promise<ApiResponse<T>> {
    // Resolve the endpoint URL based on demo mode configuration
    const resolvedEndpoint = resolveApiUrl(endpoint);
    const url = `${this.baseURL}${resolvedEndpoint}`;
    // Optional chrome endpoints still soft-refresh once (single-flight); they never force logout.
    const shouldRetryOn401 = retryOn401;
    const suppressConnectionToast = options.suppressConnectionToast === true;
    const { suppressConnectionToast: _omitSuppress, ...fetchOptions } = options;
    
    // Skip auth for refresh endpoint and login to prevent loops
    const isAuthEndpoint = endpoint.includes('/api/auth/token/refresh') || 
                          endpoint.includes('/api/auth/login') ||
                          endpoint.includes('/api/auth/logout');
    
    // Don't try to get token if we're on login/auth pages (prevents redirect loops)
    const isOnAuthPage = isBrowserEnvironment() && 
      (typeof window !== 'undefined' && window.location.pathname.startsWith('/authentication/'));

    // After a successful login the URL is still /authentication/login while
    // setAccessToken / role-id warmup fire. Those calls MUST send the new Bearer
    // and may 401-retry; skipping auth here produced requireApiAuth 401 → logout loop.
    const memoryToken =
      isBrowserEnvironment() && !isAuthEndpoint
        ? authTokenManager.getAccessToken()
        : null;
    const suppressAuthOnLoginPage = isOnAuthPage && !memoryToken;
    
    let accessToken = isBrowserEnvironment() && !isAuthEndpoint && !suppressAuthOnLoginPage
      ? await authTokenManager.getValidAccessToken()
      : memoryToken;
    if (!accessToken && memoryToken) {
      accessToken = memoryToken;
    }
    if (!accessToken && isBrowserEnvironment() && !isAuthEndpoint && !isOnAuthPage) {
      accessToken = authTokenManager.getAccessToken();
    }
    
    if (isDevEnvironment()) {
      loggingCustom(LogType.CLIENT_LOG, 'log', `[API_CLIENT] request() - token retrieval ${JSON.stringify({
        endpoint: redactEndpointForLog(endpoint),
        isAuthEndpoint,
        isOnAuthPage,
        hasAccessToken: accessToken !== null,
        tokenStorage: 'MEMORY_ONLY (not in cookies)',
      })}`);
    }
    
    const requestConfig: RequestInit = {
      credentials: 'include', // Required to send HttpOnly cookies (refresh token)
      ...fetchOptions,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(fetchOptions.headers as Record<string, string> | undefined),
      },
    };

    // Add Authorization header if we have an access token
    if (accessToken) {
      (requestConfig.headers as Record<string, string>)['Authorization'] = `Bearer ${accessToken}`;
      if (isDevEnvironment()) {
        loggingCustom(LogType.CLIENT_LOG, 'log', `[API_CLIENT] request() - Authorization header added ${JSON.stringify({
          endpoint: redactEndpointForLog(endpoint),
          hasAuthorization: true,
        })}`);
      }
    } else if (isDevEnvironment()) {
      loggingCustom(LogType.CLIENT_LOG, 'log', '[API_CLIENT] request() - no Authorization header (no access token)');
    }

    requestConfig.headers = appendFingerprintHeader(requestConfig.headers);
    requestConfig.headers = appendTenantDomainHeader(requestConfig.headers);
    requestConfig.headers = appendLookupTenantHeader(requestConfig.headers);
    requestConfig.headers = appendCompanyIdHeader(requestConfig.headers);

    try {
      const response = await fetch(url, requestConfig);

      const shouldAttemptAuthRetry =
        shouldRetryOn401 &&
        !isAuthEndpoint &&
        isBrowserEnvironment() &&
        !isLogoutInProgress() &&
        !isOnAuthPage &&
        (response.status === 401 ||
          (response.status === 403 && isStaleAuthRetryEndpoint(resolvedEndpoint)));

      // Handle 401 Unauthorized (or stale 403 on dev-tools) — refresh token and retry once
      if (shouldAttemptAuthRetry) {
        loggingCustom(LogType.CLIENT_LOG, 'log', `[API_CLIENT] request() - ${response.status} received, attempting token refresh and retry ${JSON.stringify({
          endpoint,
          hadAccessToken: accessToken !== null,
        })}`);
        
        // Attempt to refresh token
        try {
          const newToken = await authTokenManager.handleUnauthorized();
          
          if (newToken) {
            loggingCustom(LogType.CLIENT_LOG, 'log', `[API_CLIENT] request() - token refreshed, retrying request ${JSON.stringify({
              endpoint,
              newTokenLength: newToken.length,
            })}`);
            
            // Retry original request with new token
            const retryConfig: RequestInit = {
              ...requestConfig,
              headers: {
                ...requestConfig.headers,
                'Authorization': `Bearer ${newToken}`,
              },
            };
            
            const retryResponse = await fetch(url, retryConfig);
            loggingCustom(LogType.CLIENT_LOG, 'log', `[API_CLIENT] request() - retry response ${JSON.stringify({
              endpoint,
              status: retryResponse.status,
              ok: retryResponse.ok,
            })}`);
            
            // Parse retry response
            const contentType = retryResponse.headers.get('content-type') || '';
            let parsed: any = null;
            try {
              if (contentType.includes('application/json')) {
                parsed = await retryResponse.json();
              } else {
                const text = await retryResponse.text();
                parsed = text ? { message: text } : {};
              }
            } catch (parseErr) {
              parsed = { message: 'Unable to parse response body' };
            }

            const responseWithStatus: ApiResponse<T> = {
              ...(parsed || {}),
              statusCode: retryResponse.status,
            };

            if (!retryResponse.ok) {
              const errorMessage = resolveApiErrorFromPayload(parsed, retryResponse.status, contentType);
              const suppressToast =
                suppressConnectionToast ||
                endpoint.includes('/api/integrations/sync') ||
                isOptionalAuthEndpoint(endpoint);
              if (retryResponse.status === 401) {
                forceLogoutAfterUnauthorized('Unauthorized after token refresh retry', endpoint);
              }
              if (
                isConnectivityOutageForToast(retryResponse.status, errorMessage, contentType) ||
                isConnectionError({ message: errorMessage })
              ) {
                showConnectionErrorToast(undefined, { message: errorMessage }, suppressToast);
              }
              
              return {
                success: false,
                error: errorMessage,
                statusCode: retryResponse.status,
                data: null as any,
                messages: parsed?.messages,
                message:
                  typeof parsed?.message === 'string' &&
                  !looksLikeHtmlResponse(parsed.message, contentType) &&
                  parsed.message !== errorMessage
                    ? parsed.message
                    : undefined,
                summary: parsed?.summary,
                details: parsed?.details,
                ...(typeof parsed?.reason === 'string' ? { reason: parsed.reason } : {}),
                ...(typeof parsed?.code === 'string' ? { code: parsed.code } : {}),
                ...(typeof parsed?.conflictType === 'string'
                  ? { conflictType: parsed.conflictType }
                  : {}),
                ...(typeof parsed?.hint === 'string' ? { hint: parsed.hint } : {}),
                ...(typeof parsed?.field === 'string' ? { field: parsed.field } : {}),
                ...(typeof parsed?.value === 'string' ? { value: parsed.value } : {}),
                ...(typeof parsed?.existingId === 'string'
                  ? { existingId: parsed.existingId }
                  : {}),
                ...(typeof parsed?.requestedInstanceId === 'string'
                  ? { requestedInstanceId: parsed.requestedInstanceId }
                  : {}),
              };
            }

            if (!isAuthEndpoint) {
              touchUserActivity();
            }
            return responseWithStatus;
          } else {
            loggingCustom(LogType.CLIENT_LOG, 'warn', `[API_CLIENT] request() - token refresh failed ${JSON.stringify({
              endpoint,
            })}`);
            forceLogoutAfterUnauthorized('Token refresh failed in ApiClient', endpoint);
            return {
              success: false,
              error: 'Authentication required',
              statusCode: 401,
              data: null as any,
            };
          }
        } catch (error) {
          // Handle rate limit errors specifically
          if (error instanceof RateLimitError) {
            loggingCustom(LogType.CLIENT_LOG, 'warn', `[API_CLIENT] request() - rate limit error during token refresh ${JSON.stringify({
              endpoint,
              error: error.message,
            })}`);
            return {
              success: false,
              error: error.message,
              statusCode: 429,
              data: null as any,
            };
          }
          // Re-throw other errors
          throw error;
        }
      }

      // Safely parse response; don't assume JSON
      const contentType = response.headers.get('content-type') || '';
      let parsed: any = null;
      try {
        if (contentType.includes('application/json')) {
          parsed = await response.json();
        } else {
          const text = await response.text();
          parsed = text ? { message: text } : {};
        }
      } catch (parseErr) {
        parsed = { message: 'Unable to parse response body' };
      }

      const responseWithStatus: ApiResponse<T> = {
        ...(parsed || {}),
        statusCode: response.status,
      };

      if (!response.ok) {
        const errorMessage = resolveApiErrorFromPayload(parsed, response.status, contentType);
        const suppressToast =
          suppressConnectionToast ||
          endpoint.includes('/api/integrations/sync') ||
          isOptionalAuthEndpoint(endpoint);
        if (response.status === 401 && !isAuthEndpoint && isBrowserEnvironment()) {
          forceLogoutAfterUnauthorized('Unauthorized API response', endpoint);
        }
        if (
          isConnectivityOutageForToast(response.status, errorMessage, contentType) ||
          isConnectionError({ message: errorMessage })
        ) {
          showConnectionErrorToast(endpoint, { message: errorMessage }, suppressToast);
        }
        
        return {
          success: false,
          error: errorMessage,
          statusCode: response.status,
          data: null as any,
          messages: parsed?.messages,
          message:
            typeof parsed?.message === 'string' &&
            !looksLikeHtmlResponse(parsed.message, contentType) &&
            parsed.message !== errorMessage
              ? parsed.message
              : undefined,
          summary: parsed?.summary,
          details: parsed?.details,
          ...(typeof parsed?.reason === 'string' ? { reason: parsed.reason } : {}),
          ...(typeof parsed?.code === 'string' ? { code: parsed.code } : {}),
          ...(typeof parsed?.conflictType === 'string'
            ? { conflictType: parsed.conflictType }
            : {}),
          ...(typeof parsed?.hint === 'string' ? { hint: parsed.hint } : {}),
          ...(typeof parsed?.field === 'string' ? { field: parsed.field } : {}),
          ...(typeof parsed?.value === 'string' ? { value: parsed.value } : {}),
          ...(typeof parsed?.existingId === 'string'
            ? { existingId: parsed.existingId }
            : {}),
          ...(typeof parsed?.requestedInstanceId === 'string'
            ? { requestedInstanceId: parsed.requestedInstanceId }
            : {}),
        };
      }

      if (!isAuthEndpoint) {
        touchUserActivity();
      }
      return responseWithStatus;
    } catch (error) {
      // Check if it's a connection/timeout error
      // Suppress generic toast for integration sync - it will show a specific toast with domain
      const suppressToast =
        suppressConnectionToast ||
        endpoint.includes('/api/integrations/sync') ||
        isOptionalAuthEndpoint(endpoint);
      if (isConnectionError(error)) {
        showConnectionErrorToast(endpoint, error, suppressToast);
      }
      
      // If it's a network error, we don't have a status code
      const errorResponse = handleError(error);
      return {
        success: false,
        error: errorResponse.message || 'An unexpected error occurred',
        statusCode: undefined,
        data: null as any,
      };
    }
  }

  async get<T>(
    endpoint: string,
    params?: Record<string, any>,
    requestOptions?: RequestInit & { suppressConnectionToast?: boolean }
  ): Promise<ApiResponse<T>> {
    const url = params ? `${endpoint}?${new URLSearchParams(params)}` : endpoint;
    const result = await this.request<T>(url, {
      ...requestOptions,
      method: 'GET',
    });
    return result;
  }

  async post<T>(
    endpoint: string,
    data?: any,
    requestOptions?: RequestInit & { suppressConnectionToast?: boolean }
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      ...requestOptions,
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async put<T>(
    endpoint: string,
    data?: any,
    requestOptions?: RequestInit & { suppressConnectionToast?: boolean }
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      ...requestOptions,
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async patch<T>(
    endpoint: string,
    data?: any,
    requestOptions?: RequestInit & { suppressConnectionToast?: boolean }
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      ...requestOptions,
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async delete<T>(
    endpoint: string,
    requestOptions?: RequestInit & { suppressConnectionToast?: boolean }
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      ...requestOptions,
      method: 'DELETE',
    });
  }
}

export const apiClient = new ApiClient();

/**
 * Get tenantIds and companyIds from stores for automatic inclusion in API requests
 * Only works in browser environment
 * Uses dynamic import to avoid circular dependencies and ensure stores are available
 */
async function getContextParams(): Promise<{ tenantIds?: string; companyIds?: string }> {
  if (!isBrowserEnvironment()) {
    return {};
  }

  try {
    const params: { tenantIds?: string; companyIds?: string } = {};

    // Get tenantId from tenant store
    try {
      const tenantStoreModule = await import('@/stores/tenant.store');
      const tenantStore = tenantStoreModule.useTenantStore.getState();
      const tenantId = tenantStore.getTenantId();
      if (tenantId && tenantId !== -1) {
        params.tenantIds = String(tenantId);
      }
    } catch (error) {
      // Silently fail if tenant store is not available
    }

    // Get companyId from company store
    try {
      const companyStoreModule = await import('@/stores/company.store');
      const companyStore = companyStoreModule.useCompanyStore.getState();
      const companyId = companyStore.getCompanyId();
      if (companyId && companyId !== -1) {
        params.companyIds = String(companyId);
      }
    } catch (error) {
      // Silently fail if company store is not available
    }

    return params;
  } catch (error) {
    return {};
  }
}

/**
 * Get user ID from user store for automatic inclusion in POST/PUT/PATCH requests
 * Only works in browser environment
 * Uses dynamic import to avoid circular dependencies and ensure stores are available
 */
async function getUserId(): Promise<string | null> {
  if (!isBrowserEnvironment()) {
    return null;
  }

  try {
    const userStoreModule = await import('@/stores/user.store');
    const userStore = userStoreModule.useUserStore.getState();
    const userId = userStore.getUserId();
    return userId || null;
  } catch (error) {
    // Silently fail if user store is not available
    return null;
  }
}

/** Session cost center stamped on creates as `creatorCostCenter: { id, label }`. */
async function getCreatorCostCenter(): Promise<{ id: string; label: unknown } | null> {
  if (!isBrowserEnvironment()) {
    return null;
  }

  try {
    const userStoreModule = await import('@/stores/user.store');
    const creatorCostCenter = userStoreModule.useUserStore.getState().user?.creatorCostCenter;
    if (
      creatorCostCenter &&
      typeof creatorCostCenter === 'object' &&
      typeof creatorCostCenter.id === 'string' &&
      creatorCostCenter.id.trim()
    ) {
      return {
        id: creatorCostCenter.id.trim(),
        label: creatorCostCenter.label ?? creatorCostCenter.id.trim(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function isMenuItemsDataEndpoint(endpoint: string): boolean {
  const path = (endpoint.split('?')[0] || '').split('#')[0];
  return path === '/api/data/menu-items' || path.startsWith('/api/data/menu-items/');
}

/** Demo tenant picker "None" — global admin view without tenant scoping. */
function isNoTenantDemoScope(): boolean {
  if (!DEMO_MODE || !isBrowserEnvironment()) {
    return false;
  }
  try {
    return useTenantStore.getState().selectedTenant == null;
  } catch {
    return false;
  }
}

function mergeUnscopedDemoParams(
  endpoint: string,
  existingParams?: Record<string, any>,
): { endpoint: string; params?: Record<string, any> } {
  const [baseEndpoint, queryString] = endpoint.split('?');
  const urlParams: Record<string, any> = {};
  if (queryString) {
    const searchParams = new URLSearchParams(queryString);
    searchParams.forEach((value, key) => {
      urlParams[key] = value;
    });
  }
  return {
    endpoint: baseEndpoint,
    params: {
      ...urlParams,
      ...existingParams,
      allTenants: 'true',
    },
  };
}

/**
 * Automatically append tenantIds and companyIds to /api/data/*, /api/schemas, and /api/graph* endpoints
 */
async function enrichDataEndpoint(
  endpoint: string,
  existingParams?: Record<string, any>,
  callerName?: string
): Promise<{ endpoint: string; params?: Record<string, any> }> {
  // Only enrich /api/data/*, /api/schemas (list + detail), and /api/graph* endpoints
  const isDataEndpoint = endpoint.startsWith('/api/data/') || endpoint.includes('/api/data/');
  const isSchemaEndpoint = isSchemaCatalogEndpoint(endpoint);
  const isGraphEndpoint = endpoint === '/api/graph' || endpoint.startsWith('/api/graph?') || endpoint.startsWith('/api/graph/');
  
  if (!isDataEndpoint && !isSchemaEndpoint && !isGraphEndpoint) {
    return { endpoint, params: existingParams };
  }

  // Lookups: do not add tenantIds/companyIds (external API does not use them)
  const isLookupsEndpoint =
    endpoint === '/api/lookups' ||
    endpoint.startsWith('/api/lookups?') ||
    endpoint.startsWith('/api/lookups/') ||
    endpoint === '/api/data/lookups' ||
    endpoint.startsWith('/api/data/lookups?') ||
    endpoint.startsWith('/api/data/lookups/');
  if (isLookupsEndpoint) {
    return { endpoint, params: existingParams };
  }

  const isDev = isDevEnvironment();

  /**
   * Helper to determine if the currently selected tenant has name "local".
   * Uses dynamic import to avoid introducing hard dependencies on the store.
   */
  const isLocalTenant = async (): Promise<boolean> => {
    if (!isBrowserEnvironment()) {
      return false;
    }
    try {
      const tenantStoreModule = await import('@/stores/tenant.store');
      const tenantStore = tenantStoreModule.useTenantStore.getState();
      const selectedTenant = tenantStore.selectedTenant as { name?: string } | null;
      return Boolean(selectedTenant?.name?.toLowerCase() === 'local');
    } catch {
      // If tenant store is not available, default to non-local
      return false;
    }
  };

  // For integration cards, NEVER auto-inject tenantIds/companyIds for the tenants collection.
  // This ensures the tenant picker on /integrations always sees all tenants, in all environments.
  if (
    callerName === 'IntegrationsCardTenantSelector' &&
    (endpoint === '/api/data/tenants' || endpoint.startsWith('/api/data/tenants?'))
  ) {
    return { endpoint, params: existingParams };
  }

  // Allow the main TenantSelector component to see all tenants by
  // NOT auto-injecting tenantIds/companyIds for the tenants collection endpoint.
  // This applies in both development and production to ensure the tenant selector
  // can always see all available tenants.
  // Other consumers (e.g. tenants listing pages) still receive tenant/company scoping.
  if (
    callerName === 'TenantSelector' &&
    (endpoint === '/api/data/tenants' || endpoint.startsWith('/api/data/tenants?'))
  ) {
    return { endpoint, params: existingParams };
  }

  // Allow CompanySelector to see all companies when no tenant is selected
  // by NOT auto-injecting tenantIds/companyIds for the companies collection endpoint.
  // This ensures the company selector can always see all available companies.
  if (
    callerName === 'CompanySelector' &&
    (endpoint === '/api/data/companies' || endpoint.startsWith('/api/data/companies?'))
  ) {
    return { endpoint, params: existingParams };
  }

  const noTenantDemo = isNoTenantDemoScope();
  const menuItemsEndpoint = isMenuItemsDataEndpoint(endpoint);

  // Unscoped menu-items (list + hierarchy): local tenant, demo "None", or explicit sidebar caller.
  if (
    menuItemsEndpoint &&
    (callerName === 'SidebarNavigationMenuLocal' || noTenantDemo)
  ) {
    return mergeUnscopedDemoParams(endpoint, existingParams);
  }

  // Allow AppListWrapper to see all schemas when tenant is "local"
  // by NOT auto-injecting tenantIds/companyIds for the schemas endpoint.
  // This ensures the app list shows all apps for local tenant.
  if (
    callerName === 'AppListWrapperLocal' &&
    (endpoint === '/api/schemas' || endpoint.startsWith('/api/schemas?'))
  ) {
    return { endpoint, params: existingParams };
  }

  // Get tenant/company context from stores
  const contextParams = await getContextParams();

  // If current tenant name is "local", never auto-inject tenantIds.
  // This lets local tenant see all schemas/data regardless of tenant scoping,
  // while still allowing companyIds scoping when available.
  const localTenant = await isLocalTenant();
  if (localTenant && contextParams.tenantIds) {
    delete contextParams.tenantIds;
  }

  if (!contextParams.tenantIds && !contextParams.companyIds) {
    // Demo "None" tenant: request global data (required on non-localhost hosts).
    if (noTenantDemo && isDataEndpoint) {
      return mergeUnscopedDemoParams(endpoint, existingParams);
    }
    return { endpoint, params: existingParams };
  }

  // Extract existing params from endpoint URL if present
  const [baseEndpoint, queryString] = endpoint.split('?');
  const urlParams: Record<string, any> = {};
  if (queryString) {
    const searchParams = new URLSearchParams(queryString);
    searchParams.forEach((value, key) => {
      urlParams[key] = value;
    });
  }

  const allTenantsParam = existingParams?.allTenants ?? urlParams.allTenants;
  const allTenantsEnabled =
    allTenantsParam === true ||
    allTenantsParam === 'true' ||
    allTenantsParam === 1 ||
    allTenantsParam === '1';

  const hasIncludeIdsParam = (() => {
    const fromExisting = existingParams?.includeIds;
    if (Array.isArray(fromExisting) && fromExisting.length > 0) return true;
    if (typeof fromExisting === 'string' && fromExisting.trim()) return true;
    const fromUrl = urlParams.includeIds;
    if (typeof fromUrl === 'string' && fromUrl.trim()) return true;
    if (Array.isArray(fromUrl) && fromUrl.length > 0) return true;
    return false;
  })();

  if (allTenantsEnabled) {
    // Keep allTenants, but still attach companyIds when available so company-based
    // schemas (e.g. change-assessments) do not fail validation during demo/unscoped loads.
    return {
      endpoint: baseEndpoint,
      params: {
        ...urlParams,
        ...existingParams,
        ...(!hasIncludeIdsParam &&
          contextParams.companyIds &&
          !existingParams?.companyIds &&
          !urlParams.companyIds && { companyIds: contextParams.companyIds }),
      },
    };
  }

  // Merge: URL params -> existing params -> context params (context params take precedence)
  // Only add context params if they're not already present.
  // Skip companyIds for explicit includeIds lookups so id→name hydration is not company-scoped.
  const mergedParams = {
    ...urlParams,
    ...existingParams,
    // Only add tenantIds/companyIds from context if not already in params
    ...(contextParams.tenantIds && !existingParams?.tenantIds && !urlParams.tenantIds && { tenantIds: contextParams.tenantIds }),
    ...(!hasIncludeIdsParam &&
      contextParams.companyIds &&
      !existingParams?.companyIds &&
      !urlParams.companyIds && { companyIds: contextParams.companyIds }),
  };

  // Return base endpoint without query string (normalizeEndpointWithParams will add it back)
  return { endpoint: baseEndpoint, params: mergedParams };
}

/**
 * Generic API request function for easy usage
 * @param endpoint - The API endpoint
 * @param options - Request options (method, body, headers, etc.)
 * @returns Promise with ApiResponse
 */
export async function apiRequest<T>(
  endpoint: string,
  options?: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: any;
    headers?: Record<string, string>;
    params?: Record<string, any>;
    callerName?: string;
    disableCache?: boolean;
    signal?: AbortSignal;
    /** Skip the generic "Connection is out" toast (e.g. optional background enrichment). */
    suppressConnectionToast?: boolean;
  }
): Promise<ApiResponse<T>> {
  const method = options?.method || 'GET';
  const isDev = isDevEnvironment();
  // Always use callerName if provided, even in production (for special handling like TenantSelector)
  const callerName = options?.callerName || (isDev ? extractCallerFromStack() || 'unknown' : undefined);
  const baseHeaders = options?.headers ? { ...options.headers } : undefined;
  const headersWithCaller =
    isDev && callerName
      ? { ...(baseHeaders || {}), 'x-function-name': callerName }
      : baseHeaders;  

  if (isDev && callerName) {
    loggingCustom(LogType.CLIENT_LOG, 'info', `[apiRequest] ${method} ${endpoint} invoked by ${callerName}`);
  }

  // Coalesce concurrent identical GETs BEFORE any await. Awaiting enrich/cache first
  // left a microtask window where Strict Mode remounts each opened their own socket.
  // Callers that pass `signal` intentionally own their own flight (Strict Mode abort/retry).
  // Provisional key uses the pre-enrichment URL; for /api/dev-tools/* that is the final URL.
  const provisionalKey =
    method === 'GET' && !options?.signal
      ? createRequestKey(
          normalizeEndpointWithParams(endpoint, options?.params),
          method,
          options?.params,
        )
      : null;

  if (provisionalKey && inFlightRequests.has(provisionalKey)) {
    const existingRequest = inFlightRequests.get(provisionalKey);
    if (existingRequest) {
      loggingCustom(
        LogType.CLIENT_LOG,
        'info',
        `[apiRequest] Deduplicating request: ${method} ${endpoint} (reusing in-flight request)`,
      );
      return existingRequest as Promise<ApiResponse<T>>;
    }
  }

  const ownedFlightKeys = new Set<string>();
  if (provisionalKey) ownedFlightKeys.add(provisionalKey);

  const requestPromise = (async (): Promise<ApiResponse<T>> => {
    try {
      // Enrich /api/data/* and /api/schemas/* endpoints with tenantIds and companyIds
      const { endpoint: enrichedEndpoint, params: enrichedParams } = await enrichDataEndpoint(
        endpoint,
        options?.params,
        callerName,
      );

      // Use normalizeEndpointWithParams for all methods to properly handle existing query params
      const normalizedEndpoint = normalizeEndpointWithParams(enrichedEndpoint, enrichedParams);
      const requestKey =
        method === 'GET' && !options?.signal
          ? createRequestKey(normalizedEndpoint, method, enrichedParams)
          : null;

      // If enrichment changed the key, alias the same flight under the final key too.
      if (
        requestKey &&
        provisionalKey &&
        requestKey !== provisionalKey &&
        !inFlightRequests.has(requestKey)
      ) {
        const flight = inFlightRequests.get(provisionalKey);
        if (flight) {
          inFlightRequests.set(requestKey, flight);
          ownedFlightKeys.add(requestKey);
        }
      }

      let cacheStrategyContext: CacheStrategyContext | null = null;
      let cacheStrategyPreResult: CacheStrategyPreResult<any> | null = null;
      const shouldUseCache =
        method === 'GET' && !options?.disableCache && isBrowserEnvironment();

      const cacheStrategy = shouldUseCache
        ? getIndexedDbCacheStrategy(getCacheConfigByPath(normalizedEndpoint).indexedDbKey)
        : null;

      if (cacheStrategy) {
        cacheStrategyContext = getCacheStrategyContext(normalizedEndpoint, endpoint, {
          params: options?.params,
        });
        cacheStrategyPreResult = await cacheStrategy.preRequest(cacheStrategyContext);

        if (cacheStrategyPreResult?.hit && cacheStrategyPreResult.data !== undefined) {
          const canServeCache = await shouldServeAuthGatedIndexedDbCache();
          if (canServeCache) {
            loggingCustom(
              LogType.INDEXDB_CACHE,
              'info',
              `IndexedDB cache hit for "${normalizedEndpoint}". Served from cache without calling API.`,
            );
            return {
              success: true,
              data: cacheStrategyPreResult.data as T,
              statusCode: 200,
            };
          }
          loggingCustom(
            LogType.INDEXDB_CACHE,
            'info',
            `IndexedDB cache hit skipped for "${normalizedEndpoint}" — session requires network auth check.`,
          );
        }
      }

      const requestHeaders: RequestInit | undefined =
        headersWithCaller || options?.signal
          ? {
              ...(headersWithCaller ? { headers: headersWithCaller } : {}),
              ...(options?.signal ? { signal: options.signal } : {}),
            }
          : undefined;

      // Enrich request body with user ID for POST/PUT/PATCH requests to /api/data/* endpoints.
      // Skip engagement endpoints: createdBy is set by API from user store / JWT (or fixed id for notifications).
      let enrichedBody = options?.body;
      const isDataEndpoint =
        normalizedEndpoint.startsWith('/api/data/') || normalizedEndpoint.includes('/api/data/');
      const isEngagementEndpoint = /\/engagements(\/|$)/.test(normalizedEndpoint);
      const isMutationMethod = method === 'POST' || method === 'PUT' || method === 'PATCH';

      if (isDataEndpoint && !isEngagementEndpoint && isMutationMethod && enrichedBody !== undefined) {
        try {
          const userId = await getUserId();
          const creatorCostCenter = method === 'POST' ? await getCreatorCostCenter() : null;
          if (userId || creatorCostCenter) {
            if (Array.isArray(enrichedBody)) {
              enrichedBody = enrichedBody.map((item) => {
                if (item && typeof item === 'object' && !Array.isArray(item)) {
                  if (method === 'POST') {
                    return {
                      ...item,
                      ...(userId ? { createdBy: userId } : {}),
                      ...(creatorCostCenter ? { creatorCostCenter } : {}),
                    };
                  }
                  return userId ? { ...item, updatedBy: userId } : item;
                }
                return item;
              });
            } else if (enrichedBody && typeof enrichedBody === 'object' && !Array.isArray(enrichedBody)) {
              if (method === 'POST') {
                enrichedBody = {
                  ...enrichedBody,
                  ...(userId ? { createdBy: userId } : {}),
                  ...(creatorCostCenter ? { creatorCostCenter } : {}),
                };
              } else if (userId) {
                enrichedBody = { ...enrichedBody, updatedBy: userId };
              }
            }
          }
        } catch (error) {
          loggingCustom(
            LogType.CLIENT_LOG,
            'warn',
            `[apiRequest] Failed to enrich body with user ID: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }

      let response: ApiResponse<T>;

      switch (method) {
        case 'GET': {
          const endpointForRequest = cacheStrategyPreResult?.overrideEndpoint ?? normalizedEndpoint;
          const hasQueryParams = endpointForRequest.includes('?');
          const paramsForRequest =
            cacheStrategyPreResult?.overrideEndpoint !== undefined
              ? cacheStrategyPreResult.overrideParams
              : hasQueryParams
                ? undefined
                : enrichedParams;
          response = await apiClient.get<T>(endpointForRequest, paramsForRequest, {
            ...requestHeaders,
            suppressConnectionToast: options?.suppressConnectionToast,
          });
          break;
        }
        case 'POST':
          response = await apiClient.post<T>(normalizedEndpoint, enrichedBody, {
            ...requestHeaders,
            suppressConnectionToast: options?.suppressConnectionToast,
          });
          break;
        case 'PUT':
          response = await apiClient.put<T>(normalizedEndpoint, enrichedBody, {
            ...requestHeaders,
            suppressConnectionToast: options?.suppressConnectionToast,
          });
          break;
        case 'PATCH':
          response = await apiClient.patch<T>(normalizedEndpoint, enrichedBody, {
            ...requestHeaders,
            suppressConnectionToast: options?.suppressConnectionToast,
          });
          break;
        case 'DELETE':
          response = await apiClient.delete<T>(normalizedEndpoint, {
            ...requestHeaders,
            suppressConnectionToast: options?.suppressConnectionToast,
          });
          break;
        default:
          throw new Error(`Unsupported HTTP method: ${method}`);
      }

      if (method === 'GET' && cacheStrategy && cacheStrategyContext) {
        return await cacheStrategy.postRequest(
          cacheStrategyContext,
          response,
          cacheStrategyPreResult,
        );
      }

      const suppressToast =
        options?.suppressConnectionToast === true ||
        endpoint.includes('/api/integrations/sync') ||
        isOptionalAuthEndpoint(normalizedEndpoint);
      if (!response.success) {
        const errorMessage = response.error || '';
        if (
          isConnectivityOutageForToast(response.statusCode, errorMessage) ||
          isConnectionError({ message: errorMessage })
        ) {
          showConnectionErrorToast(normalizedEndpoint, { message: errorMessage }, suppressToast);
        }
      }

      return response;
    } catch (error) {
      const suppressToast =
        options?.suppressConnectionToast === true ||
        endpoint.includes('/api/integrations/sync');
      if (isConnectionError(error)) {
        showConnectionErrorToast(endpoint, error, suppressToast);
      }

      return {
        success: false,
        error: formatApiError(error),
        data: null as any,
        statusCode: undefined,
      };
    } finally {
      for (const key of ownedFlightKeys) {
        inFlightRequests.delete(key);
      }
    }
  })();

  if (provisionalKey) {
    inFlightRequests.set(provisionalKey, requestPromise);
  }

  return requestPromise;
}

export const buildQueryString = (params: PaginationParams): string => {
  const searchParams = new URLSearchParams();
  
  if (params.page) searchParams.set('page', params.page.toString());
  if (params.limit) searchParams.set('limit', params.limit.toString());
  if (params.search) searchParams.set('search', params.search);
  if (params.sortBy) searchParams.set('sortBy', params.sortBy);
  if (params.sortOrder) searchParams.set('sortOrder', params.sortOrder);

  return searchParams.toString();
};

export const formatApiError = (error: any): string => {
  if (error.message) return error.message;
  if (error.error) return error.error;
  return 'An unexpected error occurred';
};
