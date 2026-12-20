/**
 * Company scoping for list/graph/count filters.
 * - allCompanies=true → always included (not filtered by companyIds)
 * - Otherwise match entity.companyId or any relatedCompanies[].id in companyIds
 */

export function relatedCompanyIdsFromEntity(relatedCompanies: unknown): string[] {
  if (!Array.isArray(relatedCompanies) || relatedCompanies.length === 0) return [];
  const ids: string[] = [];
  for (const entry of relatedCompanies) {
    if (!entry || typeof entry !== 'object') continue;
    const o = entry as Record<string, unknown>;
    if (o.id != null && String(o.id).trim() !== '') {
      ids.push(String(o.id).trim());
      continue;
    }
    const item = o.item;
    if (item && typeof item === 'object' && item !== null && 'id' in item) {
      const iid = (item as { id?: unknown }).id;
      if (iid != null && String(iid).trim() !== '') ids.push(String(iid).trim());
    }
  }
  return ids;
}

export function entityMatchesCompanyIds(
  entity: Record<string, unknown> | null | undefined,
  companyIds: string[],
): boolean {
  if (!entity || companyIds.length === 0) return false;

  if (entity.allCompanies === true) {
    return true;
  }

  const entityCompanyId =
    entity.companyId != null && String(entity.companyId).trim() !== ''
      ? String(entity.companyId).trim()
      : null;
  if (entityCompanyId && companyIds.includes(entityCompanyId)) {
    return true;
  }

  const relatedIds = relatedCompanyIdsFromEntity(entity.relatedCompanies);
  return relatedIds.some((id) => companyIds.includes(id));
}

export function normalizeCompanyIdsParam(
  companyIds: string | string[] | undefined | null,
): string[] {
  if (!companyIds) return [];
  const raw = Array.isArray(companyIds)
    ? companyIds
    : companyIds.split(',').map((id) => id.trim());
  return raw.map((id) => String(id).trim()).filter((id) => id.length > 0);
}
