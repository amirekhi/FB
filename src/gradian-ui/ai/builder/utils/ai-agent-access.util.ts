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
export const AI_AGENT_MANAGER_FEATURE_ID: any = Stub;
export const AiAgentPermissionFields: any = Stub;
export const AiAgentAccessContext: any = Stub;
export const extractUsernameFromUser: any = Stub;
export const shouldEnforceAiAgentPermissions: any = Stub;
export const isTempAiBuilderUseAllAgents: any = Stub;
export const applyLegacyPublishForAllTenantsDefault: any = Stub;
export const normalizeAiAgentPermissionFields: any = Stub;
export const getAgentPublishedForTenantIds: any = Stub;
export const isAgentPublishedForTenant: any = Stub;
export const extractUserRoleIdsFromUser: any = Stub;
export const resolveAllowedUserRoleIds: any = Stub;
export const getAgentAccessMappings: any = Stub;
export const resolveAgentMappedAccess: any = Stub;
export const canUserUseAgent: any = Stub;
export const canUserAdminAgent: any = Stub;
export const canUserSeeAgentInMenu: any = Stub;
export const filterAgentsForUser: any = Stub;
