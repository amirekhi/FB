'use client';

import {
  canChangeTenantOnHostname,
  DEFAULT_TENANT,
} from '@/gradian-ui/shared/configs/env-config';
import { useTenantStore } from '@/stores/tenant.store';
import { resolveXTenantDomainHeader } from '@/domains/auth/utils/tenant-domain-header.util';
import { isLocalhostHostname } from '@/gradian-ui/shared/utils/tenant-hostname.util';
import {
  alignPresenceTenantDomain,
  normalizePresenceTenantDomain,
} from '@/domains/presence/utils/resolve-presence-tenant-domain';
import { waitForZustandPersistHydration } from '@/gradian-ui/shared/utils/zustand-persist-hydration.util';

/**
 * Wait until encrypted tenant-store persist has rehydrated (or skip if unavailable).
 * Auth routes omit PersistedAuthStoreSync, so this kicks `rehydrate()` itself.
 */
export async function waitForTenantStoreHydration(
  timeoutMs = 3000,
): Promise<void> {
  await waitForZustandPersistHydration(useTenantStore.persist, timeoutMs);
}

function normalizeAuthTenantDomain(value: string | undefined): string | undefined {
  if (!value?.trim()) return undefined;
  const normalized = normalizePresenceTenantDomain(value);
  if (!normalized || isLocalhostHostname(normalized)) return undefined;
  return alignPresenceTenantDomain(normalized);
}

/**
 * Resolve tenant domain header for auth API calls without pulling tenant-bootstrap / IndexedDB.
 * Never returns localhost — auth backends reject it.
 *
 * Non-allow-listed hosts always use DNS hostname.
 * Allow-listed hosts (NEXT_PUBLIC_ALLOW_CHANGE_TENANT_DOMAINS) may use the selected tenant.
 */
export function resolveTenantDomainForAuth(): string | undefined {
  if (typeof window === 'undefined') return undefined;

  const hostname = window.location.hostname?.trim() || '';
  if (hostname && !isLocalhostHostname(hostname) && !canChangeTenantOnHostname(hostname)) {
    return normalizeAuthTenantDomain(hostname);
  }

  const { selectedTenant } = useTenantStore.getState();
  const fromHeader = normalizeAuthTenantDomain(resolveXTenantDomainHeader(selectedTenant));
  if (fromHeader) return fromHeader;

  if (hostname && !isLocalhostHostname(hostname)) {
    return normalizeAuthTenantDomain(hostname);
  }

  return normalizeAuthTenantDomain(DEFAULT_TENANT);
}
