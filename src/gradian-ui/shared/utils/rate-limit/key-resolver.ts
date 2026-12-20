import 'server-only';
import type { NextRequest } from 'next/server';
import { hashRedisKeySegment } from '@/gradian-ui/shared/infrastructure/redis';
import type { RateLimitContext, RateLimitTierConfig } from './policy-types';

function extractHostnameFromTenantHeader(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return 'default';
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return new URL(trimmed).hostname.toLowerCase() || 'default';
    }
  } catch {
    // fall through
  }
  return trimmed.split(':')[0].toLowerCase() || 'default';
}

export function resolveTenantDomainFromRequest(request: NextRequest): string {
  const xTenant =
    request.headers.get('x-tenant-domain') ||
    request.headers.get('X-Tenant-Domain');
  if (xTenant?.trim()) {
    return extractHostnameFromTenantHeader(xTenant);
  }

  const forwarded = request.headers.get('x-forwarded-host')?.trim();
  const host = (forwarded || request.headers.get('host') || '').trim();
  if (host) {
    const hostname = host.split(':')[0].split('/')[0].toLowerCase();
    if (hostname) return hostname;
  }

  return request.nextUrl.hostname?.toLowerCase() || 'default';
}

export function resolveCompanyIdFromRequest(request: NextRequest): string | undefined {
  const header =
    request.headers.get('x-company-id')?.trim() ||
    request.headers.get('X-Company-Id')?.trim();
  if (header) return header;

  const fromQuery = request.nextUrl.searchParams.get('companyIds')?.split(',')[0]?.trim();
  return fromQuery || undefined;
}

export function resolveClientIpFromRequest(request: NextRequest): string | undefined {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return request.headers.get('x-real-ip')?.trim() || undefined;
}

export function resolveFingerprintFromRequest(request: NextRequest): string | undefined {
  return (
    request.headers.get('x-fingerprint')?.trim() ||
    request.headers.get('X-Fingerprint')?.trim() ||
    undefined
  );
}

export function resolveRateLimitContext(
  request: NextRequest,
  partial?: Partial<RateLimitContext>,
): RateLimitContext {
  return {
    tenantDomain: partial?.tenantDomain ?? resolveTenantDomainFromRequest(request),
    companyId: partial?.companyId ?? resolveCompanyIdFromRequest(request),
    userId: partial?.userId,
    username: partial?.username,
    ip: partial?.ip ?? resolveClientIpFromRequest(request),
    fingerprint: partial?.fingerprint ?? resolveFingerprintFromRequest(request),
  };
}

export function buildRateLimitKeyHash(
  tier: RateLimitTierConfig,
  context: RateLimitContext,
): string {
  const parts: string[] = [];
  for (const dimension of tier.keyBy) {
    switch (dimension) {
      case 'tenantDomain':
        parts.push(`tenant:${context.tenantDomain || 'default'}`);
        break;
      case 'companyId':
        parts.push(`company:${context.companyId ?? '-'}`);
        break;
      case 'userId':
        parts.push(`user:${context.userId ?? '-'}`);
        break;
      case 'username':
        parts.push(`username:${(context.username || '-').toLowerCase()}`);
        break;
      case 'ip':
        parts.push(`ip:${context.ip ?? '-'}`);
        break;
      case 'fingerprint':
        parts.push(`fp:${context.fingerprint ?? '-'}`);
        break;
      default:
        break;
    }
  }
  return hashRedisKeySegment(parts.join('|'));
}
