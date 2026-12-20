import { DEFAULT_TENANT } from '@/gradian-ui/shared/configs/env-config';
import {
  cleanTenantDomain,
  isLocalhostHostname,
} from '@/gradian-ui/shared/utils/tenant-hostname.util';

/** Normalize tenant domain strings from headers, env, or host. */
export function normalizePresenceTenantDomain(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('://')) {
      return new URL(trimmed).hostname || trimmed;
    }
  } catch {
    // use trimmed as-is
  }
  return trimmed.split(':')[0] || trimmed;
}

/**
 * On localhost, map `localhost` to DEFAULT_TENANT so auth/login, heartbeats, and
 * queries share the same tenant when no production hostname is in play.
 * DEMO_MODE is not required — localhost itself is the signal.
 */
export function alignPresenceTenantDomain(domain: string): string {
  const normalized = normalizePresenceTenantDomain(domain);
  if (!normalized) return 'default';

  if (DEFAULT_TENANT && isLocalhostHostname(normalized)) {
    const fromDefault = normalizePresenceTenantDomain(DEFAULT_TENANT);
    if (fromDefault) return fromDefault.toLowerCase();
  }

  return normalized.toLowerCase();
}

/** Client-side tenant header for presence when only hostname is known. */
export function resolveClientPresenceTenantFallback(hostname: string): string {
  return alignPresenceTenantDomain(hostname || 'default');
}

/** When tenant store has no selection on localhost, prefer DEFAULT_TENANT. */
export function resolveClientPresenceTenantDomain(
  hostname: string,
  selectedTenantDomain: string | undefined,
): string {
  if (selectedTenantDomain?.trim()) {
    return alignPresenceTenantDomain(selectedTenantDomain);
  }
  return resolveClientPresenceTenantFallback(hostname);
}

export function clientSelectedTenantDomainHeader(
  tenant: { id?: string | number; domain?: unknown; defaultDomain?: string } | null | undefined,
  hostname: string,
): string | undefined {
  if (!tenant || tenant.id === -1) {
    return resolveClientPresenceTenantFallback(hostname);
  }

  const domains = Array.isArray(tenant.domain)
    ? tenant.domain.filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
    : typeof tenant.domain === 'string' && tenant.domain.trim()
      ? [tenant.domain.trim()]
      : [];

  if (hostname && domains.length > 0) {
    const hostNorm = hostname.toLowerCase().split(':')[0];
    const match = domains.find((entry) => {
      const clean = cleanTenantDomain(entry);
      return clean === hostNorm || hostNorm.endsWith(`.${clean}`);
    });
    if (match?.trim()) return alignPresenceTenantDomain(match);
  }

  if (domains.length > 0) {
    return alignPresenceTenantDomain(domains[0]);
  }

  const fromDefault =
    typeof tenant.defaultDomain === 'string' ? tenant.defaultDomain.trim() : '';
  if (fromDefault) return alignPresenceTenantDomain(fromDefault);

  return resolveClientPresenceTenantFallback(hostname);
}
