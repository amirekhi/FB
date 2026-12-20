export type NestedEntityTypeOptionInput = {
  id: string;
  label: string;
  color?: string;
  icon?: string;
  parentId?: string;
};

export type NestedEntityTypeOption = NestedEntityTypeOptionInput & {
  depth: number;
  hasChildren: boolean;
};

function normalizeParentId(parentId: string | undefined, id: string): string {
  const parent = String(parentId ?? '').trim();
  if (!parent || parent === id) return '';
  return parent;
}

/**
 * Flatten hierarchical entity-type options into preorder tree rows
 * (parents before children, siblings sorted by label).
 */
export function buildNestedEntityTypeOptions(
  items: NestedEntityTypeOptionInput[],
): NestedEntityTypeOption[] {
  const byId = new Map<string, NestedEntityTypeOptionInput>();
  for (const item of items) {
    const id = String(item.id ?? '').trim();
    if (!id) continue;
    byId.set(id, {
      ...item,
      id,
      label: String(item.label ?? '').trim() || id,
      parentId: normalizeParentId(item.parentId, id),
    });
  }

  const children = new Map<string, string[]>();
  const roots: string[] = [];

  for (const item of byId.values()) {
    const parentId = item.parentId || '';
    if (parentId && byId.has(parentId)) {
      const list = children.get(parentId) ?? [];
      list.push(item.id);
      children.set(parentId, list);
    } else {
      roots.push(item.id);
    }
  }

  const sortIds = (ids: string[]) =>
    ids.sort((a, b) => {
      const la = byId.get(a)?.label ?? a;
      const lb = byId.get(b)?.label ?? b;
      return la.localeCompare(lb);
    });

  sortIds(roots);
  for (const [, kids] of children) sortIds(kids);

  const out: NestedEntityTypeOption[] = [];
  const visit = (id: string, depth: number) => {
    const item = byId.get(id);
    if (!item) return;
    const kids = children.get(id) ?? [];
    out.push({
      ...item,
      depth,
      hasChildren: kids.length > 0,
    });
    for (const childId of kids) visit(childId, depth + 1);
  };

  for (const rootId of roots) visit(rootId, 0);
  return out;
}

export function extractParentId(raw: unknown): string {
  if (raw == null || raw === '') return '';
  if (typeof raw === 'string' || typeof raw === 'number') return String(raw).trim();
  if (Array.isArray(raw) && raw.length > 0) {
    return extractParentId(raw[0]);
  }
  if (typeof raw === 'object' && raw && 'id' in raw) {
    return String((raw as { id?: unknown }).id ?? '').trim();
  }
  return '';
}
