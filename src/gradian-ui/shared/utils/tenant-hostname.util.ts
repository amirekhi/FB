/**
 * Hostname ↔ tenant.domain matching for auto-selecting the active tenant.
 * Supports tenant.domain as a single string or an array of domain URLs/hostnames.
 */

export interface TenantLike {
  id?: string | number;
  name?: string;
  title?: string;
  domain?: string | string[];
  defaultDomain?: string;
  /** Some catalogs expose the primary host here when `domain` is sparse. */
  subDomain?: string | string[];
  [key: string]: unknown;
}

export function normalizeHostname(hostname: string): string {
  return hostname.toLowerCase().trim().split(':')[0];
}

export function isLocalhostHostname(hostname: string): boolean {
  const h = normalizeHostname(hostname);
  return h === 'localhost' || h === '127.0.0.1' || h.startsWith('localhost:');
}

/** Strip protocol/port/path from a tenant.domain value for comparison. */
export function cleanTenantDomain(domain: string): string {
  return domain
    .toLowerCase()
    .trim()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split(':')[0];
}

/** Normalize tenant.domain (string or string[]) to a trimmed non-empty list. */
export function normalizeTenantDomains(domain: unknown): string[] {
  if (!domain) return [];
  if (Array.isArray(domain)) {
    return domain
      .filter((entry): entry is string => typeof entry === 'string')
      .map((entry) => entry.trim())
      .filter(Boolean);
  }
  if (typeof domain === 'string') {
    const trimmed = domain.trim();
    return trimmed ? [trimmed] : [];
  }
  return [];
}

export function domainEntryMatchesHostname(domainEntry: string, hostname: string): boolean {
  const normalizedHostname = normalizeHostname(hostname);
  const cleanDomain = cleanTenantDomain(domainEntry);
  if (!cleanDomain) return false;
  if (normalizedHostname === cleanDomain) return true;
  if (normalizedHostname.endsWith('.' + cleanDomain)) return true;
  return false;
}

/** Extract hostname from a domain entry (URL or bare hostname). */
export function extractHostnameFromDomainEntry(domainEntry: string): string {
  const trimmed = domainEntry.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return new URL(trimmed).hostname;
    }
  } catch {
    // fall through to cleanTenantDomain
  }
  return cleanTenantDomain(trimmed);
}

/**
 * Pick the best domain string for x-tenant-domain: hostname match first, else first entry, else defaultDomain.
 */
export function resolveTenantDomainForHeader(
  tenant: { domain?: unknown; defaultDomain?: string } | null | undefined,
  hostname?: string,
): string | undefined {
  if (!tenant) return undefined;

  const domains = normalizeTenantDomains(tenant.domain);
  if (hostname && domains.length > 0) {
    const match = domains.find((entry) => domainEntryMatchesHostname(entry, hostname));
    if (match) return match.trim();
    // Hostname was provided but this tenant is not configured for it — do not fall back to
    // an unrelated domain entry (prevents wrong x-tenant-domain on cross-tenant sessions).
    return undefined;
  }
  if (domains.length > 0) return domains[0].trim();

  const fromDefault = typeof tenant.defaultDomain === 'string' ? tenant.defaultDomain.trim() : '';
  if (fromDefault) return fromDefault;

  return undefined;
}

export function tenantMatchesHostname(tenant: TenantLike, hostname: string): boolean {
  const domains = [
    ...normalizeTenantDomains(tenant.domain),
    ...normalizeTenantDomains(tenant.defaultDomain),
    ...normalizeTenantDomains(tenant.subDomain),
  ];
  if (domains.length === 0) return false;
  return domains.some((entry) => domainEntryMatchesHostname(entry, hostname));
}

export function findTenantByHostname<T extends TenantLike>(
  tenants: readonly T[],
  hostname: string,
): T | undefined {
  if (!hostname || isLocalhostHostname(hostname)) return undefined;
  return tenants.find((tenant) => tenantMatchesHostname(tenant, hostname));
}

/**
 * Parse comma-separated hostnames from env (e.g. `localhost,dev.example.com`).
 * Strips quotes/brackets and normalizes each entry to a bare hostname.
 */
export function parseCommaSeparatedHostnames(raw: string | undefined | null): string[] {
  if (raw === undefined || raw === null || typeof raw !== 'string') return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];

  const normalized = trimmed.replace(/^\[|\]$/g, '');
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of normalized.split(',')) {
    const cleaned = cleanTenantDomain(part.replace(/^['"]|['"]$/g, ''));
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
  }
  return out;
}

/**
 * Exact hostname allow-list check (after normalization).
 * `localhost` / `127.0.0.1` match either entry interchangeably.
 */
export function isHostnameAllowListed(
  hostname: string | undefined | null,
  allowList: readonly string[],
): boolean {
  if (!hostname || allowList.length === 0) return false;
  const host = normalizeHostname(hostname);
  if (!host) return false;

  for (const entry of allowList) {
    const allowed = cleanTenantDomain(entry);
    if (!allowed) continue;
    if (host === allowed) return true;
    if (isLocalhostHostname(host) && isLocalhostHostname(allowed)) return true;
  }
  return false;
}

/**
 * Trusted x-tenant-domain for server proxies.
 * Allow-listed hosts may honor a client header; all others are locked to the request host
 * (or DEFAULT_TENANT on localhost).
 */
export function resolveTrustedTenantDomain(options: {
  requestHostname: string | undefined | null;
  clientTenantDomain?: string | undefined | null;
  defaultTenant?: string | undefined | null;
  allowChangeDomains: readonly string[];
}): string | undefined {
  const host = options.requestHostname
    ? normalizeHostname(options.requestHostname)
    : '';
  const canChange = isHostnameAllowListed(host, options.allowChangeDomains);
  const defaultTenant = options.defaultTenant
    ? cleanTenantDomain(options.defaultTenant)
    : '';

  const fromClientRaw = options.clientTenantDomain?.trim() || '';
  let fromClient = '';
  if (fromClientRaw) {
    try {
      if (fromClientRaw.startsWith('http://') || fromClientRaw.startsWith('https://')) {
        fromClient = new URL(fromClientRaw).hostname.toLowerCase();
      } else {
        fromClient = cleanTenantDomain(fromClientRaw);
      }
    } catch {
      fromClient = cleanTenantDomain(fromClientRaw);
    }
  }

  if (canChange) {
    if (fromClient && !isLocalhostHostname(fromClient)) return fromClient;
    if (host && !isLocalhostHostname(host)) return host;
    return defaultTenant || undefined;
  }

  if (host && !isLocalhostHostname(host)) return host;
  return defaultTenant || undefined;
}
