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
export const isAiBuilderStreamResponse: any = Stub;
export const AiBuilderStreamMeta: any = Stub;
export const AiBuilderStreamResult: any = Stub;
export const AI_BUILDER_STREAM_IDLE_TIMEOUT_MS: any = Stub;
export const PARTIAL_STREAM_WARNING: any = Stub;
export const EMPTY_AI_STREAM_NO_CONTENT: any = Stub;
export const resolveEmptyAiBuilderStreamError: any = Stub;
export const ReadAiBuilderStreamOptions: any = Stub;
export const parseGradianAiSseLine: any = Stub;
export const AiStreamDeltaBatcherOptions: any = Stub;
export const createAiStreamDeltaBatcher: any = Stub;
export const ReadAiBuilderStreamHandlers: any = Stub;
export const readAiBuilderStream: any = Stub;
