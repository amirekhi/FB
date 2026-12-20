import { useTenantStore } from '@/stores/tenant.store';
import { useCompanyStore } from '@/stores/company.store';
import { useUserStore } from '@/stores/user.store';

export interface AppContextData {
  tenantId?: string;
  tenantName?: string;
  selectedCompanyId?: string;
  companyName?: string;
  userId?: string;
  /** Alias of `userId` for {{appContext.currentUserId}} templates. */
  currentUserId?: string;
  username?: string;
  email?: string;
  tenant?: Record<string, unknown>;
  company?: Record<string, unknown>;
  user?: Record<string, unknown>;
  /**
   * Alias of `user` for {{appContext.currentUser}} / {{appContext.currentUser.id}} templates.
   * When used as a bare path, extractors resolve to the user id (picker-friendly).
   */
  currentUser?: Record<string, unknown>;
}

/**
 * Active app-level context from tenant, company, and user stores.
 * Used by {{appContext.*}} template placeholders (browser only).
 */
export function getAppContext(): AppContextData {
  if (typeof window === 'undefined') {
    return {};
  }

  try {
    const tenant = useTenantStore.getState().selectedTenant;
    const company = useCompanyStore.getState().selectedCompany;
    const user = useUserStore.getState().user;
    const tenantId = useTenantStore.getState().getTenantId();
    const companyId = useCompanyStore.getState().getCompanyId();
    const userId = useUserStore.getState().getUserId();

    const result: AppContextData = {};

    if (tenantId != null && tenantId !== -1) {
      result.tenantId = String(tenantId);
    }
    if (tenant?.name) {
      result.tenantName = String(tenant.name);
    }
    if (companyId != null && companyId !== -1) {
      result.selectedCompanyId = String(companyId);
    }
    if (company?.name) {
      result.companyName = String(company.name);
    }
    if (userId) {
      result.userId = userId;
      result.currentUserId = userId;
    }
    if (user?.username) {
      result.username = String(user.username);
    }
    if (user?.email) {
      result.email = String(user.email);
    }

    if (tenant) {
      result.tenant = {
        id: tenant.id,
        name: tenant.name,
        ...(tenant.domain !== undefined ? { domain: tenant.domain } : {}),
      };
    }
    if (company) {
      result.company = {
        id: company.id,
        name: company.name,
        ...(company.abbreviation !== undefined ? { abbreviation: company.abbreviation } : {}),
        ...(company.logo !== undefined ? { logo: company.logo } : {}),
      };
    }
    if (user) {
      const userPayload: Record<string, unknown> = {
        id: user.id,
        email: user.email,
        ...(user.username !== undefined ? { username: user.username } : {}),
        ...(user.name !== undefined ? { name: user.name } : {}),
        role: user.role,
      };
      result.user = userPayload;
      result.currentUser = userPayload;
    }

    return result;
  } catch {
    return {};
  }
}
