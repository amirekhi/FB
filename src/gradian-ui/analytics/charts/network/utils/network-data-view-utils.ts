function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

/**
 * Keep network "Data View" aligned with chart legend/category totals:
 * category root node values are replaced with the sum of child node values.
 */
export function normalizeNetworkDatasetForDataView(dataset: unknown): unknown {
  const root = asRecord(dataset);
  if (!root) return dataset;
  const inner = asRecord(root.data);
  const src = inner && Array.isArray(inner.nodes) ? inner : root;
  const nodes = Array.isArray(src.nodes) ? (src.nodes as unknown[]) : null;
  const categoriesRaw = Array.isArray(src.categories) ? (src.categories as unknown[]) : null;
  if (!nodes || !categoriesRaw) return dataset;

  const categories = categoriesRaw
    .map((c) => (asRecord(c)?.name != null ? String(asRecord(c)?.name).trim() : ''))
    .filter((n) => n.length > 0);
  if (categories.length === 0) return dataset;

  const categoryNameSet = new Set(categories);
  const sumByCategoryIndex = new Map<number, number>();

  for (const node of nodes) {
    const rec = asRecord(node);
    if (!rec) continue;
    const name = String(rec.name ?? '').trim();
    if (name && categoryNameSet.has(name)) continue;
    const idx = Number(rec.category);
    if (!Number.isFinite(idx) || idx < 0 || idx >= categories.length) continue;
    const value = Number(rec.value);
    const num = Number.isFinite(value) ? value : 0;
    sumByCategoryIndex.set(idx, (sumByCategoryIndex.get(idx) ?? 0) + num);
  }

  const categoryIndexByName = new Map<string, number>(categories.map((n, i) => [n, i]));
  const nextNodes = nodes.map((node) => {
    const rec = asRecord(node);
    if (!rec) return node;
    const name = String(rec.name ?? '').trim();
    if (!name || !categoryNameSet.has(name)) return node;
    const idxFromCategoryField = Number(rec.category);
    const idx =
      Number.isFinite(idxFromCategoryField) && idxFromCategoryField >= 0 && idxFromCategoryField < categories.length
        ? idxFromCategoryField
        : categoryIndexByName.get(name);
    if (idx == null) return node;
    return { ...rec, value: sumByCategoryIndex.get(idx) ?? 0 };
  });

  if (src === inner && inner) {
    return { ...root, data: { ...inner, nodes: nextNodes } };
  }
  return { ...root, nodes: nextNodes };
}

