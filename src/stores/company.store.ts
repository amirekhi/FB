import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { sanitizeNestedData } from '@/gradian-ui/shared/utils/security.util';
import { getZustandDevToolsConfig } from '@/gradian-ui/shared/utils/zustand-devtools.util';
import { createEncryptedStorage } from '@/gradian-ui/shared/utils/encrypted-local-storage';
import { slimPersistedCompanyMap } from '@/gradian-ui/shared/utils/client-storage-budget';
import { useTenantStore } from '@/stores/tenant.store';

interface Company {
  id: string | number;
  name: string;
  logo?: string;
  abbreviation?: string;
  [key: string]: any;
}

/** Persisted map key when no tenant is selected (demo / localhost). */
export const COMPANY_STORE_NO_TENANT_KEY = '__no_tenant__';

export function resolveCompanyStoreTenantKey(
  tenantId?: string | number | null,
): string {
  if (tenantId === undefined || tenantId === null || String(tenantId).trim() === '') {
    return COMPANY_STORE_NO_TENANT_KEY;
  }
  return String(tenantId);
}

function getCurrentCompanyStoreTenantKey(): string {
  const tenant = useTenantStore.getState().selectedTenant;
  return resolveCompanyStoreTenantKey(tenant?.id);
}

interface CompanyState {
  /** Company selection per tenant (persisted). */
  selectedCompaniesByTenant: Record<string, Company | null>;
  /** Active company for the current tenant (derived, kept in sync for subscribers). */
  selectedCompany: Company | null;
  setSelectedCompany: (company: Company | null) => void;
  getCompanyId: () => string | number | null;
  clearSelectedCompany: () => void;
  /** Re-read `selectedCompany` from the map for the active tenant (after cross-tab rehydrate). */
  syncSelectedCompanyForCurrentTenant: () => void;
}

type PersistedCompanySlice = {
  selectedCompaniesByTenant?: Record<string, Company | null>;
  selectedCompany?: Company | null;
};

function pickCompanyForTenantKey(
  map: Record<string, Company | null>,
  tenantKey: string,
): Company | null {
  return map[tenantKey] ?? null;
}

export const useCompanyStore = create<CompanyState>()(
  devtools(
    persist(
      (set, get) => ({
        selectedCompaniesByTenant: {},
        selectedCompany: null,

        setSelectedCompany: (company: Company | null) => {
          const sanitizedCompany = company ? sanitizeNestedData(company) : null;
          const tenantKey = getCurrentCompanyStoreTenantKey();
          set(
            (state) => ({
              selectedCompaniesByTenant: {
                ...state.selectedCompaniesByTenant,
                [tenantKey]: sanitizedCompany,
              },
              selectedCompany: sanitizedCompany,
            }),
            false,
            'setSelectedCompany',
          );
        },

        getCompanyId: () => {
          const company = get().selectedCompany;
          if (company && company.id !== -1) {
            return company.id;
          }
          return null;
        },

        clearSelectedCompany: () => {
          set(
            { selectedCompaniesByTenant: {}, selectedCompany: null },
            false,
            'clearSelectedCompany',
          );
        },

        syncSelectedCompanyForCurrentTenant: () => {
          const tenantKey = getCurrentCompanyStoreTenantKey();
          const company = pickCompanyForTenantKey(
            get().selectedCompaniesByTenant,
            tenantKey,
          );
          const current = get().selectedCompany;
          if (
            (current?.id === undefined && company?.id === undefined) ||
            (current != null &&
              company != null &&
              String(current.id) === String(company.id))
          ) {
            return;
          }
          set({ selectedCompany: company }, false, 'syncSelectedCompanyForCurrentTenant');
        },
      }),
      {
        name: 'company-store',
        version: 2,
        storage: createEncryptedStorage(),
        // Async encrypted getItem must not update subscribers mid-mount (React 19).
        skipHydration: true,
        partialize: (state) => ({
          selectedCompaniesByTenant: slimPersistedCompanyMap(
            state.selectedCompaniesByTenant as Record<string, Record<string, unknown> | null>,
          ) as CompanyState['selectedCompaniesByTenant'],
        }),
        migrate: (persistedState) => {
          const persisted = persistedState as PersistedCompanySlice | undefined;
          if (!persisted || typeof persisted !== 'object') {
            return { selectedCompaniesByTenant: {} };
          }
          if (
            persisted.selectedCompaniesByTenant &&
            typeof persisted.selectedCompaniesByTenant === 'object'
          ) {
            return {
              selectedCompaniesByTenant: slimPersistedCompanyMap(
                persisted.selectedCompaniesByTenant as Record<string, Record<string, unknown> | null>,
              ),
            };
          }
          if (persisted.selectedCompany) {
            return {
              selectedCompaniesByTenant: slimPersistedCompanyMap({
                [COMPANY_STORE_NO_TENANT_KEY]: persisted.selectedCompany as Record<string, unknown>,
              }),
            };
          }
          return { selectedCompaniesByTenant: {} };
        },
        onRehydrateStorage: () => (state) => {
          if (!state) return;
          state.syncSelectedCompanyForCurrentTenant();
        },
      },
    ),
    getZustandDevToolsConfig<CompanyState>('company-store'),
  ),
);

if (typeof window !== 'undefined') {
  // Tenant switches after hydrate — onRehydrateStorage already syncs once on load.
  useTenantStore.subscribe((state, prevState) => {
    const nextId = state.selectedTenant?.id;
    const prevId = prevState.selectedTenant?.id;
    if (String(nextId ?? '') === String(prevId ?? '')) {
      return;
    }
    useCompanyStore.getState().syncSelectedCompanyForCurrentTenant();
  });
}
