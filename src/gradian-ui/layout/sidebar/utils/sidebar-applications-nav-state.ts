/**
 * Pure state machine for Applications nav (sidebar + apps page).
 * Keeps loading / ACL degraded / true-empty distinct so the UI never silently vanishes.
 */

export type SidebarApplicationsNavPhase =
  | 'loading'
  | 'acl_unavailable'
  | 'ready_empty'
  | 'ready_data';

export type SidebarApplicationsNavInput = {
  isLoading: boolean;
  /** False while role ids are still hydrating; nav stays loading until they are ready. */
  roleIdsReady: boolean;
  /** BFF catch-all ACL unavailable (503). */
  aclUnavailable: boolean;
  /** Any other schemas query error. */
  isError?: boolean;
  /** Schemas that already passed showInNavigation + ACL visibility filters. */
  visibleSchemaCount: number;
  /** Raw summary rows currently in React Query (may include previous good data). */
  cachedSchemaCount?: number;
};

export function resolveSidebarApplicationsNavPhase(
  input: SidebarApplicationsNavInput,
): SidebarApplicationsNavPhase {
  const {
    isLoading,
    roleIdsReady,
    aclUnavailable,
    isError,
    visibleSchemaCount,
    cachedSchemaCount = 0,
  } = input;

  if (aclUnavailable) {
    // Keep showing previous good data while retrying if we still have visible rows.
    if (visibleSchemaCount > 0) return 'ready_data';
    return 'acl_unavailable';
  }

  // Cached rows must not flash as ready while role ids are still hydrating.
  if (!roleIdsReady) {
    return 'loading';
  }

  if (isError && visibleSchemaCount === 0 && cachedSchemaCount === 0) {
    return 'acl_unavailable';
  }

  if (isLoading && visibleSchemaCount === 0) {
    return 'loading';
  }

  if (visibleSchemaCount === 0) {
    return 'ready_empty';
  }

  return 'ready_data';
}
