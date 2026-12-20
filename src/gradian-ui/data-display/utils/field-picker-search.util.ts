export type FieldPickerItem = {
  id: string;
  name?: string;
  label: string;
};

export function matchesFieldPickerSearch(item: FieldPickerItem, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = `${item.label} ${item.name ?? ''} ${item.id}`.toLowerCase();
  return hay.includes(q);
}

export function filterFieldPickerItems<T extends FieldPickerItem>(items: T[], query: string): T[] {
  if (!query.trim()) return items;
  return items.filter((item) => matchesFieldPickerSearch(item, query));
}
