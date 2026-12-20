import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  getExplicitEntityTypeSystemFieldMode,
  resolveEntityTypeSystemFieldMode,
} from '@/gradian-ui/form-builder/utils/entity-type-system-field-config.util';

function extractId(entry: unknown): string | null {
  if (entry == null) return null;
  if (typeof entry === 'string') {
    const s = entry.trim();
    return s !== '' ? s : null;
  }
  if (typeof entry === 'object') {
    const id = (entry as { id?: unknown }).id;
    if (id != null) {
      const s = String(id).trim();
      return s !== '' ? s : null;
    }
  }
  return null;
}

/** Normalize `entityType` form value to a single parameter-item id. */
export function getSelectedEntityTypeId(values: Record<string, unknown> | null | undefined): string | null {
  if (!values) return null;
  const raw = values.entityType;
  if (Array.isArray(raw)) {
    if (raw.length === 0) return null;
    return extractId(raw[0]);
  }
  return extractId(raw);
}

/** Ids from schema `requireReferenceOnEntityTypes` picker selections. */
export function getRequireReferenceEntityTypeIds(schema: FormSchema): string[] {
  const list = schema.requireReferenceOnEntityTypes;
  if (!Array.isArray(list) || list.length === 0) return [];
  const ids: string[] = [];
  for (const entry of list) {
    const id = extractId(entry);
    if (id && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

export function isReferenceEntityFeatureConfigured(schema: FormSchema): boolean {
  return (
    schema.allowReferenceEntity === true ||
    getRequireReferenceEntityTypeIds(schema).length > 0 ||
    Boolean(
      schema.entityTypeSystemFieldConfig &&
        Object.values(schema.entityTypeSystemFieldConfig).some(
          (row) =>
            row &&
            typeof row === 'object' &&
            (row.referenceEntity === 'visible' ||
              row.referenceEntity === 'required' ||
              row.referenceEntity === 'readonly'),
        ),
    )
  );
}

export function isEntityTypeInRequireReferenceList(
  schema: FormSchema,
  values: Record<string, unknown> | null | undefined,
): boolean {
  const requiredIds = getRequireReferenceEntityTypeIds(schema);
  if (requiredIds.length === 0) return false;
  const selectedId = getSelectedEntityTypeId(values);
  if (!selectedId) return false;
  return requiredIds.includes(selectedId);
}

export function shouldShowReferenceEntityField(
  schema: FormSchema,
  values: Record<string, unknown> | null | undefined,
): boolean {
  if (!isReferenceEntityFeatureConfigured(schema)) return false;

  const typeId = getSelectedEntityTypeId(values);
  const explicit = getExplicitEntityTypeSystemFieldMode(schema, typeId, 'referenceEntity');
  if (explicit === 'hidden') return false;
  if (explicit === 'visible' || explicit === 'required' || explicit === 'readonly') return true;

  if (schema.allowReferenceEntity === true) return true;
  return isEntityTypeInRequireReferenceList(schema, values);
}

export function isReferenceEntityRequired(
  schema: FormSchema,
  values: Record<string, unknown> | null | undefined,
): boolean {
  if (!shouldShowReferenceEntityField(schema, values)) return false;
  return resolveEntityTypeSystemFieldMode(schema, values, 'referenceEntity') === 'required';
}
