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
export const resolvePreloadTenantDomainHeader: any = Stub;
export const isPassOrganizationalRagEnabled: any = Stub;
export const rewriteOrganizationRagRouteForBrowser: any = Stub;
export const resolveAllAgentPreloadRoutes: any = Stub;
export const LoadAgentPreloadRoutesResult: any = Stub;
export const loadAgentPreloadRoutes: any = Stub;
export const fetchAgentAndLoadPreloadRoutes: any = Stub;
export const APP_BUILDER_AGENT_ID: any = Stub;
export const APP_BUILDER_SCHEMAS_UTM: any = Stub;
export const rewriteSchemasCatalogPreloadRoute: any = Stub;
export const rewriteSchemasCatalogForAppBuilder: any = Stub;
export const normalizeSchemaPreloadRoute: any = Stub;
export const normalizeSchemaPreloadRouteEntry: any = Stub;
