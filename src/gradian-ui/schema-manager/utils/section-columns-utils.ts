import type { FormField } from '../types/form-schema';

export type SectionFieldColSpanRef = Pick<FormField, 'id' | 'colSpan'>;

/** Normalize section column count (defaults to 2). */
export function normalizeSectionColumns(columns?: number): number {
  const n = Number(columns);
  if (!Number.isFinite(n) || n < 1) return 2;
  return Math.floor(n);
}

/**
 * When section columns change:
 * - fields that spanned the full previous width follow the new section columns
 * - fields wider than the new section columns are clamped down
 */
export function resolveNextFieldColSpanForSectionColumnsChange(
  currentColSpan: number | undefined,
  previousSectionColumns: number,
  nextSectionColumns: number,
): number | null {
  const current = Math.max(1, currentColSpan ?? 1);
  const prevSection = normalizeSectionColumns(previousSectionColumns);
  const nextSection = normalizeSectionColumns(nextSectionColumns);

  if (current === prevSection) {
    return nextSection;
  }
  if (current > nextSection) {
    return nextSection;
  }
  return null;
}

export function getFieldColSpanUpdatesForSectionColumnsChange(
  fields: SectionFieldColSpanRef[],
  previousSectionColumns: number,
  nextSectionColumns: number,
): Array<{ fieldId: string; colSpan: number }> {
  const prevSection = normalizeSectionColumns(previousSectionColumns);
  const nextSection = normalizeSectionColumns(nextSectionColumns);
  if (prevSection === nextSection) return [];

  return fields.flatMap((field) => {
    const nextColSpan = resolveNextFieldColSpanForSectionColumnsChange(
      field.colSpan,
      prevSection,
      nextSection,
    );
    if (nextColSpan === null) return [];
    return [{ fieldId: field.id, colSpan: nextColSpan }];
  });
}

export function applyFieldColSpanUpdatesToFields<T extends SectionFieldColSpanRef>(
  fields: T[],
  updates: Array<{ fieldId: string; colSpan: number }>,
): T[] {
  if (updates.length === 0) return fields;
  const byId = new Map(updates.map((u) => [u.fieldId, u.colSpan]));
  return fields.map((field) => {
    const colSpan = byId.get(field.id);
    return colSpan !== undefined ? { ...field, colSpan } : field;
  });
}

export function applySectionColumnsChangeToSchemaFields<
  T extends SectionFieldColSpanRef & { sectionId: string },
>(
  fields: T[],
  sectionId: string,
  previousSectionColumns: number | undefined,
  nextSectionColumns: number,
): T[] {
  const sectionFields = fields.filter((field) => field.sectionId === sectionId);
  const updates = getFieldColSpanUpdatesForSectionColumnsChange(
    sectionFields,
    normalizeSectionColumns(previousSectionColumns),
    nextSectionColumns,
  );
  return applyFieldColSpanUpdatesToFields(fields, updates);
}
