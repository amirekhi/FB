/* AUTO-GENERATED stand-in — third-app / host module excluded from form-builder extraction */
import React from 'react';

export default function Stub() { return null; }
export const Message = Stub;
export const SuspenseFallbackSkeleton = Stub;
export const SystemAdminGate = ({ children }: { children?: React.ReactNode }) => React.createElement(React.Fragment, null, children);
export function useSchemaBuilderAccess() {
  return { canView: true, canEdit: true, canAdmin: true, loading: false, accessLevel: 'admin' as const };
}
export function useBuilderLayoutProps() { return {}; }
export function builderBrowserTabTitle(t?: string) { return t || 'Form Builder'; }
export const config = { demoMode: true };
export function cn(...args: unknown[]) { return args.filter(Boolean).join(" "); }
export const __formBuilderStub = true;
export const invalidateSchemaById: any = Stub;
export const invalidateSchemaSummaries: any = Stub;
export const invalidateSchemaPublish: any = Stub;
export const invalidateTenantsCatalog: any = Stub;
export const invalidateCompaniesForTenant: any = Stub;
export const invalidateMenuForTenantCompany: any = Stub;
export const invalidateAppConfigCatalog: any = Stub;
export const invalidateAiAgentsCatalog: any = Stub;
export const invalidateDashboardsCatalog: any = Stub;
export const invalidateAiAgentById: any = Stub;
export const invalidateAiRoleById: any = Stub;
export const invalidateAiRolesCatalog: any = Stub;
export const invalidateAllAiRoleDetails: any = Stub;
export const invalidateAiRolesCacheIfNeeded: any = Stub;
export const invalidateActionTypeById: any = Stub;
export const invalidateActionTypesCatalog: any = Stub;
export const invalidateAllActionTypeDetails: any = Stub;
export const invalidateActionTypesCacheIfNeeded: any = Stub;
export const invalidateAllAiAgentDetails: any = Stub;
export const invalidateHarnessCatalog: any = Stub;
export const invalidateHarnessToolById: any = Stub;
export const invalidateHarnessPluginById: any = Stub;
export const invalidateRefDataCatalog: any = Stub;
export const invalidateFeatureManifestCatalog: any = Stub;
export const invalidateOrgRagCatalog: any = Stub;
export const invalidateAllCatalogCaches: any = Stub;
export const invalidateFromClearCacheRequest: any = Stub;
export const buildOrgRagVariantHash: any = Stub;
export const isCatalogRefSchema: any = Stub;
export const invalidateCatalogAfterDataMutation: any = Stub;
