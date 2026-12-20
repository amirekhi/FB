import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import type { SystemSectionFieldConfig } from '@/gradian-ui/form-builder/configs/system-section-fields';

/** Preview form values so schema-builder lists conditionally visible system fields (e.g. force reason). */
export const SYSTEM_SECTION_BUILDER_PREVIEW_VALUES: Record<string, unknown> = {
  isForce: true,
  __parentLocked: false,
  allCompanies: false,
  allTenants: false,
  entityType: [{ id: '__preview-entity-type__', label: 'Preview Type' }],
};

export function getDefaultRequiredSystemSectionFields(schema: FormSchema): string[] {
  const defaults: string[] = [];
  if (Array.isArray(schema.statusGroup) && schema.statusGroup.length > 0) {
    defaults.push('status');
  }
  if (Array.isArray(schema.entityTypeGroup) && schema.entityTypeGroup.length > 0) {
    defaults.push('entityType');
  }
  return defaults;
}

/**
 * Effective required system-section field names. When `requiredSystemSectionFields` is unset,
 * status and entity type default to required when their groups are configured.
 */
export function resolveRequiredSystemSectionFields(schema: FormSchema): string[] {
  if (Array.isArray(schema.requiredSystemSectionFields)) {
    return schema.requiredSystemSectionFields.filter(
      (name) => typeof name === 'string' && name.trim() !== '',
    );
  }
  return getDefaultRequiredSystemSectionFields(schema);
}

export function isRequiredSystemSectionField(schema: FormSchema, fieldName: string): boolean {
  const name = String(fieldName || '').trim();
  if (!name) return false;
  return resolveRequiredSystemSectionFields(schema).includes(name);
}

export function getSystemSectionFieldOptionsFromConfigs(
  configs: SystemSectionFieldConfig[],
  schema: FormSchema,
  values: Record<string, unknown> = SYSTEM_SECTION_BUILDER_PREVIEW_VALUES,
): Array<{ id: string; label: string }> {
  const seen = new Set<string>();
  const options: Array<{ id: string; label: string }> = [];

  for (const config of configs) {
    if (!config.shouldShow(schema, values)) continue;
    const partial = config.getFieldConfig(schema, values);
    const name = String(partial.name || '').trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    options.push({
      id: name,
      label: String(partial.label || name),
    });
  }

  return options.sort((a, b) => a.label.localeCompare(b.label));
}

export function pruneRequiredSystemSectionFields(
  schema: FormSchema,
  activeFieldNames: string[],
): string[] {
  const active = new Set(activeFieldNames);
  return resolveRequiredSystemSectionFields(schema).filter((name) => active.has(name));
}
