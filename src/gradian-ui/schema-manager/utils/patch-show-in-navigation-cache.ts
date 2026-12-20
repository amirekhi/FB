import type { FormSchema } from '../types/form-schema';

/**
 * Apply `showInNavigation` onto a catalog list or a single cached schema.
 * Returns the same reference when nothing changes so React Query can skip a render.
 */
export function patchShowInNavigationInCatalog(
  existing: unknown,
  schemaId: string,
  showInNavigation: boolean,
): unknown {
  const id = schemaId.trim();
  if (!id) return existing;

  if (Array.isArray(existing)) {
    let changed = false;
    const next = existing.map((item) => {
      if (!item || typeof item !== 'object') return item;
      const schema = item as FormSchema;
      if (schema.id !== id || schema.showInNavigation === showInNavigation) return item;
      changed = true;
      return { ...schema, showInNavigation };
    });
    return changed ? next : existing;
  }

  if (existing && typeof existing === 'object') {
    const schema = existing as FormSchema;
    if (schema.id !== id || schema.showInNavigation === showInNavigation) return existing;
    return { ...schema, showInNavigation };
  }

  return existing;
}
