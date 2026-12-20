/**
 * Align schema section display order with explicit `order` values.
 * When Genora returns sections without `order` (legacy), fall back to a
 * canonical section list (e.g. local all-schemas.json) so envs stay consistent.
 */

export type SectionOrderLike = { id?: string; order?: number };

export function sortSectionsByOrderValue<T extends SectionOrderLike>(sections: T[]): T[] {
  if (!Array.isArray(sections) || sections.length < 2) return sections ?? [];
  return sections
    .map((section, index) => ({ section, index }))
    .sort((a, b) => {
      const ao =
        typeof a.section.order === 'number' && Number.isFinite(a.section.order)
          ? a.section.order
          : Number.MAX_SAFE_INTEGER;
      const bo =
        typeof b.section.order === 'number' && Number.isFinite(b.section.order)
          ? b.section.order
          : Number.MAX_SAFE_INTEGER;
      if (ao !== bo) return ao - bo;
      return a.index - b.index;
    })
    .map(({ section }) => section);
}

/**
 * If `schema.sections` lack numeric `order`, stamp orders from `canonicalSections`
 * (by id), then sort. When Genora already has orders, only sort.
 */
export function applyCanonicalSectionOrders<T extends { id?: string; sections?: SectionOrderLike[] }>(
  schema: T,
  canonicalSections?: SectionOrderLike[] | null,
): T {
  if (!schema || !Array.isArray(schema.sections) || schema.sections.length === 0) {
    return schema;
  }

  const hasAnyOrder = schema.sections.some(
    (s) => typeof s?.order === 'number' && Number.isFinite(s.order),
  );

  if (hasAnyOrder) {
    return {
      ...schema,
      sections: sortSectionsByOrderValue(schema.sections),
    };
  }

  if (!Array.isArray(canonicalSections) || canonicalSections.length === 0) {
    return schema;
  }

  const orderById = new Map<string, number>();
  canonicalSections.forEach((section, index) => {
    const id = typeof section?.id === 'string' ? section.id : '';
    if (!id || orderById.has(id)) return;
    orderById.set(
      id,
      typeof section.order === 'number' && Number.isFinite(section.order)
        ? section.order
        : index,
    );
  });

  const stamped = schema.sections.map((section, index) => {
    const id = typeof section?.id === 'string' ? section.id : '';
    const fromCanonical = id ? orderById.get(id) : undefined;
    return {
      ...section,
      order: fromCanonical ?? index,
    };
  });

  return {
    ...schema,
    sections: sortSectionsByOrderValue(stamped),
  };
}
