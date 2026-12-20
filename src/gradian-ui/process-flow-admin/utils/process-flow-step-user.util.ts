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
export const isProcessFlowSystemUserId: any = Stub;
export const processFlowSystemUserDisplay: any = Stub;
export const ProcessFlowStepUserDisplay: any = Stub;
export const TimelineStepGroup: any = Stub;
export const resolveAssignedByUserId: any = Stub;
export const collectUserIdsFromStepGroups: any = Stub;
export const collectRoleIdsFromStepGroups: any = Stub;
export const stepUserIdsNeedingHydration: any = Stub;
export const isInitiatorTaskActivityTypeId: any = Stub;
export const resolveStepAssignedByDisplay: any = Stub;
export const resolveStepAssignedToDisplay: any = Stub;
export const resolveStepCompletedByDisplay: any = Stub;
export const StepActorKind: any = Stub;
export const resolveStepAssignedToActorKind: any = Stub;
export const toStepUserDisplay: any = Stub;
export const stepUserDisplayFromSnapshot: any = Stub;
export const seedStepUserMapFromSnapshots: any = Stub;
export const buildStepUserMap: any = Stub;
