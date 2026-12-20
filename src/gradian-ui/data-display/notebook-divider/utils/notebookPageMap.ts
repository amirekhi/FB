import type { ParameterItem } from '../types/notebook.types';

export interface NotebookPageSlot {
  kind: 'cover' | 'type-index' | 'type' | 'category' | 'records';
  id: string;
  /** Normalized page index from left (0 = cover inside / first content). */
  pageIndex: number;
  entityTypeId?: string;
  entityCategoryId?: string;
}

/**
 * Deterministic physical page index map for types and categories.
 * Cover is page -1 (closed). Type index is 0. Types occupy 1..N.
 * Categories for a type occupy subsequent pages when that type is selected.
 */
export function buildNotebookPageMap(entityTypes: ParameterItem[]): {
  slots: NotebookPageSlot[];
  typePageById: Map<string, number>;
} {
  const slots: NotebookPageSlot[] = [
    { kind: 'type-index', id: 'type-index', pageIndex: 0 },
  ];
  const typePageById = new Map<string, number>();

  entityTypes.forEach((type, i) => {
    const pageIndex = i + 1;
    typePageById.set(type.id, pageIndex);
    slots.push({
      kind: 'type',
      id: type.id,
      pageIndex,
      entityTypeId: type.id,
    });
  });

  return { slots, typePageById };
}

export function categoryPageIndex(
  typePageIndex: number,
  categoryOrderIndex: number,
): number {
  return typePageIndex + 1 + Math.max(0, categoryOrderIndex);
}
