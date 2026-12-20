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
export const sanitizeAnalyticsEmbedConfig: any = Stub;
export const isStructurallySafeAnalyticsUrl: any = Stub;
export const sanitizeAnalyticsSourceUrl: any = Stub;
export const isAnalyticsCodeBlock: any = Stub;
export const looksLikeAnalyticsFenceYaml: any = Stub;
export const parseAnalyticsFence: any = Stub;
