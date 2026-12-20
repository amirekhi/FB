/**
 * Display and persistence helpers for entity tenant/company scope flags.
 * relatedTenants/relatedCompanies take precedence over allTenants/allCompanies
 * so legacy rows without explicit flags still render correctly in tables.
 */

export function hasRelatedScopeEntries(value: unknown): boolean {
  return Array.isArray(value) && value.length > 0;
}

/** True when the UI should show the "All Tenants" badge (not specific tenant badges). */
export function entityShowsAllTenants(entity: Record<string, unknown> | null | undefined): boolean {
  if (!entity) return true;
  if (hasRelatedScopeEntries(entity.relatedTenants)) {
    return false;
  }
  return entity.allTenants !== false;
}

/** True when the UI should show the "All Companies" badge (not specific company badges). */
export function entityShowsAllCompanies(entity: Record<string, unknown> | null | undefined): boolean {
  if (!entity) return true;
  if (hasRelatedScopeEntries(entity.relatedCompanies)) {
    return false;
  }
  return entity.allCompanies !== false;
}

/** Keep allTenants/allCompanies consistent with related* arrays before API save. */
export function normalizeEntityScopeFlagsForSave<T extends Record<string, unknown>>(data: T): T {
  const next: Record<string, unknown> = { ...data };

  if (hasRelatedScopeEntries(next.relatedTenants)) {
    next.allTenants = false;
  } else if (next.allTenants === true) {
    next.relatedTenants = [];
  }

  if (hasRelatedScopeEntries(next.relatedCompanies)) {
    next.allCompanies = false;
  } else if (next.allCompanies === true) {
    next.relatedCompanies = [];
  }

  return next as T;
}
