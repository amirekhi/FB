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
export const PrintoutReceipt: any = Stub;
export const PrintoutReceiptIframe: any = Stub;
export const useReceiptSvg: any = ((v: any) => () => v)({ svg: '', isLoading: false, error: null });
export const transformDocToSvg: any = Stub;
export const DEFAULT_PRINTER_CONFIG: any = Stub;
export const buildDocFromBarcodes: any = Stub;
export const printElementAsImage: any = Stub;
export const downloadElementAsImage: any = Stub;
export const captureElementAsDataUrl: any = Stub;
export const exportElementHtmlToPng: any = Stub;
export const PrintElementButton: any = Stub;
export const DownloadElementButton: any = Stub;
export const PrintAreaWrapper: any = Stub;
export const RenderPrintPageShell: any = Stub;
export const SchemaPrintPage: any = Stub;
export const SchemaPrintHeader: any = Stub;
export const SchemaPrintSkeleton: any = Stub;
export const useSchemaPrintData: any = ((v: any) => () => v)({ schema: null, entity: null, isSchemaLoading: false, isEntityLoading: false, error: null });
export const getSchemaPrintUrl: any = Stub;
export const getPrintSections: any = Stub;
export const isPrintFriendlyField: any = Stub;
export const PRINT_EXCLUDED_FIELD_NAMES: any = Stub;
export const PRINT_EXCLUDED_FIELD_ROLES: any = Stub;
export const PRINT_EXCLUDED_COMPONENTS: any = Stub;
