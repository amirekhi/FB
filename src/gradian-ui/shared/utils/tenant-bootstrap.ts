'use client';

import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { useTenantStore } from '@/stores/tenant.store';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { readDataSchemaRowsFromCache, persistDataSchemaRowsToCache } from '@/gradian-ui/indexdb-manager/data-record-cache';
import { shouldCacheDataSchema } from '@/gradian-ui/shared/configs/app-cache-registry';
import {
  cleanTenantDomain,
  findTenantByHostname,
  isLocalhostHostname,
  normalizeHostname,
  normalizeTenantDomains,
  tenantMatchesHostname,
} from '@/gradian-ui/shared/utils/tenant-hostname.util';
import {
  canChangeTenantOnHostname,
  DEFAULT_TENANT,
  DEMO_MODE,
} from '@/gradian-ui/shared/configs/env-config';
import { resolveTenantDomainForAuth as resolveTenantDomainForAuthUtil } from '@/gradian-ui/shared/utils/resolve-tenant-domain-for-auth.util';

export interface BootstrapTenant {
  id: string | number;
  name: string;
  title?: string;
  domain?: string | string[];
  logo?: string;
  [key: string]: unknown;
}

function tenantIdsEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a == null || b == null) return false;
  return String(a) === String(b);
}

/** Stable catalog fingerprint so store updates (and company-scope subscribers) are skipped when unchanged. */
function tenantAvailableLanguagesKey(tenant: BootstrapTenant): string {
  const raw = tenant.availableLanguages;
  if (!Array.isArray(raw) || raw.length === 0) return '';
  return raw
    .map((item) => {
      if (typeof item === 'string') return item.trim().toLowerCase();
      if (item && typeof item === 'object' && 'id' in item) {
        return String((item as { id?: unknown }).id ?? '')
          .trim()
          .toLowerCase();
      }
      return '';
    })
    .filter(Boolean)
    .sort()
    .join(',');
}

function tenantCatalogKey(tenants: BootstrapTenant[]): string {
  return tenants
    .map((t) => {
      const id = String(t?.id ?? '');
      if (!id) return '';
      const domains = [
        ...normalizeTenantDomains(t.domain),
        ...normalizeTenantDomains(t.defaultDomain),
      ]
        .map((d) => cleanTenantDomain(d))
        .filter(Boolean)
        .sort()
        .join(',');
      const label = String(t.title || t.name || '').trim().toLowerCase();
      const languages = tenantAvailableLanguagesKey(t);
      return `${id}:${domains}:${label}:${languages}`;
    })
    .filter(Boolean)
    .sort()
    .join('|');
}

/** Display label for header/org settings (title → name → domain → id). */
export function getTenantDisplayName(tenant: BootstrapTenant | null | undefined): string {
  if (!tenant) return '';
  const primary = tenant.title || tenant.name || normalizeTenantDomains(tenant.domain)[0];
  if (primary != null && String(primary).trim()) return String(primary).trim();
  if (tenant.id != null && String(tenant.id).trim() !== '') return String(tenant.id).trim();
  return '';
}

function normalizeTenantList(
  raw: BootstrapTenant[] | { data?: BootstrapTenant[]; items?: BootstrapTenant[] } | null | undefined,
): BootstrapTenant[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray((raw as { data?: BootstrapTenant[] }).data)) {
    return (raw as { data: BootstrapTenant[] }).data;
  }
  if (Array.isArray((raw as { items?: BootstrapTenant[] }).items)) {
    return (raw as { items: BootstrapTenant[] }).items;
  }
  return [];
}

export type ApplyTenantListSideEffectsOptions = {
  /** When true, suppress demo-only first-tenant fallback when hostname does not match. */
  hidden?: boolean;
  /** Only clear an invalid selection when the list came from a live API fetch. */
  validateSelection?: boolean;
  /**
   * When true (default), auto-select if selectedTenant is still null.
   * Pass true whenever recovering from None; false skips auto-select.
   */
  hasAutoSelected?: boolean;
};

/** Prefer non-empty domain arrays/strings so an empty catalog field cannot wipe a good persist. */
export function coalesceTenantDomain(
  primary: unknown,
  fallback: unknown,
): string | string[] | undefined {
  const primaryDomains = normalizeTenantDomains(primary);
  if (primaryDomains.length > 0) {
    return Array.isArray(primary) ? primaryDomains : primaryDomains[0];
  }
  const fallbackDomains = normalizeTenantDomains(fallback);
  if (fallbackDomains.length > 0) {
    return Array.isArray(fallback) ? fallbackDomains : fallbackDomains[0];
  }
  return undefined;
}

function mergeTenantFromList(tenant: BootstrapTenant, data: BootstrapTenant[]): BootstrapTenant {
  const fromList = data.find((row) => tenantIdsEqual(row.id, tenant.id));
  return {
    ...(fromList ?? {}),
    ...tenant,
    domain: coalesceTenantDomain(fromList?.domain, tenant.domain),
    defaultDomain:
      coalesceTenantDomain(fromList?.defaultDomain, tenant.defaultDomain) ??
      tenant.defaultDomain ??
      fromList?.defaultDomain,
    // Prefer catalog languages so a slim persisted selection cannot wipe richer cache data.
    availableLanguages:
      fromList?.availableLanguages ?? tenant.availableLanguages,
  };
}

function toFullTenant(tenant: BootstrapTenant): BootstrapTenant {
  return {
    ...tenant,
    domain: coalesceTenantDomain(tenant.domain, tenant.defaultDomain) ?? '',
  };
}

/**
 * True when the UI may keep selectedTenant null ("None / Use Domain").
 * Locked hosts (not in NEXT_PUBLIC_ALLOW_CHANGE_TENANT_DOMAINS) must never stay None.
 */
export function mayLeaveTenantUnselected(hostname: string): boolean {
  if (!hostname) return true;
  if (isLocalhostHostname(hostname)) return true;
  return canChangeTenantOnHostname(hostname);
}

/**
 * Resolve catalog tenant for the current browser host.
 * Falls back to DEFAULT_TENANT host and single-tenant catalogs.
 */
export function findTenantForCurrentHost(
  data: BootstrapTenant[],
  hostname: string,
): BootstrapTenant | undefined {
  if (!hostname || isLocalhostHostname(hostname)) return undefined;

  const direct = findTenantByHostname(data, hostname);
  if (direct) return direct;

  if (DEFAULT_TENANT) {
    const defaultHost = cleanTenantDomain(DEFAULT_TENANT);
    if (defaultHost) {
      const fromDefault = findTenantByHostname(data, defaultHost);
      if (fromDefault) return fromDefault;
    }
  }

  // Single-tenant deployments: if only one row exists, use it rather than leave None.
  if (data.length === 1) {
    return data[0];
  }

  return undefined;
}

/**
 * Match current hostname to tenant.domain and set selectedTenant (same rules as login x-tenant-domain).
 * Re-validates persisted selections so a tenant from another domain cannot stick on the wrong host.
 * Never leaves production on "None" when a hostname / DEFAULT_TENANT / single-tenant match exists.
 */
export function applyTenantListSideEffects(
  data: BootstrapTenant[],
  options: ApplyTenantListSideEffectsOptions = {},
): boolean {
  const hidden = options.hidden ?? true;
  const validateSelection = options.validateSelection ?? false;
  const hasAutoSelected = options.hasAutoSelected ?? true;

  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  const { selectedTenant, setSelectedTenant } = useTenantStore.getState();
  const domainMatch = findTenantForCurrentHost(data, hostname);
  let changed = false;

  if (selectedTenant && validateSelection) {
    const tenantStillExists = data.some((tenant) => tenantIdsEqual(tenant.id, selectedTenant.id));
    if (!tenantStillExists) {
      loggingCustom(
        LogType.CLIENT_LOG,
        'warn',
        `[tenant-bootstrap] Selected tenant "${getTenantDisplayName(selectedTenant)}" not in fetched list; keeping current selection`,
      );
      const { tenants: currentTenants, setTenants: setStoreTenants } = useTenantStore.getState();
      if (!currentTenants.some((t) => tenantIdsEqual(t.id, selectedTenant.id))) {
        setStoreTenants([selectedTenant as BootstrapTenant, ...currentTenants]);
      }
    }
  }

  if (!isLocalhostHostname(hostname) && selectedTenant) {
    const merged = mergeTenantFromList(selectedTenant, data);
    if (tenantMatchesHostname(merged, hostname)) {
      const nextDomain = coalesceTenantDomain(merged.domain, selectedTenant.domain);
      const prevDomain = coalesceTenantDomain(selectedTenant.domain, undefined);
      const domainChanged =
        JSON.stringify(normalizeTenantDomains(nextDomain)) !==
        JSON.stringify(normalizeTenantDomains(prevDomain));
      const languagesChanged =
        tenantAvailableLanguagesKey(merged) !==
        tenantAvailableLanguagesKey(selectedTenant as BootstrapTenant);
      if (
        domainChanged ||
        languagesChanged ||
        getTenantDisplayName(merged) !== getTenantDisplayName(selectedTenant)
      ) {
        setSelectedTenant({ ...merged, domain: nextDomain ?? merged.domain });
        changed = true;
      }
    } else if (domainMatch) {
      loggingCustom(
        LogType.CLIENT_LOG,
        'warn',
        `[tenant-bootstrap] Selected tenant "${getTenantDisplayName(selectedTenant)}" does not match host ${normalizeHostname(hostname)}; switching to domain match`,
      );
      setSelectedTenant(toFullTenant(domainMatch));
      changed = true;
    } else {
      // Never clear to null in production — intermittent catalog/domain gaps must not show "None (Use Domain)".
      loggingCustom(
        LogType.CLIENT_LOG,
        'warn',
        `[tenant-bootstrap] Selected tenant "${getTenantDisplayName(selectedTenant)}" does not match host ${normalizeHostname(hostname)}; keeping selection (no safer domain match)`,
      );
    }
  }

  const stillNone = !useTenantStore.getState().selectedTenant;
  if (data.length === 0 || !stillNone || !hasAutoSelected) {
    return changed;
  }

  if (isLocalhostHostname(hostname)) {
    loggingCustom(LogType.CLIENT_LOG, 'log', '[tenant-bootstrap] Hostname is localhost, skipping tenant auto-selection');
    return changed;
  }

  // Allow-listed hosts may keep "None"; still try a hostname match when one exists.
  // (Locked hosts continue below and must select.)

  if (domainMatch) {
    const fullTenant = toFullTenant(domainMatch);
    loggingCustom(
      LogType.CLIENT_LOG,
      'info',
      `[tenant-bootstrap] Auto-selected tenant "${fullTenant.name || fullTenant.id}" for ${normalizeHostname(hostname)} (domain ${String(domainMatch.domain ?? '')})`,
    );
    setSelectedTenant(fullTenant);
    return true;
  }

  if (!hidden && DEMO_MODE) {
    const firstTenant = data[0];
    if (firstTenant) {
      const fullTenant = toFullTenant(firstTenant);
      loggingCustom(
        LogType.CLIENT_LOG,
        'info',
        `[tenant-bootstrap] Demo mode: no domain match for ${normalizeHostname(hostname)}, selected first tenant`,
      );
      setSelectedTenant(fullTenant);
      return true;
    }
  }

  // Locked hosts must never show None — last resort when catalog has rows but no host match.
  if (!mayLeaveTenantUnselected(hostname) && data.length > 0) {
    const fallback = toFullTenant(data[0]);
    loggingCustom(
      LogType.CLIENT_LOG,
      'warn',
      `[tenant-bootstrap] Locked host ${normalizeHostname(hostname)}: no domain match; selecting first catalog tenant "${fallback.name || fallback.id}"`,
    );
    setSelectedTenant(fallback);
    return true;
  }

  loggingCustom(
    LogType.CLIENT_LOG,
    'info',
    `[tenant-bootstrap] No domain match for ${normalizeHostname(hostname)}, tenant left unselected`,
  );
  return changed;
}

export type BootstrapTenantsOptions = {
  hidden?: boolean;
  /** Refetch from API even when tenant list is already in memory (use after login). */
  forceNetwork?: boolean;
  /** Skip auto-select when selectedTenant is already set. */
  skipIfSelected?: boolean;
};

const TENANT_FETCH_ATTEMPTS = 3;

type TenantCatalogResponse = {
  success: boolean;
  data?: BootstrapTenant[] | { data?: BootstrapTenant[]; items?: BootstrapTenant[] };
  error?: string;
  statusCode?: number;
};

/** Single-flight so parallel bootstrap callers share one GET /api/data/tenants. */
let tenantCatalogFetchInFlight: Promise<TenantCatalogResponse> | null = null;
let tenantCatalogFetchBypassCache = false;

async function fetchTenantCatalogWithRetry(options?: {
  bypassClientCache?: boolean;
  /** Bypass Redis catalog_tenants via nocache=true (recovery after stale empty/fail cache). */
  bypassRedis?: boolean;
}): Promise<TenantCatalogResponse> {
  const bypassClientCache = options?.bypassClientCache === true;
  const bypassRedis = options?.bypassRedis === true;

  // Reuse in-flight only when cache policy matches (avoid a soft fetch stealing a forced refresh).
  if (
    tenantCatalogFetchInFlight &&
    tenantCatalogFetchBypassCache === bypassClientCache &&
    !bypassRedis
  ) {
    return tenantCatalogFetchInFlight;
  }

  tenantCatalogFetchBypassCache = bypassClientCache;
  tenantCatalogFetchInFlight = (async () => {
    let last: TenantCatalogResponse = { success: false, error: 'not attempted' };

    for (let attempt = 1; attempt <= TENANT_FETCH_ATTEMPTS; attempt += 1) {
      const response = await apiRequest<
        BootstrapTenant[] | { data?: BootstrapTenant[]; items?: BootstrapTenant[] }
      >('/api/data/tenants', {
        method: 'GET',
        callerName: 'TenantSelector',
        // Soft loads may hit IndexedDB; forced bootstrap bypasses client cache.
        // Redis still caches the BFF response unless bypassRedis (nocache).
        disableCache: bypassClientCache,
        params: bypassRedis ? { nocache: 'true' } : undefined,
      });
      last = response;
      if (response.success && response.data) {
        return response;
      }
      loggingCustom(
        LogType.CLIENT_LOG,
        'warn',
        `[tenant-bootstrap] Tenant list attempt ${attempt}/${TENANT_FETCH_ATTEMPTS} failed: ${response.error || 'unknown'} (status ${response.statusCode ?? 'n/a'})`,
      );
      if (attempt < TENANT_FETCH_ATTEMPTS) {
        await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
      }
    }

    return last;
  })().finally(() => {
    tenantCatalogFetchInFlight = null;
  });

  return tenantCatalogFetchInFlight;
}

/**
 * Load tenants (store → IndexedDB → API), persist cache, and auto-select by hostname.
 * Safe to call from layout on login and from TenantSelector.
 */
export async function bootstrapTenants(options: BootstrapTenantsOptions = {}): Promise<BootstrapTenant[]> {
  const hidden = options.hidden ?? true;
  const forceNetwork = options.forceNetwork ?? false;
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  const lockedHostMustSelect = Boolean(hostname) && !mayLeaveTenantUnselected(hostname);

  if (options.skipIfSelected) {
    const { selectedTenant, tenants } = useTenantStore.getState();
    if (selectedTenant && tenants.length > 0) {
      applyTenantListSideEffects(tenants, {
        hidden,
        validateSelection: false,
        // Keep auto-select enabled so a bad reconcile can still recover via domainMatch.
        hasAutoSelected: true,
      });
      return tenants;
    }
  }

  const { setTenants: setStoreTenants } = useTenantStore.getState();

  if (!forceNetwork) {
    const tenantsFromStore = useTenantStore.getState().tenants;
    if (tenantsFromStore.length > 0) {
      applyTenantListSideEffects(tenantsFromStore, { hidden, validateSelection: false, hasAutoSelected: true });
      if (!lockedHostMustSelect || useTenantStore.getState().selectedTenant) {
        return tenantsFromStore;
      }
      // Locked host still None with an in-memory catalog — fall through to network (+ Redis bypass).
    } else if (shouldCacheDataSchema('tenants')) {
      try {
        const cachedRows = await readDataSchemaRowsFromCache<BootstrapTenant>('tenants');
        if (Array.isArray(cachedRows) && cachedRows.length > 0) {
          setStoreTenants(cachedRows);
          applyTenantListSideEffects(cachedRows, { hidden, validateSelection: false, hasAutoSelected: true });
          if (!lockedHostMustSelect || useTenantStore.getState().selectedTenant) {
            return cachedRows;
          }
        }
      } catch (cacheError) {
        loggingCustom(
          LogType.CLIENT_LOG,
          'warn',
          `[tenant-bootstrap] IndexedDB read failed: ${cacheError instanceof Error ? cacheError.message : String(cacheError)}`,
        );
      }
    }
  }

  // Locked hosts that are still None must not trust a possibly empty Redis pin.
  // Soft loads and allow-listed hosts still benefit from catalog_tenants.
  const bypassRedis =
    lockedHostMustSelect && !useTenantStore.getState().selectedTenant;

  const response = await fetchTenantCatalogWithRetry({
    bypassClientCache: forceNetwork || bypassRedis,
    bypassRedis,
  });

  if (!response.success || !response.data) {
    loggingCustom(
      LogType.CLIENT_LOG,
      'warn',
      `[tenant-bootstrap] Tenant list failed after retries: ${response.error || 'unknown'} (status ${response.statusCode ?? 'n/a'})`,
    );
    // Still attempt side-effects on whatever catalog we already have (memory / prior persist).
    const existing = useTenantStore.getState().tenants;
    if (existing.length > 0) {
      applyTenantListSideEffects(existing, { hidden, validateSelection: false, hasAutoSelected: true });
    }
    return existing;
  }

  const data = normalizeTenantList(response.data);
  const previous = useTenantStore.getState().tenants;
  const catalogChanged = tenantCatalogKey(previous) !== tenantCatalogKey(data);

  // Avoid rewriting the tenants array when the catalog is unchanged — subscribers like
  // useCompanyScopeIds would otherwise re-resolve and refetch page lists (e.g. purchase-requests).
  // Domain/label enrichment must still count as a change (stale IDB rows often lack domains).
  if (catalogChanged) {
    setStoreTenants(data);
  }

  if (shouldCacheDataSchema('tenants') && catalogChanged) {
    try {
      await persistDataSchemaRowsToCache('tenants', data);
    } catch (cacheWriteError) {
      loggingCustom(
        LogType.CLIENT_LOG,
        'warn',
        `[tenant-bootstrap] IndexedDB persist failed: ${cacheWriteError instanceof Error ? cacheWriteError.message : String(cacheWriteError)}`,
      );
    }
  }

  // Always reconcile against the network payload after a fetch — never re-apply a stale
  // in-memory catalog that may be missing domains (that leaves production on "None").
  applyTenantListSideEffects(data, {
    hidden,
    validateSelection: catalogChanged,
    hasAutoSelected: true,
  });

  // Locked host still None after a Redis-served catalog: one nocache retry.
  if (
    lockedHostMustSelect &&
    !useTenantStore.getState().selectedTenant &&
    !bypassRedis
  ) {
    loggingCustom(
      LogType.CLIENT_LOG,
      'warn',
      '[tenant-bootstrap] Locked host still None after catalog fetch; retrying with nocache',
    );
    const retry = await fetchTenantCatalogWithRetry({
      bypassClientCache: true,
      bypassRedis: true,
    });
    if (retry.success && retry.data) {
      const retryData = normalizeTenantList(retry.data);
      if (tenantCatalogKey(useTenantStore.getState().tenants) !== tenantCatalogKey(retryData)) {
        setStoreTenants(retryData);
        if (shouldCacheDataSchema('tenants')) {
          try {
            await persistDataSchemaRowsToCache('tenants', retryData);
          } catch {
            // non-fatal
          }
        }
      }
      applyTenantListSideEffects(retryData, {
        hidden,
        validateSelection: true,
        hasAutoSelected: true,
      });
      return retryData;
    }
  }

  return data;
}

/** Domain sent as x-tenant-domain on login — selected tenant domain, DEFAULT_TENANT, or hostname. */
export function resolveTenantDomainForAuth(): string | undefined {
  return resolveTenantDomainForAuthUtil();
}
