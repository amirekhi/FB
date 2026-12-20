import { breakpoints } from '@/gradian-ui/shared/configs';

/** Card-style list on small screens; table on md+; hierarchy when schema is hierarchical. */
export type ResponsiveListViewDefault = 'list' | 'table' | 'hierarchy';

/** Tailwind `md` — keep in sync with ViewSwitcher / page toolbars. */
export const RESPONSIVE_LIST_VIEW_MD_QUERY = breakpoints.md;

export function resolveResponsiveListViewDefault(
  isMdUp: boolean,
  isHierarchical = false,
): ResponsiveListViewDefault {
  if (isHierarchical) return 'hierarchy';
  return isMdUp ? 'table' : 'list';
}

/**
 * Prefer responsive default when available; on mobile fall back to `grid`
 * (also card-like) before other modes.
 */
export function pickResponsiveListViewMode<T extends string>(
  preferred: ResponsiveListViewDefault,
  available: readonly T[],
  fallback: T,
): T {
  if (available.includes(preferred as T)) {
    return preferred as T;
  }
  if (preferred === 'list' && available.includes('grid' as T)) {
    return 'grid' as T;
  }
  if (available.includes('table' as T)) {
    return 'table' as T;
  }
  return available[0] ?? fallback;
}
