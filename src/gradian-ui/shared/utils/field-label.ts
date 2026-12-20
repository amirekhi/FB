import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { getDefaultLanguage, getT, resolveSchemaFieldLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  entitySystemFieldKindFromName,
  resolveEntitySystemFieldLabel,
} from '@/gradian-ui/shared/utils/entity-system-field-label';
import { hasSystemGroupBadgeConfigured } from '@/gradian-ui/data-display/utils/resolve-system-group-badge.util';

/** System fields shown in sort, group, and select-columns dialogs. Keep in sync with backend system fields. */
export const SYSTEM_FIELDS_BASE = [
  { id: 'id', name: 'id', labelKey: 'ID' as const },
  { id: 'status', name: 'status', labelKey: TRANSLATION_KEYS.LABEL_STATUS },
  { id: 'entityCode', name: 'entityCode', labelKey: TRANSLATION_KEYS.LABEL_ENTITY_CODE },
  { id: 'entityType', name: 'entityType', labelKey: TRANSLATION_KEYS.LABEL_ENTITY_TYPE },
  { id: 'entityCategory', name: 'entityCategory', labelKey: TRANSLATION_KEYS.LABEL_ENTITY_CATEGORY },
  { id: 'updatedBy', name: 'updatedBy', labelKey: TRANSLATION_KEYS.LABEL_UPDATED_BY },
  { id: 'updatedAt', name: 'updatedAt', labelKey: TRANSLATION_KEYS.LABEL_UPDATED_AT },
  { id: 'createdBy', name: 'createdBy', labelKey: TRANSLATION_KEYS.LABEL_CREATED_BY },
  { id: 'createdAt', name: 'createdAt', labelKey: TRANSLATION_KEYS.LABEL_CREATED_AT },
  { id: 'assignedTo', name: 'assignedTo', labelKey: TRANSLATION_KEYS.LABEL_ASSIGNED_TO },
  { id: 'dueDate', name: 'dueDate', labelKey: TRANSLATION_KEYS.LABEL_DUE_DATE },
  { id: 'startDate', name: 'startDate', labelKey: TRANSLATION_KEYS.LABEL_START_DATE },
  { id: 'companyId', name: 'companyId', labelKey: TRANSLATION_KEYS.LABEL_COMPANY },
] as const;

function resolveSystemFieldLabel(
  fieldId: string,
  labelKey: string,
  schema: FormSchema | null | undefined,
  lang: string,
  defLang: string,
): string {
  const kind = entitySystemFieldKindFromName(fieldId);
  if (kind) return resolveEntitySystemFieldLabel(kind, schema, lang, defLang);
  if (labelKey === 'ID') return 'ID';
  return getT(labelKey, lang, defLang);
}

/** Prefer label; if missing, humanize name (camelCase/snake_case to Title Case). */
export function humanizeFieldName(str: string): string {
  if (!str) return str;
  return str
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Get display label for a field by id/name. Uses schema field label or translations, then SYSTEM_FIELDS, then humanized id.
 */
export function getFieldLabel(
  schema: FormSchema | null | undefined,
  fieldId: string,
  language?: string,
  defaultLang?: string
): string {
  const lang = language ?? getDefaultLanguage();
  const defLang = defaultLang ?? getDefaultLanguage();
  const namedKind = entitySystemFieldKindFromName(fieldId);
  if (namedKind) {
    return resolveEntitySystemFieldLabel(namedKind, schema, lang, defLang);
  }
  const fromSchema = schema?.fields?.find(
    (f) => f.id === fieldId || f.name === fieldId
  );
  if (fromSchema) {
    const label = resolveSchemaFieldLabel(fromSchema as { label?: string; translations?: Array<Record<string, string>> }, lang, defLang);
    if (label && String(label).trim()) return label;
    const name = (fromSchema as { name?: string }).name;
    if (name) return humanizeFieldName(name);
    return humanizeFieldName(fieldId);
  }
  const fromSystem = SYSTEM_FIELDS_BASE.find((f) => f.id === fieldId);
    if (fromSystem) {
      return resolveSystemFieldLabel(fromSystem.id, fromSystem.labelKey, schema, lang, defLang);
    }
  return humanizeFieldName(fieldId);
}

/**
 * Build system fields list with resolved labels. Optionally exclude companyId for non-company schemas.
 */
export function getSystemFieldsList(
  options: { schema?: FormSchema | null; language?: string; defaultLang?: string; includeCompany?: boolean }
): Array<{ id: string; name: string; label: string }> {
  const lang = options.language ?? getDefaultLanguage();
  const defLang = options.defaultLang ?? getDefaultLanguage();
  const schema = options.schema ?? undefined;
  const includeCompany = options.includeCompany ?? (schema ? !schema.isNotCompanyBased : true);

  const allowStatus = Array.isArray(schema?.statusGroup) && schema!.statusGroup.length > 0;
  const allowEntityCode = schema?.allowDataEntityCode === true;
  const allowEntityType = hasSystemGroupBadgeConfigured(schema, 'entityType');
  const allowEntityCategory = hasSystemGroupBadgeConfigured(schema, 'entityCategory');
  const allowAssignedTo = schema?.allowDataAssignedTo === true;
  const allowDueDate = schema?.allowDataDueDate === true;
  const allowStartDate = schema?.allowDataStartDate === true;

  return SYSTEM_FIELDS_BASE.filter((f) => {
    if (f.id === 'companyId') {
      return includeCompany;
    }
    if (f.id === 'status') {
      return allowStatus;
    }
    if (f.id === 'entityCode') {
      return allowEntityCode;
    }
    if (f.id === 'entityType') {
      return allowEntityType;
    }
    if (f.id === 'entityCategory') {
      return allowEntityCategory;
    }
    if (f.id === 'assignedTo') {
      return allowAssignedTo;
    }
    if (f.id === 'dueDate') {
      return allowDueDate;
    }
    if (f.id === 'startDate') {
      return allowStartDate;
    }
    return true;
  }).map((f) => ({
    id: f.id,
    name: f.name,
    label: resolveSystemFieldLabel(f.id, f.labelKey, schema, lang, defLang),
  }));
}
