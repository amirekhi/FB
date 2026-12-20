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
export const TILE_FILTER_QUERY_PARAM: any = Stub;
export const buildTileFilterFromConditions: any = Stub;
export const collectDataSourceIdsFromColumnMapping: any = Stub;
export const createEmptyTileFilter: any = Stub;
export const createEmptyTileFilterCondition: any = Stub;
export const createEmptyTileFilterGroup: any = Stub;
export const getTileFilterConditions: any = Stub;
export const newTileFilterId: any = Stub;
export const resolveTileFilterColumns: any = Stub;
export const tileFilterHasConditions: any = Stub;
export const appendTileFilterQueryParam: any = Stub;
export const parseTileFilterQueryParamValue: any = Stub;
export const serializeTileFilterToQueryParamValue: any = Stub;
export const serializeTileFilterToQueryPayload: any = Stub;
export const applyTileFilterToDataset: any = Stub;
export const formatTileFilterHumanLines: any = Stub;
export const TileFilterDialog: any = Stub;
export const TileFilterIndicator: any = Stub;
export const TileFilterColumnSelect: any = Stub;
export const TileFilterConditionRow: any = Stub;
