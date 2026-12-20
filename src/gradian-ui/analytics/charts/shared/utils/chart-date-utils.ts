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
export const NullDateStrategy: any = Stub;
export const NULL_DATE_STRATEGIES: any = Stub;
export const parseNullDateStrategy: any = Stub;
export const normalizeDateCategoryKey: any = Stub;
export const formatCalendarDayFromLocalDate: any = Stub;
export const getTodayCalendarKey: any = Stub;
export const findTodayCategoryForMarkLine: any = Stub;
export const buildTodayVerticalMarkLine: any = Stub;
export const expandAxisSeriesWithNullDateStrategy: any = Stub;
export const CandlestickOhlcParsed: any = Stub;
export const expandCandlestickOhlcRows: any = Stub;
export const formatDateAtHierarchyLevel: any = Stub;
export const parseRowToDate: any = Stub;
export const categoryValuesMostlyDateLike: any = Stub;
export const buildVirtualDateHierarchyCategoryKey: any = Stub;
export const compareDateHierarchyCategoryKeys: any = Stub;
export const remapGregorianIsoCategoriesToShamsiDisplay: any = Stub;
export const finestLevelIsDay: any = Stub;
export const shouldApplyNullDateStrategyForChart: any = Stub;
export const resolveEffectiveDashboardCalendar: any = Stub;
export const formatDateValueForCalendar: any = Stub;
export const rewriteDatasetDatesForCalendar: any = Stub;
export const formatDateValueForGregorianExport: any = Stub;
export const rewriteDatasetDatesToGregorianForExport: any = Stub;
export const readDateAxisFromCategoryMapping: any = Stub;
export const mergeDateAxisIntoColumnMapping: any = Stub;
