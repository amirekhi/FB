'use client';

import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { resolveLocalizedField } from '@/gradian-ui/shared/utils/localization';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { useCompanyStore } from '@/stores/company.store';
import { useTenantStore } from '@/stores/tenant.store';
import { DEMO_MODE } from '@/gradian-ui/shared/configs/env-config';

export interface BootstrapCompany {
  id: string | number;
  name: string;
  logo?: string;
  [key: string]: unknown;
}

type RelatedCompanyLike = {
  id: string | number;
  label?: unknown;
  name?: unknown;
  logo?: string;
  logoUrl?: string;
};

function resolveLogoFromRecord(record: {
  logo?: unknown;
  logoUrl?: unknown;
}): string | undefined {
  const raw = record.logo ?? record.logoUrl;
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/** Popover remounts CompanySelector on each open; cache resolved rows per tenant to avoid repeat network. */
const companyOptionsByTenantId = new Map<string, BootstrapCompany[]>();

/** In-memory key for demo "no tenant" full company list (mirrors IndexedDB `companies` global list). */
const DEMO_NO_TENANT_COMPANY_OPTIONS_KEY = '__demo_no_tenant__';

function tenantIdKey(id: string | number | undefined | null): string | null {
  if (id === undefined || id === null) return null;
  return String(id);
}

function readRelatedCompaniesFromTenant(
  tenant: Record<string, unknown> | null | undefined,
): RelatedCompanyLike[] {
  if (!tenant) return [];
  const raw =
    (tenant as { relatedCompanies?: unknown }).relatedCompanies ??
    (tenant as { related_companies?: unknown }).related_companies;
  return Array.isArray(raw) ? (raw as RelatedCompanyLike[]) : [];
}

function resolveRelatedCompaniesForTenant(
  selectedTenant: Record<string, unknown> | null | undefined,
  storeTenants: Array<Record<string, unknown>>,
): RelatedCompanyLike[] {
  const fromSelected = readRelatedCompaniesFromTenant(selectedTenant);
  if (fromSelected.length > 0) return fromSelected;

  const tenantId = selectedTenant?.id;
  if (tenantId === undefined || tenantId === null || String(tenantId).trim() === '') {
    return [];
  }

  const fromList = storeTenants.find((tenant) => String(tenant.id) === String(tenantId));
  return readRelatedCompaniesFromTenant(fromList);
}

function resolveCompanyDisplayName(
  raw: unknown,
  language: string,
  defaultLang: string,
): string {
  return (
    resolveLocalizedField(raw as Parameters<typeof resolveLocalizedField>[0], language, defaultLang) ||
    ''
  ).trim();
}

function normalizeCompanyName(
  raw: unknown,
  language: string,
  defaultLang: string,
): string {
  return resolveCompanyDisplayName(raw, language, defaultLang) || 'Company';
}

function relatedCompanyHasUsableLabel(
  company: RelatedCompanyLike,
  language: string,
  defaultLang: string,
): boolean {
  return resolveCompanyDisplayName(company.label ?? company.name, language, defaultLang).length > 0;
}

function buildCompanyOptionsFromRelated(
  relatedCompanies: RelatedCompanyLike[],
  language: string,
  defaultLang: string,
  nameById?: Map<string, { name: string; logo?: string }>,
): BootstrapCompany[] {
  const mappedCompanies: BootstrapCompany[] = relatedCompanies.map((company) => {
    const fromStub = resolveCompanyDisplayName(company.label ?? company.name, language, defaultLang);
    const lookup = nameById?.get(String(company.id));
    return {
      id: company.id,
      name: fromStub || lookup?.name || 'Company',
      logo: resolveLogoFromRecord(company) ?? lookup?.logo,
    };
  });
  const allCompaniesOption: BootstrapCompany = { id: -1, name: 'All Companies' };
  return [allCompaniesOption, ...mappedCompanies];
}

async function fetchScopedCompanyCatalog(
  language: string,
  defaultLang: string,
): Promise<BootstrapCompany[]> {
  const response = await apiRequest<
    BootstrapCompany[] | { data?: BootstrapCompany[]; items?: BootstrapCompany[] }
  >('/api/data/companies', { method: 'GET', callerName: 'CompanyBootstrapCatalog' });
  if (!response.success || !response.data) return [];
  const data = Array.isArray(response.data)
    ? response.data
    : ((response.data as { data?: BootstrapCompany[]; items?: BootstrapCompany[] }).data ||
        (response.data as { data?: BootstrapCompany[]; items?: BootstrapCompany[] }).items ||
        []);
  return data
    .filter((c) => c.id !== -1)
    .map((c: Record<string, unknown>) => ({
      ...c,
      id: c.id as string | number,
      name: normalizeCompanyName(c.name, language, defaultLang),
      logo: resolveLogoFromRecord(c),
    })) as BootstrapCompany[];
}

function catalogNameById(rows: BootstrapCompany[]): Map<string, { name: string; logo?: string }> {
  const map = new Map<string, { name: string; logo?: string }>();
  for (const row of rows) {
    if (row.id === -1) continue;
    const name = typeof row.name === 'string' ? row.name.trim() : '';
    if (!name || name === 'Company') continue;
    map.set(String(row.id), { name, logo: typeof row.logo === 'string' ? row.logo : undefined });
  }
  return map;
}

function unwrapEntityRecord<T extends Record<string, unknown>>(raw: unknown): T | null {
  if (raw == null || typeof raw !== 'object') return null;
  if (Array.isArray(raw)) {
    const first = raw[0];
    return first && typeof first === 'object' && !Array.isArray(first) ? (first as T) : null;
  }
  const o = raw as Record<string, unknown>;
  if (Array.isArray(o.results) && o.results[0] && typeof o.results[0] === 'object') {
    return o.results[0] as T;
  }
  if (o.data != null && typeof o.data === 'object' && !Array.isArray(o.data)) {
    return unwrapEntityRecord<T>(o.data);
  }
  return raw as T;
}

function hasRealCompanyRows(rows: BootstrapCompany[] | undefined | null): boolean {
  return Boolean(rows?.some((c) => c.id !== -1 && String(c.id).trim() !== '-1'));
}

/** True when every real company row has a resolved display name (not the "Company" fallback). */
function hasUsableCompanyLabels(rows: BootstrapCompany[] | undefined | null): boolean {
  if (!hasRealCompanyRows(rows)) return false;
  return rows!
    .filter((c) => c.id !== -1 && String(c.id).trim() !== '-1')
    .every((c) => {
      const name = typeof c.name === 'string' ? c.name.trim() : '';
      return name.length > 0 && name !== 'Company';
    });
}

/** Cleared on logout / clear-cache so a session does not reuse prior tenant company lists. */
export function clearCompanySelectorResolvedOptionsCache(): void {
  companyOptionsByTenantId.clear();
}

/** Resolved company rows for a tenant (excludes loading); used by task-inbox scoping. */
export function getCachedCompanyOptionsForTenant(
  tenantId: string | number | undefined | null,
): BootstrapCompany[] | undefined {
  const key = tenantIdKey(tenantId);
  if (!key) return undefined;
  const cached = companyOptionsByTenantId.get(key);
  // Ignore sticky "All Companies"-only misses and label-less "Company" fallbacks.
  if (!hasUsableCompanyLabels(cached)) {
    if (cached) companyOptionsByTenantId.delete(key);
    return undefined;
  }
  return cached;
}

function resolveLanguage(): { language: string; defaultLang: string } {
  const defaultLang = getDefaultLanguage();
  const language = useLanguageStore.getState().language || defaultLang;
  return { language, defaultLang };
}

/**
 * Load company options for the active tenant (relatedCompanies → tenant detail → scoped list).
 */
export async function resolveCompanyOptionsForCurrentTenant(): Promise<BootstrapCompany[]> {
  const { language, defaultLang } = resolveLanguage();
  const tenant = useTenantStore.getState().selectedTenant as Record<string, unknown> | null;
  const storeTenants = useTenantStore.getState().tenants as Array<Record<string, unknown>>;

  if (
    tenant == null ||
    tenant.id === undefined ||
    tenant.id === null ||
    String(tenant.id).trim() === ''
  ) {
    if (!DEMO_MODE) {
      return [{ id: -1, name: 'All Companies' }];
    }
    if (companyOptionsByTenantId.has(DEMO_NO_TENANT_COMPANY_OPTIONS_KEY)) {
      const cached = companyOptionsByTenantId.get(DEMO_NO_TENANT_COMPANY_OPTIONS_KEY);
      if (hasRealCompanyRows(cached)) {
        return cached!;
      }
      companyOptionsByTenantId.delete(DEMO_NO_TENANT_COMPANY_OPTIONS_KEY);
    }
    try {
      const response = await apiRequest<
        BootstrapCompany[] | { data?: BootstrapCompany[]; items?: BootstrapCompany[] }
      >('/api/data/companies', { method: 'GET', callerName: 'CompanySelector' });
      if (response.success && response.data) {
        const data = Array.isArray(response.data)
          ? response.data
          : ((response.data as { data?: BootstrapCompany[]; items?: BootstrapCompany[] }).data ||
              (response.data as { data?: BootstrapCompany[]; items?: BootstrapCompany[] }).items ||
              []);
        const filteredData = data
          .filter((c) => c.id !== -1)
          .map((c: Record<string, unknown>) => ({
            ...c,
            id: c.id,
            name: normalizeCompanyName(c.name, language, defaultLang),
            logo: resolveLogoFromRecord(c),
          })) as BootstrapCompany[];
        const rows: BootstrapCompany[] = [{ id: -1, name: 'All Companies' }, ...filteredData];
        if (hasRealCompanyRows(rows)) {
          companyOptionsByTenantId.set(DEMO_NO_TENANT_COMPANY_OPTIONS_KEY, rows);
        }
        return rows;
      }
    } catch (demoGlobalError) {
      loggingCustom(
        LogType.CLIENT_LOG,
        'warn',
        `[company-bootstrap] Demo global companies list failed: ${demoGlobalError instanceof Error ? demoGlobalError.message : String(demoGlobalError)}`,
      );
    }
    return [{ id: -1, name: 'All Companies' }];
  }

  const tKey = tenantIdKey(tenant.id as string | number | undefined);
  if (tKey) {
    const cached = companyOptionsByTenantId.get(tKey);
    // Only reuse cache when labels are usable — never sticky-empty / "Company" fallbacks.
    if (hasUsableCompanyLabels(cached)) {
      return cached!;
    }
    if (cached) companyOptionsByTenantId.delete(tKey);
  }

  const applyRelatedList = async (relatedCompanies: RelatedCompanyLike[]) => {
    let nameById: Map<string, { name: string; logo?: string }> | undefined;
    const needsEnrichment = relatedCompanies.some(
      (company) => !relatedCompanyHasUsableLabel(company, language, defaultLang),
    );
    if (needsEnrichment) {
      try {
        nameById = catalogNameById(await fetchScopedCompanyCatalog(language, defaultLang));
      } catch (enrichError) {
        loggingCustom(
          LogType.CLIENT_LOG,
          'warn',
          `[company-bootstrap] Related-company label enrichment failed: ${enrichError instanceof Error ? enrichError.message : String(enrichError)}`,
        );
      }
    }
    const rows = buildCompanyOptionsFromRelated(
      relatedCompanies,
      language,
      defaultLang,
      nameById,
    );
    if (tKey && hasRealCompanyRows(rows)) {
      companyOptionsByTenantId.set(tKey, rows);
    }
    return rows;
  };

  let relatedCompanies = resolveRelatedCompaniesForTenant(tenant, storeTenants);
  if (relatedCompanies.length > 0) {
    return applyRelatedList(relatedCompanies);
  }

  if (tenant && tenant.id !== undefined && tenant.id !== null) {
    const tid = encodeURIComponent(String(tenant.id));
    const detailResponse = await apiRequest<Record<string, unknown> | { data?: unknown }>(
      `/api/data/tenants/${tid}`,
      { method: 'GET', callerName: 'CompanyBootstrapTenantDetail' },
    );
    if (detailResponse.success && detailResponse.data) {
      const record = unwrapEntityRecord<Record<string, unknown>>(detailResponse.data);
      relatedCompanies = readRelatedCompaniesFromTenant(record);
      if (relatedCompanies.length > 0) {
        const prev = useTenantStore.getState().selectedTenant;
        if (prev && String(prev.id) === String(tenant.id)) {
          useTenantStore.getState().setSelectedTenant({
            ...prev,
            relatedCompanies,
          });
        }
        return applyRelatedList(relatedCompanies);
      }
    }
  }

  try {
    const filteredData = await fetchScopedCompanyCatalog(language, defaultLang);
    const rows: BootstrapCompany[] = [{ id: -1, name: 'All Companies' }, ...filteredData];
    // Persist only when we have real companies; empty results must not block later retries.
    if (tKey && hasRealCompanyRows(rows)) {
      companyOptionsByTenantId.set(tKey, rows);
    } else if (tKey) {
      companyOptionsByTenantId.delete(tKey);
    }
    return rows;
  } catch (scopedListError) {
    loggingCustom(
      LogType.CLIENT_LOG,
      'warn',
      `[company-bootstrap] Scoped companies list failed: ${scopedListError instanceof Error ? scopedListError.message : String(scopedListError)}`,
    );
  }

  // Do not cache All-Companies-only fallback — a transient miss must be retryable.
  if (tKey) {
    companyOptionsByTenantId.delete(tKey);
  }
  return [{ id: -1, name: 'All Companies' }];
}

/** Company ids for the active tenant without calling `/api/data/companies` when relatedCompanies or bootstrap cache is available. */
export function readSyncCompanyIdsForTenant(
  tenant: Record<string, unknown> | null | undefined,
  storeTenants: Array<Record<string, unknown>> = [],
): string[] {
  const related = resolveRelatedCompaniesForTenant(tenant, storeTenants);
  const fromRelated = related
    .map((c) => String(c.id).trim())
    .filter((id) => id && id !== '-1');
  if (fromRelated.length > 0) {
    return [...new Set(fromRelated)];
  }

  const tKey = tenantIdKey(tenant?.id as string | number | undefined);
  if (tKey) {
    const cached = companyOptionsByTenantId.get(tKey);
    if (hasRealCompanyRows(cached)) {
      return [
        ...new Set(
          cached!
            .filter((c) => c.id !== -1)
            .map((c) => String(c.id).trim())
            .filter(Boolean),
        ),
      ];
    }
  }

  return [];
}

/** Pick a default company when none is selected or the selection is invalid for the tenant list. */
export function applyDefaultCompanySelection(companies: BootstrapCompany[]): void {
  if (companies.length === 0) return;

  const { selectedCompany, setSelectedCompany } = useCompanyStore.getState();
  const selectedInList =
    selectedCompany != null
      ? companies.find((c) => String(c.id) === String(selectedCompany.id))
      : undefined;

  // Refresh label/logo from the latest list (recovers persisted "Company" fallbacks).
  if (selectedInList) {
    if (
      selectedInList.name !== selectedCompany!.name ||
      selectedInList.logo !== selectedCompany!.logo
    ) {
      setSelectedCompany(selectedInList);
    }
    return;
  }

  const realCompanies = companies.filter((c) => c.id !== -1);
  if (realCompanies.length === 1) {
    setSelectedCompany(realCompanies[0]);
    return;
  }

  const allCompaniesOption = companies.find((c) => c.id === -1);
  setSelectedCompany(allCompaniesOption ?? companies[0]);
}

/**
 * Load companies for the current tenant and ensure a valid company is selected.
 * Safe to call from layout on login and when tenant changes (no Organization settings popover required).
 */
export async function bootstrapCompanyForCurrentTenant(): Promise<void> {
  const tenant = useTenantStore.getState().selectedTenant;
  if (!DEMO_MODE && !tenant?.id) {
    return;
  }

  try {
    const companies = await resolveCompanyOptionsForCurrentTenant();
    applyDefaultCompanySelection(companies);
  } catch (error) {
    loggingCustom(
      LogType.CLIENT_LOG,
      'warn',
      `[company-bootstrap] Failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
