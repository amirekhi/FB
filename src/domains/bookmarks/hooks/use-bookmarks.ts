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
export const BookmarkStatusResult: any = Stub;
export const useBookmarkQueryKey: any = ((v: any) => () => v)(['bookmarks', 'mock']);
export const useBookmarks: any = ((v: any) => () => v)({ data: [], isLoading: false, isFetching: false, isError: false, error: null, refetch: () => {} });
export const useBookmarkStatus: any = ((v: any) => () => v)({ data: { isBookmarked: false, bookmark: null }, isLoading: false, isFetching: false, isError: false, error: null });
export const useBookmarkMutations: any = ((v: any) => () => v)({ toggleBookmark: async () => {}, reorderBookmarks: async () => {}, invalidate: () => {}, queryKey: ['bookmarks', 'mock'] });
export const groupBookmarksByKey: any = Stub;
