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
export const CHART_COMPARE_SELECTED_IDS_QUERY_PARAM: any = Stub;
export const encodeCompareSelectedIdsForQuery: any = Stub;
export const parseCompareSelectedIdsParam: any = Stub;
export const readCompareSelectedIdsFromSearchParams: any = Stub;
export const readCompareSelectedIdsFromContextQuery: any = Stub;
export const mergeCompareIntoAiContextQuery: any = Stub;
export const filterDatasetForChartCompare: any = Stub;
export const ChartCompareItem: any = Stub;
export const chartTypeSupportsCompareMode: any = Stub;
export const toCompareHighlightSet: any = Stub;
export const isCompareHidden: any = Stub;
export const collectChartCompareItems: any = Stub;
