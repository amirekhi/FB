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
export const CMR_OPEN_CHANGE_ASSESSMENT_ACTION_ID: any = Stub;
export const cmrChangeAssessmentNewHrefTemplate: any = Stub;
export const cmrChangeAssessmentEditHrefTemplate: any = Stub;
export const CMR_CHANGE_ASSESSMENTS_SECTION_ID: any = Stub;
export const ensureCmrChangeAssessmentQuickAction: any = (_schemaId: unknown, actions: unknown) => (Array.isArray(actions) ? [...actions] : []);
