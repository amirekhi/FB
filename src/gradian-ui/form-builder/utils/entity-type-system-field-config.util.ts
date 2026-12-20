import type {
  ContentTypeRule,
  EntityTypeSystemFieldConfig,
  EntityTypeSystemFieldMode,
  FormSchema,
} from '@/gradian-ui/schema-manager/types/form-schema';
import { isRequiredSystemSectionField } from '@/gradian-ui/form-builder/utils/required-system-section-fields.util';
import {
  mergeTwoContentTypeRules,
  type FieldContentTypeDisplayState,
} from '@/gradian-ui/form-builder/utils/content-type-rule-renderer';

export const ENTITY_TYPE_SYSTEM_FIELD_MODES: EntityTypeSystemFieldMode[] = [
  'hidden',
  'visible',
  'required',
  'readonly',
];

/**
 * Fixed matrix columns for Entity Type Configurations.
 * Force reason/group are omitted — they follow the Force field.
 */
export const ENTITY_TYPE_CONFIG_MATRIX_FIELD_IDS = [
  'referenceEntity',
  'assignedTo',
  'dueDate',
  'startDate',
  'parent',
  'isForce',
] as const;

export type EntityTypeConfigMatrixFieldId = (typeof ENTITY_TYPE_CONFIG_MATRIX_FIELD_IDS)[number];

/**
 * Fixed matrix columns always appear so every listed system field can be configured
 * per entity type (allow switches still gate runtime form fields).
 */
export function isEntityTypeConfigMatrixFieldEnabled(
  _schema: FormSchema,
  fieldId: EntityTypeConfigMatrixFieldId,
): boolean {
  return (ENTITY_TYPE_CONFIG_MATRIX_FIELD_IDS as readonly string[]).includes(fieldId);
}

export function listEntityTypeConfigMatrixFieldIds(
  _schema?: FormSchema,
): EntityTypeConfigMatrixFieldId[] {
  return [...ENTITY_TYPE_CONFIG_MATRIX_FIELD_IDS];
}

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

function getSelectedEntityTypeIdLocal(
  values: Record<string, unknown> | null | undefined,
): string | null {
  if (!values) return null;
  const raw = values.entityType;
  if (Array.isArray(raw)) {
    if (raw.length === 0) return null;
    return extractId(raw[0]);
  }
  return extractId(raw);
}

function getRequireReferenceEntityTypeIds(schema: FormSchema): string[] {
  const list = schema.requireReferenceOnEntityTypes;
  if (!Array.isArray(list) || list.length === 0) return [];
  const ids: string[] = [];
  for (const entry of list) {
    const id = extractId(entry);
    if (id && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

function isEntityTypeInRequireReferenceList(
  schema: FormSchema,
  values: Record<string, unknown> | null | undefined,
): boolean {
  const requiredIds = getRequireReferenceEntityTypeIds(schema);
  if (requiredIds.length === 0) return false;
  const selectedId = getSelectedEntityTypeIdLocal(values);
  if (!selectedId) return false;
  return requiredIds.includes(selectedId);
}

export function isEntityTypeSystemFieldMode(value: unknown): value is EntityTypeSystemFieldMode {
  return (
    value === 'hidden' ||
    value === 'visible' ||
    value === 'required' ||
    value === 'readonly'
  );
}

/**
 * Genora may return this property as a JSON string when ULID map keys were
 * stringified for AGE Cypher compatibility — always coerce to an object.
 */
export function normalizeEntityTypeSystemFieldConfig(
  raw: unknown,
): EntityTypeSystemFieldConfig | null {
  if (raw == null) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as EntityTypeSystemFieldConfig)
        : null;
    } catch {
      return null;
    }
  }
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as EntityTypeSystemFieldConfig;
  }
  return null;
}

export function getExplicitEntityTypeSystemFieldMode(
  schema: Pick<FormSchema, 'entityTypeSystemFieldConfig'> | null | undefined,
  entityTypeId: string | null | undefined,
  fieldName: string,
): EntityTypeSystemFieldMode | null {
  const typeId = String(entityTypeId || '').trim();
  const name = String(fieldName || '').trim();
  if (!typeId || !name) return null;
  const config = normalizeEntityTypeSystemFieldConfig(schema?.entityTypeSystemFieldConfig);
  const raw = config?.[typeId]?.[name];
  return isEntityTypeSystemFieldMode(raw) ? raw : null;
}

/**
 * Global fallback when a matrix cell is unset (7B) or no entity type is selected (3A).
 */
export function getInheritedSystemFieldMode(
  schema: FormSchema,
  fieldName: string,
  values?: Record<string, unknown> | null,
): EntityTypeSystemFieldMode {
  const name = String(fieldName || '').trim();
  if (!name) return 'visible';

  if (name === 'referenceEntity') {
    // Per-type required comes from matrix sync into requireReferenceOnEntityTypes (legacy) or explicit cells.
    if (values && isEntityTypeInRequireReferenceList(schema, values)) return 'required';
    // Global allow = visible for all types by default; otherwise hidden until matrix sets a mode.
    if (schema.allowReferenceEntity === true) {
      return isRequiredSystemSectionField(schema, name) ? 'required' : 'visible';
    }
    return 'hidden';
  }

  if (isRequiredSystemSectionField(schema, name)) return 'required';
  return 'visible';
}

/**
 * Apply 2B: global required cannot be demoted while the field is editable/visible.
 */
export function applyGlobalRequiredWins(
  schema: FormSchema,
  fieldName: string,
  mode: EntityTypeSystemFieldMode,
): EntityTypeSystemFieldMode {
  if (mode === 'hidden' || mode === 'readonly') return mode;
  if (isRequiredSystemSectionField(schema, fieldName)) return 'required';
  return mode;
}

export function resolveEntityTypeSystemFieldMode(
  schema: FormSchema,
  values: Record<string, unknown> | null | undefined,
  fieldName: string,
): EntityTypeSystemFieldMode {
  const name = String(fieldName || '').trim();
  if (!name) return 'visible';

  const typeId = getSelectedEntityTypeIdLocal(values);
  if (!typeId) {
    return applyGlobalRequiredWins(schema, name, getInheritedSystemFieldMode(schema, name, values));
  }

  const explicit = getExplicitEntityTypeSystemFieldMode(schema, typeId, name);
  if (explicit) {
    return applyGlobalRequiredWins(schema, name, explicit);
  }

  return applyGlobalRequiredWins(schema, name, getInheritedSystemFieldMode(schema, name, values));
}

export function isEntityTypeSystemFieldVisible(
  schema: FormSchema,
  values: Record<string, unknown> | null | undefined,
  fieldName: string,
): boolean {
  return resolveEntityTypeSystemFieldMode(schema, values, fieldName) !== 'hidden';
}

export function isEntityTypeSystemFieldRequired(
  schema: FormSchema,
  values: Record<string, unknown> | null | undefined,
  fieldName: string,
): boolean {
  return resolveEntityTypeSystemFieldMode(schema, values, fieldName) === 'required';
}

export function isEntityTypeSystemFieldReadonly(
  schema: FormSchema,
  values: Record<string, unknown> | null | undefined,
  fieldName: string,
): boolean {
  return resolveEntityTypeSystemFieldMode(schema, values, fieldName) === 'readonly';
}

/** Map matrix mode → content-type rule shape for mergeTwoContentTypeRules. */
export function entityTypeModeToContentTypeRule(
  fieldName: string,
  mode: EntityTypeSystemFieldMode,
): ContentTypeRule {
  const objectId = String(fieldName || '').trim() || 'field';
  if (mode === 'hidden') {
    return { objectType: 'field', objectId, ruleType: 'hidden', required: false };
  }
  if (mode === 'readonly') {
    return { objectType: 'field', objectId, ruleType: 'read-only', required: false };
  }
  if (mode === 'required') {
    return { objectType: 'field', objectId, ruleType: 'editable', required: true };
  }
  return { objectType: 'field', objectId, ruleType: 'editable', required: false };
}

export function contentTypeDisplayStateToRule(
  fieldName: string,
  state: FieldContentTypeDisplayState,
): ContentTypeRule {
  const objectId = String(fieldName || '').trim() || 'field';
  if (state.hidden || state.ruleType === 'hidden') {
    return { objectType: 'field', objectId, ruleType: 'hidden', required: false };
  }
  if (state.readonly || state.ruleType === 'read-only') {
    return { objectType: 'field', objectId, ruleType: 'read-only', required: false };
  }
  return {
    objectType: 'field',
    objectId,
    ruleType: 'editable',
    required: Boolean(state.required),
  };
}

/**
 * Merge entity-type mode with content-type display using the shared strictness rank
 * (hidden > read-only > editable+required > editable).
 */
export function mergeEntityTypeModeWithContentTypeDisplay(
  fieldName: string,
  mode: EntityTypeSystemFieldMode,
  contentTypeState: FieldContentTypeDisplayState,
): FieldContentTypeDisplayState {
  const merged = mergeTwoContentTypeRules(
    entityTypeModeToContentTypeRule(fieldName, mode),
    contentTypeDisplayStateToRule(fieldName, contentTypeState),
  );
  const hidden = merged.ruleType === 'hidden';
  const readonly = !hidden && merged.ruleType === 'read-only';
  const required = hidden || readonly ? false : Boolean(merged.required);
  return {
    hidden,
    readonly,
    required,
    ruleType: hidden ? 'hidden' : merged.ruleType,
    showRuleRequiredInChrome: Boolean(contentTypeState.showRuleRequiredInChrome),
  };
}

/**
 * Keep `requireReferenceOnEntityTypes` in sync with matrix `referenceEntity: required` cells (8A).
 * Adds types marked required; removes types whose matrix mode is explicitly not required.
 */
export function syncRequireReferenceOnEntityTypes(
  schema: FormSchema,
  config: EntityTypeSystemFieldConfig | null | undefined,
  entityTypeOptions: Array<{ id: string; label?: string }> = [],
): FormSchema['requireReferenceOnEntityTypes'] {
  const existing = Array.isArray(schema.requireReferenceOnEntityTypes)
    ? [...schema.requireReferenceOnEntityTypes]
    : [];
  const byId = new Map<string, unknown>();
  for (const entry of existing) {
    const id = extractId(entry);
    if (id) byId.set(id, entry);
  }

  const optionById = new Map(entityTypeOptions.map((o) => [o.id, o]));
  const cfg = config && typeof config === 'object' ? config : {};

  for (const [typeId, fields] of Object.entries(cfg)) {
    const id = String(typeId || '').trim();
    if (!id || !fields || typeof fields !== 'object') continue;
    const mode = fields.referenceEntity;
    if (!isEntityTypeSystemFieldMode(mode)) continue;
    if (mode === 'required') {
      if (!byId.has(id)) {
        const opt = optionById.get(id);
        byId.set(id, opt ? { id: opt.id, label: opt.label ?? opt.id } : { id });
      }
    } else {
      byId.delete(id);
    }
  }

  const next = Array.from(byId.values());
  return next.length > 0 ? next : undefined;
}

/** Effective mode for dialog cells: explicit matrix value or inherited default. */
export function resolveMatrixCellMode(
  schema: FormSchema,
  entityTypeId: string,
  fieldName: string,
  config?: EntityTypeSystemFieldConfig | null,
): EntityTypeSystemFieldMode {
  const explicit = getExplicitEntityTypeSystemFieldMode(
    { entityTypeSystemFieldConfig: config ?? schema.entityTypeSystemFieldConfig },
    entityTypeId,
    fieldName,
  );
  if (explicit) return applyGlobalRequiredWins(schema, fieldName, explicit);
  return applyGlobalRequiredWins(
    schema,
    fieldName,
    getInheritedSystemFieldMode(schema, fieldName, {
      entityType: [{ id: entityTypeId }],
    }),
  );
}

export function setMatrixCellMode(
  config: EntityTypeSystemFieldConfig | null | undefined,
  entityTypeId: string,
  fieldName: string,
  mode: EntityTypeSystemFieldMode | null,
): EntityTypeSystemFieldConfig {
  const typeId = String(entityTypeId || '').trim();
  const name = String(fieldName || '').trim();
  const next: EntityTypeSystemFieldConfig = { ...(config || {}) };
  if (!typeId || !name) return next;

  const row = { ...(next[typeId] || {}) };
  if (mode == null) {
    delete row[name];
  } else {
    row[name] = mode;
  }
  if (Object.keys(row).length === 0) {
    delete next[typeId];
  } else {
    next[typeId] = row;
  }
  return next;
}
