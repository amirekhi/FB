import type { SchemaContentType } from '@/gradian-ui/schema-manager/types/form-schema';

/**
 * A content type is incomplete when it has no configuration beyond identity/label:
 * no field/section/wizard rules, no entity types, no user roles, and no linked business rules.
 */
export function isContentTypeIncomplete(ct: SchemaContentType | null | undefined): boolean {
  if (!ct) return true;
  const hasRules = Array.isArray(ct.rules) && ct.rules.length > 0;
  const hasEntityTypes = Array.isArray(ct.entityTypes) && ct.entityTypes.length > 0;
  const hasUserRoles = Array.isArray(ct.userRoles) && ct.userRoles.length > 0;
  const hasAllOrgAccess = Boolean(ct.accessToAllOrganization);
  const hasBusinessRules = Array.isArray(ct.businessRuleIds) && ct.businessRuleIds.length > 0;
  return !hasRules && !hasEntityTypes && !hasUserRoles && !hasAllOrgAccess && !hasBusinessRules;
}

export function hasIncompleteContentTypes(contentTypes: SchemaContentType[] | null | undefined): boolean {
  if (!Array.isArray(contentTypes) || contentTypes.length === 0) return false;
  return contentTypes.some(isContentTypeIncomplete);
}
