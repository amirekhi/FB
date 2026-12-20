import type { FormField, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  getArrayValuesByRole,
  getSingleValueByRole,
} from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import {
  findBadgeOption,
  type BadgeOption,
} from '@/gradian-ui/form-builder/form-elements/utils/badge-utils';
import { normalizeOptionArray } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import { getPrimaryDisplayString } from '@/gradian-ui/data-display/utils/value-display';
import {
  getDefaultLanguage,
  resolveDisplayLabel,
} from '@/gradian-ui/shared/utils/translation-utils';

export type SystemGroupBadgeKind = 'entityType' | 'entityCategory';

const KIND_CONFIG = {
  entityType: {
    fieldName: 'entityType',
    role: 'entityType' as const,
    groupKey: 'entityTypeGroup' as const,
    targetSchemaKey: 'entityTypeTargetSchema' as const,
    defaultColor: 'purple',
    defaultIcon: 'Tag',
  },
  entityCategory: {
    fieldName: 'entityCategory',
    role: 'entityCategory' as const,
    groupKey: 'entityCategoryGroup' as const,
    targetSchemaKey: 'entityCategoryTargetSchema' as const,
    defaultColor: 'indigo',
    defaultIcon: 'Layers',
  },
} as const;

export type SystemGroupBadgeMetadata = {
  kind: SystemGroupBadgeKind;
  hasGroup: boolean;
  fieldDef?: FormField;
  label: string;
  color: string;
  icon: string;
  value: string;
};

type FormFieldOption = NonNullable<FormField['options']>[number];

function getSchemaGroup(
  schema: FormSchema | null | undefined,
  groupKey: 'entityTypeGroup' | 'entityCategoryGroup',
): FormFieldOption[] {
  const group = schema?.[groupKey];
  if (!Array.isArray(group) || group.length === 0) return [];
  return normalizeOptionArray(group).map((opt) => ({
    id: opt.id,
    label: opt.label ?? opt.id,
    value: opt.value,
    disabled: opt.disabled,
    icon: opt.icon,
    color: opt.color,
    description: typeof opt.description === 'string' ? opt.description : undefined,
  }));
}

function hasTargetSchemaConfigured(
  schema: FormSchema | null | undefined,
  kind: SystemGroupBadgeKind,
): boolean {
  if (!schema) return false;
  const target = schema[KIND_CONFIG[kind].targetSchemaKey];
  return Array.isArray(target) && target.length > 0;
}

/** True when category/type is configured via static group, business field, or target-schema picker. */
export function hasSystemGroupBadgeConfigured(
  schema: FormSchema | null | undefined,
  kind: SystemGroupBadgeKind,
): boolean {
  if (!schema) return false;
  const cfg = KIND_CONFIG[kind];
  const hasGroup = getSchemaGroup(schema, cfg.groupKey).length > 0;
  const hasField = Boolean(
    schema.fields?.some(
      (field) => field.role === cfg.role || field.name === cfg.fieldName,
    ),
  );
  return hasGroup || hasField || hasTargetSchemaConfigured(schema, kind);
}

/**
 * Resolve badge label/color/icon for system parameter pickers (entityType / entityCategory).
 * Prefers enriched picker values on the record; falls back to role/field lookups,
 * then optional parameter-item `extraOptions` (loaded from the configured group).
 * Supports both static `*Group` options and `*TargetSchema` pickers (system section).
 */
export function resolveSystemGroupBadgeMetadata(
  schema: FormSchema | null | undefined,
  data: Record<string, unknown> | null | undefined,
  kind: SystemGroupBadgeKind,
  language?: string,
  defaultLanguage?: string,
  extraOptions?: BadgeOption[],
): SystemGroupBadgeMetadata | null {
  if (!schema || !data) return null;
  const cfg = KIND_CONFIG[kind];
  const lang = language || getDefaultLanguage();
  const defaultLang = defaultLanguage || getDefaultLanguage();
  const group = getSchemaGroup(schema, cfg.groupKey);
  const hasGroup = group.length > 0;
  const hasTarget = hasTargetSchemaConfigured(schema, kind);
  const fieldDef = schema.fields?.find(
    (field) => field.role === cfg.role || field.name === cfg.fieldName,
  );
  if (!hasGroup && !fieldDef && !hasTarget) return null;

  const roleValues = getArrayValuesByRole(schema, data, cfg.role);
  const fieldArray = roleValues.length > 0 ? roleValues : [];
  const rawFromField = fieldDef ? data?.[fieldDef.name] : undefined;
  const rawFromName = data?.[cfg.fieldName];

  const normalizedOption =
    normalizeOptionArray(rawFromField)[0] ??
    normalizeOptionArray(fieldArray)[0] ??
    normalizeOptionArray(rawFromName)[0];

  const valueFromRole = getSingleValueByRole(schema, data, cfg.role, '');

  const identifier =
    (normalizedOption?.id != null ? String(normalizedOption.id) : undefined) ??
    (typeof rawFromField === 'string' || typeof rawFromField === 'number'
      ? String(rawFromField)
      : undefined) ??
    (typeof rawFromName === 'string' || typeof rawFromName === 'number'
      ? String(rawFromName)
      : undefined);

  const matchedOption =
    identifier && Array.isArray(extraOptions) && extraOptions.length > 0
      ? findBadgeOption(identifier, extraOptions)
      : undefined;

  const normalizedLabel =
    normalizedOption?.label != null ? String(normalizedOption.label).trim() : '';
  // normalizeOptionArray often mirrors id into label when metadata is missing — prefer group options.
  const hasMeaningfulNormalizedLabel =
    normalizedLabel.length > 0 &&
    (!identifier || normalizedLabel.toLowerCase() !== String(identifier).toLowerCase());

  const labelRaw =
    (hasMeaningfulNormalizedLabel ? normalizedOption?.label : undefined) ??
    matchedOption?.label ??
    (valueFromRole &&
    String(valueFromRole).trim() !== '' &&
    (!identifier || String(valueFromRole).trim().toLowerCase() !== String(identifier).toLowerCase())
      ? valueFromRole
      : undefined) ??
    getPrimaryDisplayString(rawFromField) ??
    getPrimaryDisplayString(fieldArray) ??
    getPrimaryDisplayString(rawFromName) ??
    matchedOption?.label ??
    identifier ??
    '';

  const label =
    resolveDisplayLabel(labelRaw, lang, defaultLang).trim() ||
    (matchedOption?.label
      ? resolveDisplayLabel(matchedOption.label, lang, defaultLang).trim()
      : '') ||
    (identifier != null ? String(identifier) : '');

  if (!label) return null;

  const color =
    (typeof normalizedOption?.color === 'string' && normalizedOption.color.trim()) ||
    (typeof matchedOption?.color === 'string' && matchedOption.color.trim()) ||
    cfg.defaultColor;
  const icon =
    (typeof normalizedOption?.icon === 'string' && normalizedOption.icon.trim()) ||
    (typeof matchedOption?.icon === 'string' && matchedOption.icon.trim()) ||
    cfg.defaultIcon;

  return {
    kind,
    hasGroup,
    fieldDef,
    label,
    color,
    icon,
    value: identifier ?? label,
  };
}

/** Synthetic field used by table/BadgeViewer when only a group or target schema is configured. */
export function buildSystemGroupBadgeField(
  schema: FormSchema | null | undefined,
  kind: SystemGroupBadgeKind,
): Partial<FormField> | null {
  if (!hasSystemGroupBadgeConfigured(schema, kind)) return null;
  const cfg = KIND_CONFIG[kind];
  const fieldDef = schema?.fields?.find(
    (field) => field.role === cfg.role || field.name === cfg.fieldName,
  );
  const group = getSchemaGroup(schema, cfg.groupKey);
  if (fieldDef) {
    return {
      ...fieldDef,
      options: fieldDef.options || (group.length > 0 ? group : undefined),
    };
  }
  return {
    id: cfg.fieldName,
    name: cfg.fieldName,
    role: cfg.role,
    component: 'picker',
    options: group.length > 0 ? group : undefined,
  };
}
