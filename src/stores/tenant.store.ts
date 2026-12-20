import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { sanitizeNestedData } from '@/gradian-ui/shared/utils/security.util';
import { getZustandDevToolsConfig } from '@/gradian-ui/shared/utils/zustand-devtools.util';
import { createEncryptedStorage } from '@/gradian-ui/shared/utils/encrypted-local-storage';
import { slimPersistedTenant } from '@/gradian-ui/shared/utils/client-storage-budget';

interface Tenant {
  id: string | number;
  name: string;
  domain?: string | string[];
  [key: string]: any;
}

interface TenantState {
  tenants: Tenant[];
  setTenants: (tenants: Tenant[]) => void;
  clearTenants: () => void;
  selectedTenant: Tenant | null;
  setSelectedTenant: (tenant: Tenant | null) => void;
  clearSelectedTenant: () => void;
  getTenantId: () => string | number | null;
}

export const useTenantStore = create<TenantState>()(
  devtools(
    persist(
      (set, get) => ({
        tenants: [],

        setTenants: (tenants: Tenant[]) => {
          const sanitizedTenants = Array.isArray(tenants)
            ? (sanitizeNestedData(tenants) as Tenant[])
            : [];
          set({ tenants: sanitizedTenants }, false, 'setTenants');
        },

        clearTenants: () => {
          set({ tenants: [] }, false, 'clearTenants');
        },

        selectedTenant: null,

        setSelectedTenant: (tenant: Tenant | null) => {
          const sanitizedTenant = tenant ? sanitizeNestedData(tenant) : null;
          set({ selectedTenant: sanitizedTenant }, false, 'setSelectedTenant');
        },

        clearSelectedTenant: () => {
          set({ selectedTenant: null }, false, 'clearSelectedTenant');
        },

        getTenantId: () => {
          const tenant = get().selectedTenant;
          if (tenant && tenant.id !== -1) {
            return tenant.id;
          }
          return null;
        },
      }),
      {
        name: 'tenant-store',
        version: 1,
        storage: createEncryptedStorage(),
        partialize: (state) => ({
          // Do not persist the tenant catalog — it can become stale when scoped fetches
          // write a partial list. Always bootstrap from API / IndexedDB on load.
          selectedTenant: slimPersistedTenant(
            state.selectedTenant as Record<string, unknown> | null,
          ) as Tenant | null,
        }),
        migrate: (persistedState) => {
          const persisted = persistedState as { selectedTenant?: Record<string, unknown> | null } | undefined;
          return {
            selectedTenant: slimPersistedTenant(persisted?.selectedTenant ?? null) as Tenant | null,
          };
        },
        // Async encrypted getItem must not update subscribers mid-mount (React 19).
        skipHydration: true,
      }
    ),
    getZustandDevToolsConfig<TenantState>('tenant-store')
  )
);
