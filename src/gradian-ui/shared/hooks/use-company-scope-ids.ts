'use client';

import { useEffect, useMemo, useState } from 'react';
import { useCompanyStore } from '@/stores/company.store';
import { useTenantStore } from '@/stores/tenant.store';
import {
  getCachedCompanyOptionsForTenant,
  readSyncCompanyIdsForTenant,
  resolveCompanyOptionsForCurrentTenant,
} from '@/gradian-ui/shared/utils/company-bootstrap';

function companyIdsFromBootstrapRows(
  companies: Array<{ id: string | number }>,
): string[] {
  return [
    ...new Set(
      companies
        .filter((c) => c.id !== -1)
        .map((c) => String(c.id).trim())
        .filter(Boolean),
    ),
  ];
}

function relatedCompaniesFingerprint(
  tenant: Record<string, unknown> | null | undefined,
): string {
  if (!tenant) return '';
  const raw =
    (tenant as { relatedCompanies?: unknown }).relatedCompanies ??
    (tenant as { related_companies?: unknown }).related_companies;
  if (!Array.isArray(raw) || raw.length === 0) return '';
  return raw
    .map((entry) => {
      if (entry == null) return '';
      if (typeof entry === 'string' || typeof entry === 'number') return String(entry).trim();
      if (typeof entry === 'object' && entry !== null && 'id' in entry) {
        const id = (entry as { id?: unknown }).id;
        return id != null ? String(id).trim() : '';
      }
      return '';
    })
    .filter(Boolean)
    .sort()
    .join('|');
}

/**
 * Resolves company ids for list/data API filters.
 * Priority: tenant.relatedCompanies → bootstrap cache → resolveCompanyOptionsForCurrentTenant
 * (which itself prefers relatedCompanies before /api/data/companies).
 */
export function useCompanyScopeIds() {
  const selectedTenant = useTenantStore((s) => s.selectedTenant);
  const tenants = useTenantStore((s) => s.tenants);
  const selectedCompany = useCompanyStore((s) => s.selectedCompany);
  const tenantId = selectedTenant?.id;

  // Fingerprint tenant ids + relatedCompanies so hydrate of relatedCompanies re-resolves scope.
  const tenantsCatalogKey = useMemo(
    () =>
      tenants
        .map((t) => {
          const id = String(t?.id ?? '').trim();
          if (!id) return '';
          return `${id}:${relatedCompaniesFingerprint(t as Record<string, unknown>)}`;
        })
        .filter(Boolean)
        .sort()
        .join('|'),
    [tenants],
  );

  const selectedRelatedKey = useMemo(
    () => relatedCompaniesFingerprint(selectedTenant as Record<string, unknown> | null | undefined),
    [selectedTenant],
  );

  const syncIds = useMemo(
    () =>
      readSyncCompanyIdsForTenant(
        selectedTenant as Record<string, unknown> | null | undefined,
        tenants as Array<Record<string, unknown>>,
      ),
    [selectedTenant, tenantsCatalogKey, selectedRelatedKey],
  );

  // Prefer sync tenant/bootstrap ids immediately — do not stay "resolving" when known.
  const [availableIds, setAvailableIds] = useState<string[]>(syncIds);
  const [isResolving, setIsResolving] = useState(() => syncIds.length === 0);

  useEffect(() => {
    if (syncIds.length > 0) {
      setAvailableIds((prev) =>
        prev.length === syncIds.length && prev.every((id, i) => id === syncIds[i])
          ? prev
          : syncIds,
      );
      setIsResolving(false);
      return;
    }

    const cached =
      tenantId != null && tenantId !== ''
        ? getCachedCompanyOptionsForTenant(tenantId)
        : undefined;
    if (cached?.length) {
      const ids = companyIdsFromBootstrapRows(cached);
      if (ids.length > 0) {
        setAvailableIds(ids);
        setIsResolving(false);
        return;
      }
    }

    let cancelled = false;
    setIsResolving(true);
    void resolveCompanyOptionsForCurrentTenant()
      .then((companies) => {
        if (cancelled) return;
        setAvailableIds(companyIdsFromBootstrapRows(companies));
        setIsResolving(false);
      })
      .catch(() => {
        if (!cancelled) {
          setAvailableIds([]);
          setIsResolving(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [syncIds, tenantId, selectedRelatedKey]);

  // CompanyBootstrap may populate cache without mutating selectedTenant.relatedCompanies.
  useEffect(() => {
    if (syncIds.length > 0) return;
    const cached =
      tenantId != null && tenantId !== ''
        ? getCachedCompanyOptionsForTenant(tenantId)
        : undefined;
    if (!cached?.length) return;
    const ids = companyIdsFromBootstrapRows(cached);
    if (ids.length > 0) {
      setAvailableIds(ids);
      setIsResolving(false);
    }
  }, [selectedCompany, tenantId, syncIds]);

  return { availableIds, isResolving };
}
