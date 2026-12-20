/**
 * Apply Select option include/exclude id filters.
 * - `includeIds === null` → no whitelist restriction
 * - `includeIds` Set (possibly empty) → only those ids (empty = none)
 * - `excludeIds` removes ids unless currently selected (when `keepSelectedExcluded` is true)
 */
export function filterSelectOptionsByIds<T extends { id?: string | null }>(params: {
  options: T[];
  includeIds: Set<string> | null;
  excludeIds: Set<string>;
  selectedIds?: Set<string>;
}): T[] {
  let options = params.options;

  if (params.includeIds) {
    options = options.filter((opt) => {
      const id = opt.id ? String(opt.id) : '';
      if (!id) return false;
      return params.includeIds!.has(id);
    });
  }

  if (params.excludeIds.size === 0) return options;
  const selectedIds = params.selectedIds ?? new Set<string>();
  return options.filter((opt) => {
    const id = opt.id ? String(opt.id) : '';
    if (!id) return true;
    if (selectedIds.has(id)) return true;
    return !params.excludeIds.has(id);
  });
}
