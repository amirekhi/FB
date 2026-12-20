import { NextRequest, NextResponse } from 'next/server';
import { extractTokenFromCookies, extractTokenFromHeader } from '@/domains/auth';
import { DEVICE_FINGERPRINT_HEADER } from '@/domains/auth/utils/fingerprint-cookie.util';
import { alignPresenceTenantDomain } from '@/domains/presence/utils/resolve-presence-tenant-domain';
import { AUTH_CONFIG } from '@/gradian-ui/shared/configs/auth-config';
import { getAllowChangeTenantDomains } from '@/gradian-ui/shared/configs/env-config';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import {
  isLocalhostHostname,
  resolveTrustedTenantDomain,
} from '@/gradian-ui/shared/utils/tenant-hostname.util';
import { getRequestTraceIdsFromAls } from '@/gradian-ui/shared/infrastructure/request-log-context';
import { injectOutboundTraceHeaders } from '@/lib/observability/request-trace.server';

function extractFingerprintFromJwt(token: string): string | undefined {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return undefined;
    let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) {
      base64 += '=';
    }
    const parsed = JSON.parse(Buffer.from(base64, 'base64').toString('utf-8')) as {
      fingerprint?: string;
    };
    const fp = parsed.fingerprint?.trim();
    return fp || undefined;
  } catch {
    return undefined;
  }
}


/** @deprecated Import DEVICE_FINGERPRINT_HEADER from @/domains/auth/utils/fingerprint-cookie.util */
export { DEVICE_FINGERPRINT_HEADER } from '@/domains/auth/utils/fingerprint-cookie.util';

/**
 * Raw device fingerprint from incoming request (header or cookie only).
 * Do not use JWT claim fallback — auth backend recomputes the combined hash from this value.
 */
export function resolveRawDeviceFingerprint(request: NextRequest): string {
  const fromDeviceHeader =
    request.headers.get(DEVICE_FINGERPRINT_HEADER)?.trim() ||
    request.headers.get('X-Device-Fingerprint')?.trim();
  if (fromDeviceHeader) return fromDeviceHeader;

  const fromLegacyHeader =
    request.headers.get('x-fingerprint')?.trim() ||
    request.headers.get('X-Fingerprint')?.trim();
  if (fromLegacyHeader) return fromLegacyHeader;

  const cookies = request.headers.get('cookie');
  const fromCookie = extractTokenFromCookies(cookies, 'x-fingerprint')?.trim();
  if (fromCookie) return fromCookie;

  return '';
}

/**
 * Resolve device fingerprint for backend proxy (includes JWT claim fallback for legacy callers).
 */
export function resolveDeviceFingerprint(request: NextRequest): string {
  const raw = resolveRawDeviceFingerprint(request);
  if (raw) return raw;

  const cookies = request.headers.get('cookie');
  const authToken =
    extractTokenFromHeader(request.headers.get('authorization')) ||
    extractTokenFromCookies(cookies, AUTH_CONFIG.REFRESH_TOKEN_COOKIE);

  if (authToken) {
    const fromJwt = extractFingerprintFromJwt(authToken);
    if (fromJwt) return fromJwt;
  }

  return '';
}

export function getAuthServiceBaseUrl(): string {
  const baseUrl = process.env.URL_AUTHENTICATION;
  if (!baseUrl) {
    throw new Error('URL_AUTHENTICATION is not configured');
  }
  return baseUrl.replace(/\/+$/, '');
}

export function getAuthServiceAppId(): string {
  const appId = process.env.APP_ID;
  if (!appId) {
    throw new Error('APP_ID is not configured');
  }
  return appId;
}

export function buildAuthServiceUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${getAuthServiceBaseUrl()}${normalizedPath}`;
}

/** Normalize tenant header value to hostname (e.g. https://scm.cinnagen.com → scm.cinnagen.com). */
export function normalizeTenantDomain(value: string | null | undefined): string | undefined {
  const tenantValue = value?.trim();
  if (!tenantValue) return undefined;

  try {
    if (tenantValue.startsWith('http://') || tenantValue.startsWith('https://')) {
      return new URL(tenantValue).hostname.toLowerCase();
    }
    return tenantValue.toLowerCase();
  } catch {
    return tenantValue.toLowerCase();
  }
}

/**
 * Request body for external auth POST /refresh.
 * Auth backend RefreshTokenDto accepts only { refreshToken } (forbidNonWhitelisted: true).
 */
export function buildExternalRefreshRequestBody(refreshToken: string): { refreshToken: string } {
  return { refreshToken };
}

/**
 * Resolve x-tenant-domain for auth-backend proxies.
 *
 * Allow-listed hosts (`NEXT_PUBLIC_ALLOW_CHANGE_TENANT_DOMAINS`) may honor client
 * `x-tenant-domain`. All other hosts are locked to the request Host / forwarded host
 * (or NEXT_PUBLIC_DEFAULT_TENANT on localhost).
 */
export function resolveProxyTenantDomain(request: NextRequest): string | undefined {
  const readDefaultTenantDomain = (): string | undefined => {
    const raw = process.env.NEXT_PUBLIC_DEFAULT_TENANT || process.env.DEFAULT_TENANT;
    return normalizeTenantDomain(raw);
  };

  const tenantDomainHeader =
    request.headers.get('x-tenant-domain') || request.headers.get('X-Tenant-Domain');
  // Host / nextUrl before x-forwarded-host — client must not spoof loopback for tenant override.
  const rawHost =
    request.headers.get('host') ||
    request.nextUrl?.hostname ||
    request.headers.get('x-forwarded-host') ||
    '';
  const normalizedHost = rawHost.trim().toLowerCase().split(':')[0];

  const trusted = resolveTrustedTenantDomain({
    requestHostname: normalizedHost,
    clientTenantDomain: tenantDomainHeader,
    defaultTenant: readDefaultTenantDomain(),
    allowChangeDomains: getAllowChangeTenantDomains(),
  });
  if (!trusted) return undefined;

  const aligned = alignPresenceTenantDomain(trusted);
  if (isLocalhostHostname(aligned)) {
    return readDefaultTenantDomain();
  }
  return aligned;
}

export function buildProxyHeaders(request: NextRequest): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  const cookieHeader = request.headers.get('cookie');
  if (cookieHeader) {
    headers.cookie = cookieHeader;
  }

  const fingerprint = resolveRawDeviceFingerprint(request);
  if (fingerprint) {
    headers[DEVICE_FINGERPRINT_HEADER] = fingerprint;
    headers['x-fingerprint'] = fingerprint;
  }

  const authorizationHeader = request.headers.get('authorization');
  if (authorizationHeader) {
    headers.authorization = authorizationHeader;
  }

  const tenantDomain = resolveProxyTenantDomain(request);
  if (tenantDomain) {
    headers['x-tenant-domain'] = tenantDomain;
  }

  const companyIdHeader =
    request.headers.get('x-company-id') || request.headers.get('X-Company-Id');
  if (companyIdHeader?.trim()) {
    headers['x-company-id'] = companyIdHeader.trim();
  }

  // Propagate correlation + W3C trace context to Nest backends (same trace / hop chain).
  try {
    const fromAls = getRequestTraceIdsFromAls();
    injectOutboundTraceHeaders(
      headers,
      {
        correlationId:
          fromAls.correlationId ||
          request.headers.get('x-correlation-id')?.trim() ||
          undefined,
        requestId:
          fromAls.requestId || request.headers.get('x-request-id')?.trim() || undefined,
        requestHop: fromAls.requestHop,
      },
      fromAls.otelCtx,
    );
  } catch {
    // fail-open — never block proxying
  }

  // At this point, headers object has x-tenant-domain set (either from incoming header or DNS)
  // This will be forwarded to the external backend

  return headers;
}

/** Cross-subdomain SSO cookies that auth-backend scopes to `.cinnagen.com`. */
const SHARED_SSO_COOKIE_NAMES = new Set(['auth_user', 'sso_session']);
const SHARED_SSO_COOKIE_DOMAIN = '.cinnagen.com';

function cookieHeaderName(cookieStr: string): string {
  return cookieStr.split('=')[0]?.trim().toLowerCase() || '';
}

function isCinnagenHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === 'cinnagen.com' || host.endsWith('.cinnagen.com');
}

function stripHostnamePort(host: string): string {
  return host.trim().toLowerCase().replace(/:\d+$/, '');
}

/**
 * Public browser host/proto for Set-Cookie rewriting.
 * Prefer x-forwarded-* — behind TLS-terminating ingress `request.url` is often
 * `http://pod/...` and must not strip Domain=.cinnagen.com.
 */
export function resolveBrowserCookieContext(
  requestOrUrl: NextRequest | string,
): { hostname: string; https: boolean } {
  if (typeof requestOrUrl !== 'string') {
    const forwardedHost = requestOrUrl.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
    const hostHeader = requestOrUrl.headers.get('host')?.split(',')[0]?.trim();
    const tenantDomain =
      requestOrUrl.headers.get('x-tenant-domain')?.split(',')[0]?.trim() ||
      requestOrUrl.headers.get('X-Tenant-Domain')?.split(',')[0]?.trim();
    // Prefer public host headers; fall back to x-tenant-domain when Host is an internal pod name.
    const rawHost =
      forwardedHost ||
      (hostHeader && isCinnagenHost(stripHostnamePort(hostHeader)) ? hostHeader : '') ||
      tenantDomain ||
      hostHeader ||
      requestOrUrl.nextUrl.hostname ||
      '';
    const hostname = stripHostnamePort(rawHost.replace(/^https?:\/\//i, ''));
    const forwardedProto = requestOrUrl.headers
      .get('x-forwarded-proto')
      ?.split(',')[0]
      ?.trim()
      .toLowerCase();
    const https =
      forwardedProto === 'https' ||
      requestOrUrl.nextUrl.protocol === 'https:' ||
      // Browser traffic to *.cinnagen.com is always TLS-terminated at the edge.
      (isCinnagenHost(hostname) && process.env.NODE_ENV === 'production');
    return { hostname, https };
  }

  try {
    const url = new URL(requestOrUrl);
    return {
      hostname: stripHostnamePort(url.hostname),
      https: url.protocol === 'https:',
    };
  } catch {
    return { hostname: '', https: false };
  }
}

/**
 * Make upstream Set-Cookie usable on the app origin (especially http LAN).
 * For auth_user / sso_session on *.cinnagen.com, force Domain=.cinnagen.com so
 * go.cinnagen.com can read them (do not rely on request.url protocol alone).
 * Strips Domain otherwise (LAN/IP cannot set parent-domain cookies).
 */
export function rewriteUpstreamSetCookieForApp(
  cookieStr: string,
  requestOrUrl: NextRequest | string,
): string {
  let out = cookieStr.trim();
  try {
    const { hostname, https } = resolveBrowserCookieContext(requestOrUrl);
    const name = cookieHeaderName(out);
    const forceSharedDomain =
      SHARED_SSO_COOKIE_NAMES.has(name) && isCinnagenHost(hostname);

    // Always normalize Domain first, then re-apply shared parent domain when allowed.
    out = out.replace(/;\s*Domain=[^;]*/gi, '');
    if (forceSharedDomain) {
      out = `${out}; Domain=${SHARED_SSO_COOKIE_DOMAIN}`;
    }
    if (!https) {
      out = out.replace(/;\s*Secure/gi, '');
      out = out.replace(/;\s*Partitioned/gi, '');
    }
  } catch {
    out = out.replace(/;\s*Domain=[^;]*/gi, '');
    out = out.replace(/;\s*Secure/gi, '');
  }
  return out;
}

export function forwardSetCookieHeaders(
  upstream: Response,
  downstream: NextResponse,
  requestOrUrl?: NextRequest | string,
): void {
  try {
    const headers = upstream.headers as Headers & { getSetCookie?: () => string[] };
    
    // Try multiple methods to get set-cookie headers (different fetch implementations)
    let setCookieValues: string[] | undefined;
    
    // Method 1: Standard getSetCookie() method (Node.js 18+)
    if (typeof headers.getSetCookie === 'function') {
      try {
        setCookieValues = headers.getSetCookie();
      } catch (e) {
        loggingCustom(LogType.LOGIN_LOG, 'debug', `getSetCookie() failed: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    
    // Method 2: Check for raw headers (some fetch implementations)
    if (!setCookieValues && (headers as any).raw) {
      try {
        const rawHeaders = (headers as any).raw();
        setCookieValues = rawHeaders['set-cookie'] as string[] | undefined;
      } catch (e) {
        loggingCustom(LogType.LOGIN_LOG, 'debug', `raw() failed: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    
    // Method 3: Get all set-cookie headers manually
    if (!setCookieValues) {
      const allSetCookies: string[] = [];
      headers.forEach((value, key) => {
        if (key.toLowerCase() === 'set-cookie') {
          allSetCookies.push(value);
        }
      });
      if (allSetCookies.length > 0) {
        setCookieValues = allSetCookies;
      }
    }

    if (setCookieValues?.length) {
      loggingCustom(LogType.LOGIN_LOG, 'debug', `Forwarding ${setCookieValues.length} cookie(s) from external auth service`);
      setCookieValues.forEach((cookie, index) => {
        if (cookie && cookie.trim()) {
          // Filter out cookie deletion headers (cookies with empty value or expires in past)
          // Only forward cookies that are being set, not deleted
          const isDeletion = cookie.includes('Max-Age=0') || 
                             cookie.includes('Expires=Thu, 01 Jan 1970') ||
                             cookie.match(/^[^=]+=\s*;\s*Expires=/);
          
          if (!isDeletion) {
            const name = cookieHeaderName(cookie);
            if (name === 'access_token') {
              return;
            }
            const normalizedCookie = requestOrUrl
              ? rewriteUpstreamSetCookieForApp(cookie, requestOrUrl)
              : cookie;
            try {
              downstream.headers.append('set-cookie', normalizedCookie);
              loggingCustom(LogType.LOGIN_LOG, 'debug', `Forwarded cookie ${index + 1}: ${normalizedCookie.substring(0, 50)}...`);
            } catch (cookieError) {
              loggingCustom(LogType.LOGIN_LOG, 'warn', `Failed to forward cookie ${index + 1}: ${cookieError instanceof Error ? cookieError.message : String(cookieError)}`);
            }
          } else {
            loggingCustom(LogType.LOGIN_LOG, 'debug', `Skipping cookie deletion header: ${cookie.substring(0, 50)}...`);
          }
        }
      });
    } else {
      loggingCustom(LogType.LOGIN_LOG, 'debug', 'No set-cookie headers found in external auth response');
    }
  } catch (error) {
    loggingCustom(LogType.LOGIN_LOG, 'error', `Error forwarding set-cookie headers: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Forward Set-Cookie headers from an Axios response to a NextResponse.
 * Use this instead of fetch() + forwardSetCookieHeaders when calling the auth service,
 * because fetch() (and Node's undici) strips or hides Set-Cookie on cross-origin responses
 * (forbidden response header), so sso_session and other cookies never reach the client.
 * Axios returns raw response headers, so all Set-Cookie headers are preserved.
 */
export function forwardSetCookieHeadersFromAxios(
  axiosHeaders: Record<string, unknown>,
  downstream: NextResponse,
  requestOrUrl?: NextRequest | string,
): void {
  try {
    const setCookieHeader = axiosHeaders['set-cookie'];
    if (setCookieHeader == null) {
      loggingCustom(LogType.LOGIN_LOG, 'debug', 'No set-cookie header in axios response');
      return;
    }
    const setCookieValues: string[] = Array.isArray(setCookieHeader)
      ? setCookieHeader
      : [String(setCookieHeader)];

    if (setCookieValues.length === 0) {
      loggingCustom(LogType.LOGIN_LOG, 'debug', 'No set-cookie values in external auth response');
      return;
    }

    loggingCustom(LogType.LOGIN_LOG, 'debug', `Forwarding ${setCookieValues.length} cookie(s) from external auth service (axios)`);
    setCookieValues.forEach((cookie, index) => {
      if (cookie && String(cookie).trim()) {
        const cookieStr = String(cookie).trim();
        const isDeletion =
          cookieStr.includes('Max-Age=0') ||
          cookieStr.includes('Expires=Thu, 01 Jan 1970') ||
          /^[^=]+=\s*;\s*Expires=/.test(cookieStr);

        if (!isDeletion) {
          try {
            const name = cookieHeaderName(cookieStr);
            if (name === 'access_token') {
              loggingCustom(
                LogType.LOGIN_LOG,
                'debug',
                'Skipping upstream access_token cookie (memory Bearer only)',
              );
              return;
            }
            const rewritten = requestOrUrl
              ? rewriteUpstreamSetCookieForApp(cookieStr, requestOrUrl)
              : cookieStr;
            downstream.headers.append('set-cookie', rewritten);
            loggingCustom(
              LogType.LOGIN_LOG,
              'debug',
              `Forwarded cookie ${index + 1}: ${rewritten.substring(0, 80)}...`,
            );
          } catch (cookieError) {
            loggingCustom(LogType.LOGIN_LOG, 'warn', `Failed to forward cookie ${index + 1}: ${cookieError instanceof Error ? cookieError.message : String(cookieError)}`);
          }
        } else {
          loggingCustom(LogType.LOGIN_LOG, 'debug', `Skipping cookie deletion header: ${cookieStr.substring(0, 50)}...`);
        }
      }
    });
  } catch (error) {
    loggingCustom(LogType.LOGIN_LOG, 'error', `Error forwarding set-cookie headers from axios: ${error instanceof Error ? error.message : String(error)}`);
  }
}
