import type { FormField } from '../types/form-schema';

function normalizeComponentId(component: string): string {
  return component.trim().toLowerCase().replace(/_/g, '-');
}

/** Components that load options/values from a target schema and optional reference filters. */
const COMPONENTS_WITH_DATA_SOURCE = new Set([
  'picker',
  'multi-select',
  'multiselect',
  'popup-picker',
  'select',
  'checkbox-list',
  'checkboxlist',
  'radio',
  'radiogroup',
  'radio-group',
  'radio-toggle',
  'radiotoggle',
  'toggle-group',
  'togglegroup',
  'badge-selector',
  'badgeselector',
  'list',
  'list-input',
  'sortable-selector',
]);

/** Graph fields only need a target/sidebar schema. */
const COMPONENTS_TARGET_SCHEMA_ONLY = new Set(['graph', 'opc-designer']);

const COMPONENTS_WITH_MULTISELECT_METADATA = new Set([
  'picker',
  'multi-select',
  'multiselect',
  'popup-picker',
  'badge-selector',
  'badgeselector',
]);

const KEY_VALUE_COMPONENT_IDS = new Set([
  'key-value',
  'key-value-input',
  'keyvalue',
  'keyvalueinput',
]);

const LETTER_TEMPLATE_COMPONENT_IDS = new Set(['letter-template', 'lettertemplate']);

/** Default target schema when a field is switched to key-value-input. */
export const DEFAULT_KEY_VALUE_TARGET_SCHEMA = 'checklist-groups';

/** Default target schema when a field is switched to letter-template. */
export const DEFAULT_LETTER_TEMPLATE_TARGET_SCHEMA = 'letter-templates';

export type FieldDataSourceConfig = Pick<
  FormField,
  | 'targetSchema'
  | 'referenceSchema'
  | 'referenceRelationTypeId'
  | 'referenceEntityId'
  | 'sourceUrl'
  | 'queryParams'
  | 'moreInfo'
  | 'metadata'
> & {
  validation?: FormField['validation'];
};

/** Default Lucide icon when `moreInfo.icon` is omitted. */
export const DEFAULT_FIELD_MORE_INFO_ICON = 'ChartSpline';

/** Non-row-level field settings persisted on a key-value definition row. */
export type KeyValueRowFieldConfig = Omit<
  Partial<FormField>,
  'id' | 'name' | 'label' | 'component' | 'order' | 'inactive' | 'sectionId' | 'defaultValue'
> & {
  validation?: FormField['validation'];
};

export function componentIsKeyValueInput(component: string | undefined): boolean {
  if (!component) return false;
  return KEY_VALUE_COMPONENT_IDS.has(normalizeComponentId(component));
}

export function componentIsLetterTemplate(component: string | undefined): boolean {
  if (!component) return false;
  return LETTER_TEMPLATE_COMPONENT_IDS.has(normalizeComponentId(component));
}

/**
 * True when a letter-template field takes its template from the record's selected entity type
 * (schema-level `entityTypeTargetSchema` → letter-templates) instead of its own picker.
 * Read from `validation` first: Genora persists `validation` keys but drops unknown field props.
 */
export function isLetterTemplateFromEntityType(
  field: (Partial<FormField> & { validation?: unknown }) | null | undefined,
): boolean {
  if (!field) return false;
  const validation = field.validation;
  const fromValidation =
    validation && typeof validation === 'object'
      ? (validation as Record<string, unknown>).getFromEntityType
      : undefined;
  const raw = fromValidation ?? (field as { getFromEntityType?: unknown }).getFromEntityType;
  return raw === true || raw === 'true';
}

/**
 * Apply component-type defaults when the field type changes in the schema builder.
 * Key-value fields default to checklist-groups; letter-template → letter-templates.
 */
export function withComponentTypeDefaults(
  field: Partial<FormField>,
  component: FormField['component'] | string,
): Partial<FormField> {
  const next: Partial<FormField> = {
    ...field,
    component: component as FormField['component'],
  };
  if (componentIsKeyValueInput(component)) {
    next.targetSchema = DEFAULT_KEY_VALUE_TARGET_SCHEMA;
  }
  if (componentIsLetterTemplate(component)) {
    next.targetSchema = DEFAULT_LETTER_TEMPLATE_TARGET_SCHEMA;
  }
  return next;
}

export function componentSupportsDataSource(component: string | undefined): boolean {
  if (!component) return false;
  const id = normalizeComponentId(component);
  return (
    COMPONENTS_WITH_DATA_SOURCE.has(id) ||
    COMPONENTS_TARGET_SCHEMA_ONLY.has(id) ||
    KEY_VALUE_COMPONENT_IDS.has(id) ||
    LETTER_TEMPLATE_COMPONENT_IDS.has(id)
  );
}

export function componentSupportsReferenceConfig(component: string | undefined): boolean {
  if (!component) return false;
  const id = normalizeComponentId(component);
  return (
    COMPONENTS_WITH_DATA_SOURCE.has(id) &&
    !KEY_VALUE_COMPONENT_IDS.has(id) &&
    !LETTER_TEMPLATE_COMPONENT_IDS.has(id)
  );
}

/** Parameter / Lookup / Source URL / Free tabs in FieldConfigurationPanel. */
export function componentSupportsTargetTypeTabs(component: string | undefined): boolean {
  return componentSupportsReferenceConfig(component);
}

/** Reference entity ID (checklist group, letter template, parameter group, etc.). */
export function componentSupportsReferenceEntityId(component: string | undefined): boolean {
  if (!component) return false;
  return (
    componentSupportsReferenceConfig(component) ||
    componentIsKeyValueInput(component) ||
    componentIsLetterTemplate(component)
  );
}

export function componentSupportsMultiselectMetadata(component: string | undefined): boolean {
  if (!component) return false;
  return COMPONENTS_WITH_MULTISELECT_METADATA.has(normalizeComponentId(component));
}

export function extractFieldDataSourceConfig(field: Partial<FormField>): FieldDataSourceConfig {
  return {
    targetSchema: field.targetSchema,
    referenceSchema: field.referenceSchema,
    referenceRelationTypeId: field.referenceRelationTypeId,
    referenceEntityId: field.referenceEntityId,
    sourceUrl: field.sourceUrl,
    queryParams: field.queryParams,
    moreInfo: field.moreInfo,
    metadata: field.metadata,
  };
}

export function mergeFieldDataSourceConfig(
  field: Partial<FormField>,
  updates: Partial<FieldDataSourceConfig>,
): Partial<FormField> {
  const next: Partial<FormField> = { ...field, ...updates };
  if (updates.metadata === undefined && 'metadata' in updates === false) {
    // keep existing metadata unless explicitly cleared via empty object below
  } else if (updates.metadata) {
    next.metadata = { ...field.metadata, ...updates.metadata };
  }
  return next;
}

export function keyValueRowToFormField(
  row: {
    id: string;
    key: string;
    label?: unknown;
    value?: unknown;
    componentType?: string;
    required?: boolean;
    inactive?: boolean;
    fieldConfig?: KeyValueRowFieldConfig;
  },
  order: number,
): Partial<FormField> {
  const key = row.key.trim() || `field-${order + 1}`;
  const { validation: configValidation, ...fieldConfigRest } = row.fieldConfig ?? {};
  const hasRowDefault =
    row.value !== undefined && row.value !== null && !(typeof row.value === 'string' && row.value.trim() === '');
  const resolvedLabel =
    row.label != null && row.label !== '' && (typeof row.label === 'string' || Array.isArray(row.label))
      ? row.label
      : key;

  return {
    id: row.id,
    name: key,
    label: resolvedLabel as FormField['label'],
    component: (row.componentType || 'text') as FormField['component'],
    order: order + 1,
    ...(row.inactive ? { inactive: true } : {}),
    ...fieldConfigRest,
    ...(hasRowDefault ? { defaultValue: row.value } : {}),
    validation: buildKeyValueRowElementValidation(row.required !== false, configValidation),
  };
}

function hasPersistedFieldConfigValue(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value as object).length > 0;
  return true;
}

export function formFieldToKeyValueFieldConfig(
  field: Partial<FormField>,
): KeyValueRowFieldConfig | undefined {
  const config: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(field)) {
    if (KEY_VALUE_FIELD_CONFIG_ROW_KEYS.has(key)) continue;
    if (key === 'validation') {
      const validation = compactKeyValueFieldConfigValidation(value as FormField['validation']);
      if (validation) config.validation = validation;
      continue;
    }
    if (hasPersistedFieldConfigValue(value)) {
      config[key] = value;
    }
  }

  return Object.keys(config).length > 0 ? (config as KeyValueRowFieldConfig) : undefined;
}

/** Apply a full field-editor save onto a key-value definition row. */
export function formFieldToKeyValueRowPatch(
  field: Partial<FormField>,
  existingRow: KeyValueDefinitionRowInput & { id: string },
): Partial<KeyValueDefinitionRowInput> {
  const patch: Partial<KeyValueDefinitionRowInput> = {};

  if (field.label !== undefined) {
    patch.label = field.label;
  }
  if (field.component) {
    patch.componentType = field.component;
  }
  if (field.validation?.required !== undefined) {
    patch.required = field.validation.required !== false;
  }
  if (field.inactive !== undefined) {
    patch.inactive = field.inactive;
  }
  if (field.defaultValue !== undefined) {
    patch.value = field.defaultValue;
  } else if ('defaultValue' in field && field.defaultValue === undefined) {
    patch.value = '';
  }

  patch.fieldConfig = compactKeyValueFieldConfig(field);
  return patch;
}

/** Row-level keys that must not be persisted inside `fieldConfig`. */
const KEY_VALUE_FIELD_CONFIG_ROW_KEYS = new Set([
  'id',
  'name',
  'label',
  'component',
  'order',
  'sectionId',
  'type',
  'enabled',
  'inactive',
  'key',
  'value',
  'componentType',
  'required',
  'includeInCopy',
  'autoFillInCopy',
  'unique',
  'fullWidth',
  'excelSheet',
  'labelScope',
  'hideInRepeats',
  'defaultValue',
]);

function compactKeyValueFieldConfigValidation(
  validation: FormField['validation'] | undefined,
): FormField['validation'] | undefined {
  if (!validation) return undefined;
  const { required: _required, ...rest } = validation;
  const hasExtra = Object.keys(rest).some(
    (key) => rest[key as keyof typeof rest] !== undefined,
  );
  return hasExtra ? rest : undefined;
}

export type KeyValueDefinitionRowInput = {
  id?: string;
  enabled?: boolean;
  key?: string;
  label?: unknown;
  value?: unknown;
  component?: string;
  componentType?: string;
  required?: boolean;
  inactive?: boolean;
  includeInCopy?: boolean;
  /**
   * When true (default), this target-schema column participates in mustCopyDataFirst
   * option expansion and is locked after seeding.
   */
  autoFillInCopy?: boolean;
  /** When true, values for this column must be unique across repeating checklist instances. */
  unique?: boolean;
  /** When true, HMI/label cell spans all grid columns. Default: false. */
  fullWidth?: boolean;
  /** When true, this field's value names the Excel sheet and, if set, the file. */
  excelSheet?: boolean;
  /**
   * Where this HMI line appears across content-repeat panels.
   * `all` = every panel, `main` = first only, `repeat` = panels after the first.
   */
  labelScope?: 'all' | 'main' | 'repeat';
  /** @deprecated Prefer `labelScope: 'main'`. Kept for reading older saved settings. */
  hideInRepeats?: boolean;
  fieldConfig?: KeyValueRowFieldConfig;
  validation?: FormField['validation'];
};

/** Row-level `required` is authoritative; nested validation is a fallback when normalizing API rows. */
export function resolveKeyValueRowRequired(row: KeyValueDefinitionRowInput): boolean {
  if (row.required !== undefined && row.required !== null) {
    return row.required !== false;
  }
  const nestedRequired = row.fieldConfig?.validation?.required ?? row.validation?.required;
  if (nestedRequired !== undefined && nestedRequired !== null) {
    return nestedRequired !== false;
  }
  return true;
}

/** Row-level `includeInCopy` defaults to true when unset. */
export function resolveKeyValueRowIncludeInCopy(row: KeyValueDefinitionRowInput): boolean {
  return row.includeInCopy !== false;
}

/** Row-level `autoFillInCopy` defaults to true when unset (legacy must-copy expands all target schemas). */
export function resolveKeyValueRowAutoFillInCopy(row: KeyValueDefinitionRowInput): boolean {
  return row.autoFillInCopy !== false;
}

/** Row-level `unique` defaults to false when unset. */
export function resolveKeyValueRowUnique(row: KeyValueDefinitionRowInput): boolean {
  return row.unique === true;
}

/** Row-level `fullWidth` defaults to false when unset. */
export function resolveKeyValueRowFullWidth(row: KeyValueDefinitionRowInput): boolean {
  return row.fullWidth === true;
}

export type KeyValueLabelScope = 'all' | 'main' | 'repeat';

/** Row-level `labelScope` defaults to `all`. Legacy `hideInRepeats: true` maps to `main`. */
export function resolveKeyValueRowLabelScope(row: KeyValueDefinitionRowInput): KeyValueLabelScope {
  if (row.labelScope === 'all' || row.labelScope === 'main' || row.labelScope === 'repeat') {
    return row.labelScope;
  }
  if (row.hideInRepeats === true) return 'main';
  return 'all';
}

/** @deprecated Use {@link resolveKeyValueRowLabelScope}. */
export function resolveKeyValueRowHideInRepeats(row: KeyValueDefinitionRowInput): boolean {
  return resolveKeyValueRowLabelScope(row) === 'main';
}

export function resolveKeyValueRowComponentType(row: KeyValueDefinitionRowInput): string {
  const component = row.componentType ?? row.component ?? 'text';
  return typeof component === 'string' && component.trim() ? component : 'text';
}

/** Validation for rendered key-value fields: row `required` wins over stale fieldConfig copies. */
export function buildKeyValueRowElementValidation(
  rowRequired: boolean,
  fieldConfigValidation: FormField['validation'] | undefined,
): FormField['validation'] {
  const extraValidation = compactKeyValueFieldConfigValidation(fieldConfigValidation);
  return { ...extraValidation, required: rowRequired };
}

export function mergeKeyValueDefinitionFieldConfigFromPrevious<
  T extends { id: string; fieldConfig?: KeyValueRowFieldConfig },
>(nextRows: T[], previousRows: T[]): T[] {
  if (previousRows.length === 0) return nextRows;
  const previousById = new Map(previousRows.map((row) => [row.id, row]));
  return nextRows.map((row) => {
    const previous = previousById.get(row.id);
    if (!previous?.fieldConfig || row.fieldConfig) return row;
    const sanitized = sanitizeKeyValueRowFieldConfig({ fieldConfig: previous.fieldConfig });
    if (!sanitized.fieldConfig) return row;
    return { ...row, fieldConfig: sanitized.fieldConfig };
  });
}

/**
 * Persist non-row-level field settings on a key-value row.
 * Row identity (id, key, label, componentType, required) lives on the row itself.
 */
export function compactKeyValueFieldConfig(
  source:
    | Partial<FormField>
    | KeyValueRowFieldConfig
    | Record<string, unknown>
    | undefined,
): KeyValueRowFieldConfig | undefined {
  if (!source || typeof source !== 'object') return undefined;

  const stripped = { ...(source as Record<string, unknown>) };
  for (const key of KEY_VALUE_FIELD_CONFIG_ROW_KEYS) {
    delete stripped[key];
  }

  return formFieldToKeyValueFieldConfig(stripped as Partial<FormField>);
}

export function sanitizeKeyValueRowFieldConfig<
  T extends { fieldConfig?: KeyValueRowFieldConfig },
>(row: T): T {
  if (!row.fieldConfig) return row;
  const fieldConfig = compactKeyValueFieldConfig(row.fieldConfig);
  if (!fieldConfig) {
    const { fieldConfig: _removed, ...rest } = row;
    return rest as T;
  }
  return { ...row, fieldConfig };
}
