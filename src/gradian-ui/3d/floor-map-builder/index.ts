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
export const FLOOR_MAP_MM_TO_PX: any = Stub;
export const parseFloorMapYaml: any = Stub;
export const looksLikeFloorMapYaml: any = Stub;
export const looksLikeFloorMapInputYaml: any = Stub;
export const looksLikeFloorMapEmbedYaml: any = Stub;
export const normalizeFloorMapInputToSolverYaml: any = Stub;
export const packFloorMapInputToOutputYaml: any = Stub;
export const buildFloorMapReactFlowGraph: any = Stub;
export const FloorMapBuilder: any = Stub;
export const MarkdownFloorMapEmbed: any = Stub;
