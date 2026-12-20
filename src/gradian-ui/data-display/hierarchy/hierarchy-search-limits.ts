/** Max rows requested/merged for hierarchy hybrid search (avoids multi‑MB client merges). */
export const HIERARCHY_SEARCH_MAX_RESULTS = 500;

/** Max nodes loaded when expanding the full forest (expand-all). */
export const HIERARCHY_FOREST_MAX_NODES = 2000;

export function capHierarchySearchResults<T>(rows: T[]): T[] {
  if (rows.length <= HIERARCHY_SEARCH_MAX_RESULTS) return rows;
  return rows.slice(0, HIERARCHY_SEARCH_MAX_RESULTS);
}
