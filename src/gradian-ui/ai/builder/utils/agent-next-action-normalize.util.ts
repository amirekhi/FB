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
export const normalizeLegacyAiAgentsApiUrl: any = Stub;
export const isAiAgentsCatalogApiUrl: any = Stub;
export const isPresentationNextAction: any = Stub;
export const isWebpageNextAction: any = Stub;
export const isFillSchemaFormNextAction: any = Stub;
export const isFormValuesNextAction: any = Stub;
export const inferSaveBodyFormat: any = Stub;
export const resolveTargetSchemaFromNextAction: any = Stub;
export const resolveEntityIdFromResponse: any = Stub;
export const resolveTemplateUrl: any = Stub;
export const normalizeAgentNextAction: any = Stub;
export const AgentNextActionHints: any = Stub;
export const hasExecutableNextAction: any = Stub;
export const isAutoRunnableNextAction: any = Stub;
