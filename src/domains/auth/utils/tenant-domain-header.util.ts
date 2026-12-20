import {
  canChangeTenantOnHostname,
  DEMO_MODE,
  DEFAULT_TENANT,
  getAllowChangeTenantDomains,
} from '@/gradian-ui/shared/configs/env-config';
import {
  cleanTenantDomain,
  isLocalhostHostname,
  resolveTenantDomainForHeader,
  resolveTrustedTenantDomain,
} from '@/gradian-ui/shared/utils/tenant-hostname.util';

type TenantLike = {
  id?: string | number;
  name?: string;
  domain?: string | string[];
  defaultDomain?: string;
} | null | undefined;

function hasUsableTenantSelection(tenant: TenantLike): boolean {
  return !!tenant && tenant.id !== -1 && tenant.id !== '-1';
}

/**
 * Domain from an explicit tenant selection only (no hostname / DEFAULT_TENANT fallback).
 */
function domainFromSelectedTenant(
  tenant: TenantLike,
  hostname: string,
): string | undefined {
  if (!hasUsableTenantSelection(tenant)) return undefined;

  // Prefer hostname match when available; otherwise first configured domain / defaultDomain.
  const matched = resolveTenantDomainForHeader(tenant, hostname || undefined);
  if (matched) return cleanTenantDomain(matched) || matched;

  const withoutHost = resolveTenantDomainForHeader(tenant, undefined);
  if (withoutHost) return cleanTenantDomain(withoutHost) || withoutHost;

  return undefined;
}

/**
 * Value for `x-tenant-domain` from the tenant selector (`selectedTenant`) and optional enriched record
 * (e.g. after loading `/api/data/tenants/:id`).
 *
 * Auth tenants live in Genora (dbname via `{{db_name}}`) and must be real tenant domains
 * (e.g. aryogen.cinnagen.com) — not app-shell hosts like app1.cinnagen.com.
 *
 * Security:
 * - Hosts in `NEXT_PUBLIC_ALLOW_CHANGE_TENANT_DOMAINS` may use the selected tenant.
 * - All other hosts are locked to the request hostname (or DEFAULT_TENANT on localhost).
 */
export function resolveXTenantDomainHeader(
  selectedTenant: TenantLike,
  enrichedTenant?: TenantLike,
): string | undefined {
  const hostname =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : '';

  const canChange = canChangeTenantOnHostname(hostname);
  if (!canChange) {
    return resolveTrustedTenantDomain({
      requestHostname: hostname,
      clientTenantDomain: undefined,
      defaultTenant: DEFAULT_TENANT,
      allowChangeDomains: getAllowChangeTenantDomains(),
    });
  }

  const fromSelected = domainFromSelectedTenant(selectedTenant, hostname);
  if (fromSelected) return fromSelected;

  const fromEnriched = domainFromSelectedTenant(enrichedTenant, hostname);
  if (fromEnriched) return fromEnriched;

  // Prefer live tenant DNS over DEFAULT_TENANT so aryogen.cinnagen.com login works in DEMO_MODE.
  if (hostname && !isLocalhostHostname(hostname)) {
    return hostname;
  }

  if (DEFAULT_TENANT) {
    return DEFAULT_TENANT;
  }

  return undefined;
}

/**
 * Orchid lookup APIs expect x-tenant-domain as tenant slug (e.g. gradianapp), not DNS hostname.
 */
export function resolveOrchidLookupTenantHeader(
  selectedTenant: TenantLike,
  enrichedTenant?: TenantLike,
): string | undefined {
  if (DEMO_MODE) {
    return undefined;
  }

  const name =
    (typeof selectedTenant?.name === 'string' && selectedTenant.name.trim()) ||
    (typeof enrichedTenant?.name === 'string' && enrichedTenant.name.trim()) ||
    '';
  if (name) return name.toLowerCase();

  const header = resolveXTenantDomainHeader(selectedTenant, enrichedTenant);
  if (header && !header.includes('.')) return header.toLowerCase();

  return undefined;
}
