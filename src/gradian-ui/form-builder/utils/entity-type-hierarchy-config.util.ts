import type {
  EntityTypeSystemFieldConfig,
  EntityTypeSystemFieldMode,
} from '@/gradian-ui/schema-manager/types/form-schema';
import type { NestedEntityTypeOption } from '@/gradian-ui/form-builder/utils/nested-entity-type-options.util';

export type EntityTypeApplyToHierarchyMap = Record<string, boolean>;

/** parentId → direct child ids (from nested preorder rows). */
export function buildEntityTypeChildrenMap(
  rows: ReadonlyArray<Pick<NestedEntityTypeOption, 'id' | 'parentId'>>,
): Map<string, string[]> {
  const children = new Map<string, string[]>();
  for (const row of rows) {
    const id = String(row.id ?? '').trim();
    if (!id) continue;
    const parentId = String(row.parentId ?? '').trim();
    if (!parentId || parentId === id) continue;
    const list = children.get(parentId) ?? [];
    list.push(id);
    children.set(parentId, list);
  }
  return children;
}

/** parentId → id for quick ancestor walks. */
export function buildEntityTypeParentById(
  rows: ReadonlyArray<Pick<NestedEntityTypeOption, 'id' | 'parentId'>>,
): Map<string, string> {
  const parentById = new Map<string, string>();
  for (const row of rows) {
    const id = String(row.id ?? '').trim();
    if (!id) continue;
    const parentId = String(row.parentId ?? '').trim();
    if (parentId && parentId !== id) parentById.set(id, parentId);
  }
  return parentById;
}

/** All descendants of `parentId` in preorder (children before grandchildren). */
export function listDescendantIds(
  parentId: string,
  childrenMap: Map<string, string[]>,
): string[] {
  const root = String(parentId ?? '').trim();
  if (!root) return [];
  const out: string[] = [];
  const visit = (id: string) => {
    const kids = childrenMap.get(id) ?? [];
    for (const childId of kids) {
      out.push(childId);
      visit(childId);
    }
  };
  visit(root);
  return out;
}

/**
 * Nearest ancestor with applyToHierarchy enabled, or null.
 * The row itself is never treated as its own apply ancestor.
 */
export function findApplyToHierarchyAncestorId(
  rowId: string,
  applyMap: EntityTypeApplyToHierarchyMap | null | undefined,
  parentById: Map<string, string>,
): string | null {
  if (!applyMap || typeof applyMap !== 'object') return null;
  let current = parentById.get(String(rowId ?? '').trim());
  const seen = new Set<string>();
  while (current) {
    if (seen.has(current)) break;
    seen.add(current);
    if (applyMap[current] === true) return current;
    current = parentById.get(current);
  }
  return null;
}

/**
 * True when any ancestor of `rowId` has applyToHierarchy enabled.
 * The row itself is never “locked by” its own flag.
 */
export function isEntityTypeRowLockedByHierarchy(
  rowId: string,
  applyMap: EntityTypeApplyToHierarchyMap | null | undefined,
  parentById: Map<string, string>,
): boolean {
  return findApplyToHierarchyAncestorId(rowId, applyMap, parentById) != null;
}

/** Precompute locked row ids for O(1) cell disable checks. */
export function buildLockedEntityTypeIdSet(
  rowIds: readonly string[],
  applyMap: EntityTypeApplyToHierarchyMap | null | undefined,
  parentById: Map<string, string>,
): Set<string> {
  const locked = new Set<string>();
  if (!applyMap || typeof applyMap !== 'object') return locked;
  for (const id of rowIds) {
    if (findApplyToHierarchyAncestorId(id, applyMap, parentById)) locked.add(id);
  }
  return locked;
}

/**
 * Case-insensitive label search. Keeps matching nodes and all ancestors
 * so nesting indent still makes sense.
 */
export function filterNestedEntityTypeOptionsBySearch(
  rows: NestedEntityTypeOption[],
  query: string,
): NestedEntityTypeOption[] {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return rows;

  const byId = new Map(rows.map((r) => [r.id, r]));
  const parentById = buildEntityTypeParentById(rows);
  const keep = new Set<string>();

  for (const row of rows) {
    if (row.label.toLowerCase().includes(q) || row.id.toLowerCase().includes(q)) {
      keep.add(row.id);
      let ancestor = parentById.get(row.id);
      while (ancestor) {
        if (keep.has(ancestor)) break;
        keep.add(ancestor);
        ancestor = parentById.get(ancestor);
      }
    }
  }

  return rows.filter((row) => keep.has(row.id) && byId.has(row.id));
}

/** Keep only `true` entries; return null when empty. */
export function normalizeApplyToHierarchyMap(
  raw: unknown,
): EntityTypeApplyToHierarchyMap | null {
  if (raw == null) return null;
  let source: unknown = raw;
  if (typeof raw === 'string') {
    try {
      source = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!source || typeof source !== 'object' || Array.isArray(source)) return null;
  const next: EntityTypeApplyToHierarchyMap = {};
  for (const [key, value] of Object.entries(source as Record<string, unknown>)) {
    const id = String(key ?? '').trim();
    if (!id || value !== true) continue;
    next[id] = true;
  }
  return Object.keys(next).length > 0 ? next : null;
}

/**
 * Copy parent modes onto every descendant for the given field ids.
 * Uses a single shallow clone of the config map (not per-cell spreads).
 */
export function cascadeEntityTypeModesToDescendants(
  draft: EntityTypeSystemFieldConfig | null | undefined,
  descendantIds: readonly string[],
  fieldIds: readonly string[],
  resolveMode: (fieldId: string) => EntityTypeSystemFieldMode,
): EntityTypeSystemFieldConfig {
  if (descendantIds.length === 0 || fieldIds.length === 0) {
    return { ...(draft || {}) };
  }

  const modesByField = new Map<string, EntityTypeSystemFieldMode>();
  for (const fieldId of fieldIds) {
    modesByField.set(fieldId, resolveMode(fieldId));
  }

  const next: EntityTypeSystemFieldConfig = { ...(draft || {}) };
  for (const childId of descendantIds) {
    const id = String(childId || '').trim();
    if (!id) continue;
    const row: Partial<Record<string, EntityTypeSystemFieldMode>> = {
      ...(next[id] || {}),
    };
    for (const fieldId of fieldIds) {
      const mode = modesByField.get(fieldId);
      if (mode != null) row[fieldId] = mode;
    }
    next[id] = row;
  }
  return next;
}

/**
 * Bulk-write resolved modes for many rows (Apply materialize).
 * One config clone; one row object per entity type.
 */
export function materializeEntityTypeSystemFieldConfig(
  rowIds: readonly string[],
  fieldIds: readonly string[],
  resolveMode: (rowId: string, fieldId: string) => EntityTypeSystemFieldMode,
): EntityTypeSystemFieldConfig {
  const next: EntityTypeSystemFieldConfig = {};
  for (const rowId of rowIds) {
    const id = String(rowId || '').trim();
    if (!id) continue;
    const row: Partial<Record<string, EntityTypeSystemFieldMode>> = {};
    for (const fieldId of fieldIds) {
      row[fieldId] = resolveMode(id, fieldId);
    }
    next[id] = row;
  }
  return next;
}
