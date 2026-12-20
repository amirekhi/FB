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
export const AiAgentModelBinding: any = Stub;
export const PlatformDefaultChatBindings: any = Stub;
export const providerKey: any = Stub;
export const connectionIdForModelProvider: any = Stub;
export const fetchPlatformDefaultChatBindings: any = Stub;
export const ensureAiAgentDefaultModels: any = Stub;
export const normalizeAiAgentModelBinding: any = Stub;
export const toAiAgentModelBindingStorage: any = Stub;
export const insertAgentModelBinding: any = Stub;
export const normalizeAiAgentModelBindings: any = Stub;
export const backfillAgentModelBindingApiKeyIds: any = Stub;
export const getAgentPrimaryModelId: any = Stub;
export const getAgentPrimaryModelBadgeLabel: any = Stub;
export const syncAgentModelFields: any = Stub;
export const modelIdsReferToSameCatalogModel: any = Stub;
export const UsedBindingForFallbackCheck: any = Stub;
export const didUseFallbackBinding: any = Stub;
