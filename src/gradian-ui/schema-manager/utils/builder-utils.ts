// Schema Builder Utilities
// Utility functions for schema builder operations

import {
  FormSchema,
  FormField,
  FormSection,
} from '../types/form-schema';
import { normalizeSchemaTenantScopeForSync } from './published-for-tenants.util';
import { uniquenessStrategyForSync } from './uniqueness-strategy-utils';

/** Sync payload: singular owning `application` (Genora Schemas vertex property). */
export type SchemaSyncPayload = FormSchema;

export const FIELD_TYPES: Array<{
  value: FormField['component'];
  label: string;
  icon?: string;
  description?: string;
}> = [
  { value: 'avatar', label: 'Avatar', description: 'Avatar/image display' },
  { value: 'badge', label: 'Badge', description: 'Badge display component' },
  { value: 'checkbox-list', label: 'Checkbox List', description: 'Multiple options checkbox list' },
  { value: 'code-viewer', label: 'Code Viewer', description: 'Code block viewer with syntax highlighting' },
  { value: 'color-picker', label: 'Color Picker', description: 'Color picker component' },
  { value: 'countdown', label: 'Countdown', description: 'Countdown timer display' },
  {
    value: 'coupon',
    label: 'Coupon Reveal',
    description: 'Peel-to-reveal coupon code with one-click copy',
  },
  { value: 'schedule', label: 'Schedule', description: 'Recurring schedule (cron) with dialog picker' },
  { value: 'date', label: 'Date', description: 'Date picker' },
  { value: 'datetime', label: 'Date Time', description: 'Date and time picker' },
  { value: 'datetime-local', label: 'Date Time Local', description: 'Date and time picker (local)' },
  { value: 'email', label: 'Email', description: 'Email address input' },
  { value: 'file', label: 'File', description: 'File upload' },
  { value: 'image', label: 'Image', description: 'Image upload with thumbnail preview' },
  { value: 'icon', label: 'Icon', description: 'Icon name input with preview' },
  { value: 'image-text', label: 'Image Text', description: 'Image with text display' },
  { value: 'list-input', label: 'List Input', description: 'Drag-and-drop list with inline editing' },
  { value: 'name', label: 'Name Input', description: 'Name input field' },
  { value: 'number', label: 'Number', description: 'Numeric input' },
  { value: 'password', label: 'Password', description: 'Password input (masked)' },
  { value: 'picker', label: 'Picker', description: 'Popup picker to select from another schema' },
  {
    value: 'template-designer',
    label: 'Template Designer',
    description: 'Link a template-designers record and render fillable document sections',
  },
  {
    value: 'letter-template',
    label: 'Letter Template',
    description: 'Reusable letter with {{parameters}}; pick a library template and fill chips inline',
  },
  { value: 'graph', label: 'Graph', description: 'Link a graph-designers record with inline viewer' },
  {
    value: 'opc-designer',
    label: 'OPC Designer',
    description: 'Link an opc-designers process graph with inline viewer',
  },
  { value: 'radio', label: 'Radio', description: 'Single option radio button' },
  { value: 'radio-toggle', label: 'Radio Toggle', description: 'Card-style single-choice list' },
  { value: 'rating', label: 'Rating', description: 'Rating display/input' },
  { value: 'select', label: 'Select', description: 'Dropdown selection' },
  { value: 'tel', label: 'Phone', description: 'Telephone number input' },
  { value: 'text', label: 'Text', description: 'Single-line text input' },
  { value: 'textarea', label: 'Textarea', description: 'Multi-line text input' },
  { value: 'markdown', label: 'Markdown', description: 'Markdown text input (stored as raw markdown)' },
  { value: 'url', label: 'URL', description: 'URL input' },
  { value: 'tag-input', label: 'Tag Input', description: 'Tag input with badge display' },
];

export const ROLES: Array<{
  value: NonNullable<FormField['role']>;
  label: string;
  icon?: string;
  description?: string;
}> = [
  { value: 'title', label: 'Title', description: 'Primary heading' },
  { value: 'subtitle', label: 'Subtitle', description: 'Secondary heading' },
  { value: 'description', label: 'Description', description: 'Descriptive text' },
  { value: 'list', label: 'List', description: 'List/checklist shown on card after description' },
  {
    value: 'checklist',
    label: 'Checklist',
    description:
      'Key-value / referenced checklist on card after description (same area as List), with per-key labels and typed values',
  },
  { value: 'image', label: 'Image', description: 'Image display' },
  { value: 'avatar', label: 'Avatar', description: 'User avatar' },
  { value: 'icon', label: 'Icon', description: 'Icon display' },
  { value: 'rating', label: 'Rating', description: 'Rating display' },
  { value: 'badge', label: 'Badge', description: 'Badge/status display' },
  { value: 'status', label: 'Status', description: 'Status indicator' },
  { value: 'email', label: 'Email', description: 'Email link' },
  { value: 'location', label: 'Location', description: 'Location display' },
  { value: 'tel', label: 'Phone', description: 'Phone link' },
  {
    value: 'url',
    label: 'URL',
    description: 'External or internal link shown as an Open URL button on cards, lists, hierarchy, and tables',
  },
  { value: 'duedate', label: 'Due Date', description: 'Due date/countdown' },
  { value: 'startdate', label: 'Start Date', description: 'Start date/count-up countdown' },
  { value: 'id', label: 'ID', description: 'Record primary identifier field' },
  { value: 'code', label: 'Code', description: 'Code identifier (displayed as cyan badge)' },
  { value: 'color', label: 'Color', description: 'Tailwind color id used for visual styling (e.g., avatar, badges)' },
  { value: 'person', label: 'Person', description: 'Person/assigned user with avatar and label' },
  { value: 'entityType', label: 'Entity Type', description: 'Entity type indicator (from entity type group)' },
  { value: 'entityCategory', label: 'Entity Category', description: 'Entity category indicator (from entity category group)' },
  { value: 'referenceEntity', label: 'Reference Entity', description: 'Reference to another instance of the same schema' },
];

/** System/data field name for entity code values. */
export const ENTITY_CODE_FIELD_NAME = 'entityCode';

/** Fixed role for {@link ENTITY_CODE_FIELD_NAME} fields. */
export const ENTITY_CODE_FIELD_ROLE: NonNullable<FormField['role']> = 'code';

export function isEntityCodeFieldName(name: string | undefined): boolean {
  return (name ?? '').trim() === ENTITY_CODE_FIELD_NAME;
}

export function isEntityCodeRoleReserved(
  schema: Pick<FormSchema, 'allowDataEntityCode' | 'fields'>,
): boolean {
  if (schema.allowDataEntityCode === true) return true;
  return (schema.fields ?? []).some((f) => isEntityCodeFieldName(f.name));
}

/** Role options available in the field editor for a given field. */
export function getSelectableRolesForField(
  field: Pick<FormField, 'id' | 'name'>,
  schema: Pick<FormSchema, 'allowDataEntityCode' | 'fields'>,
): typeof ROLES {
  if (isEntityCodeFieldName(field.name)) {
    return ROLES.filter((r) => r.value === ENTITY_CODE_FIELD_ROLE);
  }
  if (isEntityCodeRoleReserved(schema)) {
    return ROLES.filter((r) => r.value !== ENTITY_CODE_FIELD_ROLE);
  }
  return ROLES;
}

/** Enforce entityCode → role code; strip role code from other fields when reserved. */
export function normalizeEntityCodeField(
  field: FormField,
  schema?: Pick<FormSchema, 'allowDataEntityCode' | 'fields'>,
): FormField {
  if (isEntityCodeFieldName(field.name)) {
    return { ...field, role: ENTITY_CODE_FIELD_ROLE };
  }
  if (schema && isEntityCodeRoleReserved(schema) && field.role === ENTITY_CODE_FIELD_ROLE) {
    const next = { ...field };
    delete next.role;
    return next;
  }
  return field;
}

function coerceEntityTypeSystemFieldConfig(schema: FormSchema): FormSchema {
  const raw = schema.entityTypeSystemFieldConfig as unknown;
  let next: FormSchema = schema;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw) as FormSchema['entityTypeSystemFieldConfig'];
      next = {
        ...next,
        entityTypeSystemFieldConfig:
          parsed && typeof parsed === 'object' ? parsed : null,
      };
    } catch {
      next = { ...next, entityTypeSystemFieldConfig: null };
    }
  }

  const applyRaw = next.entityTypeSystemFieldApplyToHierarchy as unknown;
  if (typeof applyRaw === 'string') {
    try {
      const parsed = JSON.parse(applyRaw) as FormSchema['entityTypeSystemFieldApplyToHierarchy'];
      next = {
        ...next,
        entityTypeSystemFieldApplyToHierarchy:
          parsed && typeof parsed === 'object' ? parsed : null,
      };
    } catch {
      next = { ...next, entityTypeSystemFieldApplyToHierarchy: null };
    }
  }
  return next;
}

export function applyEntityCodeFieldRules(schema: FormSchema): FormSchema {
  const coerced = coerceEntityTypeSystemFieldConfig(schema);
  const reserved = isEntityCodeRoleReserved(coerced);
  return {
    ...coerced,
    fields: (coerced.fields ?? []).map((f) => {
      if (isEntityCodeFieldName(f.name)) {
        return { ...f, role: ENTITY_CODE_FIELD_ROLE };
      }
      if (reserved && f.role === ENTITY_CODE_FIELD_ROLE) {
        const next = { ...f };
        delete next.role;
        return next;
      }
      return f;
    }),
  };
}

/**
 * Sections the schema API used to omit when `inactive`, while still returning
 * their fields. Tasks stores sticky/todo linkage here; the form hides it.
 */
const PRESERVED_HIDDEN_SECTIONS: Record<string, FormSection> = {
  'task-flow-context': {
    id: 'task-flow-context',
    title: 'Task Flow Context',
    description: 'Parent linkage and sticky/todo flow metadata',
    titleTranslations: [
      { en: 'Task Flow Context' },
      { tr: 'Görev Akışı Bağlamı' },
    ],
    descriptionTranslations: [
      { en: 'Parent linkage and sticky/todo flow metadata' },
      { tr: 'Ana bağlantı ve yapışkan/yapılacak iş akışı meta verileri' },
    ],
    columns: 2,
    initialState: 'collapsed',
    inactive: true,
  },
};

/**
 * Schema GET dropped inactive sections but kept fields that reference them.
 * PUT then deleted the section and rejected the fields. Put the section back
 * before sync so the save stays valid.
 */
export function ensureSectionsReferencedByFields(schema: FormSchema): FormSchema {
  const sections = Array.isArray(schema.sections) ? schema.sections : [];
  const fields = Array.isArray(schema.fields) ? schema.fields : [];
  const known = new Set(
    sections.map((section) => String(section.id ?? '').trim()).filter(Boolean),
  );
  const missing: FormSection[] = [];
  const seen = new Set<string>();

  for (const field of fields) {
    const sectionId = String(field.sectionId ?? '').trim();
    if (!sectionId || sectionId === 'system-section') continue;
    if (known.has(sectionId) || seen.has(sectionId)) continue;
    seen.add(sectionId);
    const preset = PRESERVED_HIDDEN_SECTIONS[sectionId];
    missing.push(
      preset
        ? { ...preset }
        : {
            id: sectionId,
            title: sectionId,
            columns: 2,
            initialState: 'collapsed',
            inactive: true,
          },
    );
  }

  if (missing.length === 0) return schema;
  return { ...schema, sections: [...sections, ...missing] };
}

const OPTIONAL_SCHEMA_GROUP_KEYS = [
  'statusGroup',
  'statusTargetSchema',
  'entityTypeGroup',
  'entityTypeTargetSchema',
  'entityCategoryGroup',
  'entityCategoryTargetSchema',
  'requireReferenceOnEntityTypes',
  'forceGroup',
  'terminationGroup',
  'ratingGroup',
  'ratingTargetSchema',
  'parameterGroup',
] as const satisfies readonly (keyof FormSchema)[];

/**
 * Normalize schema payload before PUT sync so cleared optional groups are sent as `[]`
 * (undefined keys are omitted by JSON.stringify and would not clear remote values).
 * `uniquenessStrategy` is sent as a validated rule array, or `null` when cleared so Genora removes the vertex property.
 * `publishForAllTenants` / `publishedForTenants` mirror applyToAllTenants / relatedTenants:
 * apply/publish-for-all send boolean true + picker list null (clears remote restriction).
 * `application` is the singular owning app (Schemas vertex property / demo JSON).
 *
 * Prefer {@link prepareSchemaSyncPayloadAsync} so application is always refreshed
 * from GET `/api/schemas/:id` before sync.
 */
export function prepareSchemaSyncPayload(schema: FormSchema): SchemaSyncPayload {
  const normalized = ensureSectionsReferencedByFields(applyEntityCodeFieldRules(schema));
  const sections = withSectionOrders(
    Array.isArray(normalized.sections) ? normalized.sections : [],
  );
  const groups = Object.fromEntries(
    OPTIONAL_SCHEMA_GROUP_KEYS.map((key) => [
      key,
      Array.isArray(normalized[key]) ? normalized[key] : [],
    ]),
  ) as Pick<FormSchema, (typeof OPTIONAL_SCHEMA_GROUP_KEYS)[number]>;
  const application =
    normalized.application && normalized.application.id
      ? normalized.application
      : null;
  const allowDataTimesheet = normalized.allowDataTimesheet === true;
  const maxPastRaw = Number(normalized.timesheetMaxPastDays);
  const timesheetMaxPastDays =
    allowDataTimesheet && Number.isFinite(maxPastRaw) && maxPastRaw >= 0
      ? Math.floor(maxPastRaw)
      : allowDataTimesheet
        ? 7
        : undefined;
  const withGroups = {
    ...normalizeSchemaTenantScopeForSync({
      ...normalized,
      ...groups,
      sections,
      uniquenessStrategy: uniquenessStrategyForSync(normalized.uniquenessStrategy),
      visibleToAllUsers: normalized.visibleToAllUsers !== false,
      // Always emit so Genora/demo JSON persist toggles (undefined is dropped by JSON.stringify).
      allowDataTimesheet,
      requireDataTimesheet: allowDataTimesheet && normalized.requireDataTimesheet === true,
      ...(allowDataTimesheet ? { timesheetMaxPastDays: timesheetMaxPastDays ?? 7 } : {}),
      application,
    }),
  } as SchemaSyncPayload;

  // Only send entity-type config maps when set/cleared explicitly.
  // Forcing `null` on undefined was wiping Genora config on unrelated saves.
  let payload: SchemaSyncPayload = withGroups;
  if (normalized.entityTypeSystemFieldConfig === undefined) {
    const { entityTypeSystemFieldConfig: _drop, ...rest } = payload as SchemaSyncPayload & {
      entityTypeSystemFieldConfig?: FormSchema['entityTypeSystemFieldConfig'];
    };
    payload = rest as SchemaSyncPayload;
  } else {
    payload = {
      ...payload,
      entityTypeSystemFieldConfig:
        normalized.entityTypeSystemFieldConfig &&
        typeof normalized.entityTypeSystemFieldConfig === 'object'
          ? normalized.entityTypeSystemFieldConfig
          : null,
    };
  }

  if (normalized.entityTypeSystemFieldApplyToHierarchy === undefined) {
    const {
      entityTypeSystemFieldApplyToHierarchy: _dropApply,
      ...rest
    } = payload as SchemaSyncPayload & {
      entityTypeSystemFieldApplyToHierarchy?: FormSchema['entityTypeSystemFieldApplyToHierarchy'];
    };
    return rest as SchemaSyncPayload;
  }
  return {
    ...payload,
    entityTypeSystemFieldApplyToHierarchy:
      normalized.entityTypeSystemFieldApplyToHierarchy &&
      typeof normalized.entityTypeSystemFieldApplyToHierarchy === 'object'
        ? normalized.entityTypeSystemFieldApplyToHierarchy
        : null,
  };
}

/**
 * Same as {@link prepareSchemaSyncPayload}, but always overwrites `application`
 * with a fresh GET `/api/schemas/:id` (embedded ownership SoT).
 */
export async function prepareSchemaSyncPayloadAsync(
  schema: FormSchema,
  options?: { apiBasePath?: string },
): Promise<SchemaSyncPayload> {
  const base = prepareSchemaSyncPayload(schema);
  const schemaId = typeof schema.id === 'string' ? schema.id.trim() : '';
  if (!schemaId) return base;

  try {
    const { apiRequest } = await import('@/gradian-ui/shared/utils/api');
    const apiBasePath = (options?.apiBasePath || '/api/schemas').replace(/\/+$/, '');
    const result = await apiRequest<FormSchema>(
      `${apiBasePath}/${encodeURIComponent(schemaId)}`,
      {
        params: { cacheBust: String(Date.now()) },
        disableCache: true,
        callerName: 'prepareSchemaSyncPayloadAsync',
      },
    );
    if (result.success && result.data) {
      const application =
        result.data.application && result.data.application.id
          ? result.data.application
          : null;
      return {
        ...base,
        application,
      };
    }
  } catch {
    // Keep base.application from the in-memory schema if refresh fails.
  }

  return base;
}

/**
 * Sort sections by explicit `order`, then original array index (stable).
 * Matches form field ranking and Genora GET /api/schemas section order.
 */
export function sortSectionsByOrder<T extends { id?: string; order?: number }>(
  sections: T[],
): T[] {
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
 * Ensure every section has a numeric `order` (array index when missing), then sort.
 */
export function withSectionOrders<T extends { order?: number }>(sections: T[]): T[] {
  if (!Array.isArray(sections)) return [];
  const stamped = sections.map((section, index) => ({
    ...section,
    order:
      typeof section.order === 'number' && Number.isFinite(section.order)
        ? section.order
        : index,
  }));
  return sortSectionsByOrder(stamped);
}

/**
 * Get fields for a specific section
 */
export function getFieldsForSection(schema: FormSchema, sectionId: string): FormField[] {
  return schema.fields
    .filter(f => f.sectionId === sectionId)
    .sort((a, b) => (a.order || 0) - (b.order || 0));
}

/**
 * Get the next order value for a section
 */
export function getNextFieldOrder(schema: FormSchema, sectionId: string): number {
  const sectionFields = schema.fields.filter(f => f.sectionId === sectionId);
  return sectionFields.length > 0 
    ? Math.max(...sectionFields.map(f => f.order || 0)) + 1
    : 1;
}

/**
 * Generate a unique field ID
 */
export function generateFieldId(): string {
  return `field-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Generate a unique section ID
 */
export function generateSectionId(): string {
  return `section-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Build a stable kebab id from section title / English translation.
 * Returns "" when nothing ASCII-slugable is available.
 */
export function deriveSectionIdFromTitle(section: Pick<FormSection, 'title' | 'titleTranslations'>): string {
  const translations = section.titleTranslations;
  let en = '';
  if (Array.isArray(translations)) {
    for (const rec of translations) {
      if (rec && typeof rec.en === 'string' && rec.en.trim()) {
        en = rec.en.trim();
        break;
      }
    }
  }
  const title = typeof section.title === 'string' ? section.title.trim() : '';
  const source = en || (/[a-zA-Z0-9]/.test(title) ? title : '');
  if (!source) return '';
  return source
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Fix sections that were saved with empty ids (e.g. FA-only titles that strip to "").
 * Remaps fields that pointed at those empty ids. Returns the same reference when no repair is needed.
 */
export function healEmptySectionIds(schema: FormSchema): FormSchema {
  const sections = schema.sections ?? [];
  if (!sections.some((s) => !String(s.id ?? '').trim())) {
    return schema;
  }

  const used = new Set(
    sections.map((s) => String(s.id ?? '').trim()).filter(Boolean),
  );
  /** oldKey (`""` or prior empty) index → new id; only empty slots are remapped */
  const emptyIndexToId = new Map<number, string>();

  const nextSections = sections.map((section, index) => {
    const current = String(section.id ?? '').trim();
    if (current) return section;

    const base = deriveSectionIdFromTitle(section) || `section-${Date.now()}-${index}`;
    let candidate = base;
    let n = 2;
    while (used.has(candidate)) {
      candidate = `${base}-${n++}`;
    }
    used.add(candidate);
    emptyIndexToId.set(index, candidate);

    const enTitle = (() => {
      const translations = section.titleTranslations;
      if (!Array.isArray(translations)) return '';
      for (const rec of translations) {
        if (rec && typeof rec.en === 'string' && rec.en.trim()) return rec.en.trim();
      }
      return '';
    })();

    return {
      ...section,
      id: candidate,
      ...(enTitle && (!section.title || !/[a-zA-Z0-9]/.test(String(section.title)))
        ? { title: enTitle }
        : {}),
    };
  });

  if (emptyIndexToId.size === 0) return schema;

  // Fields with blank sectionId: assign to the sole healed section, or the first when several.
  const fallbackSectionId = emptyIndexToId.values().next().value as string;
  const nextFields = (schema.fields ?? []).map((field) => {
    if (String(field.sectionId ?? '').trim()) return field;
    return { ...field, sectionId: fallbackSectionId };
  });

  return {
    ...schema,
    sections: nextSections,
    fields: nextFields,
  };
}

/**
 * Validate a schema
 */
export function validateSchema(schema: FormSchema): {
  valid: boolean;
  errors: Record<string, string[]>;
} {
  const errors: Record<string, string[]> = {};
  
  // Validate schema required fields
  if (!schema.id) errors.schema = ['ID is required'];
  if (!schema.singular_name) errors.schema = [...(errors.schema || []), 'Singular name is required'];
  if (!schema.plural_name) errors.schema = [...(errors.schema || []), 'Plural name is required'];
  
  // Validate fields
  schema.fields.forEach((field, index) => {
    const fieldErrors: string[] = [];
    if (!field.id) fieldErrors.push('ID is required');
    if (!field.name) fieldErrors.push('Name is required');
    if (!field.label) fieldErrors.push('Label is required');
    if (!field.sectionId) fieldErrors.push('Section is required');
    
    // Check if sectionId exists
    const sectionExists = schema.sections.some(s => s.id === field.sectionId);
    if (!sectionExists) fieldErrors.push('Section does not exist');
    
    if (fieldErrors.length > 0) {
      errors[`field-${index}`] = fieldErrors;
    }
  });
  
  // Validate sections
  schema.sections.forEach((section, index) => {
    const sectionErrors: string[] = [];
    if (!section.id) sectionErrors.push('ID is required');
    if (!section.title) sectionErrors.push('Title is required');
    if (sectionErrors.length > 0) {
      errors[`section-${index}`] = sectionErrors;
    }
  });
  
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Create a new empty schema
 */
export function createEmptySchema(): FormSchema {
  const sectionId = generateSectionId();
  const fieldId = generateFieldId();
  
  return {
    id: '',
    description: '',
    singular_name: '',
    plural_name: '',
    fields: [
      {
        id: fieldId,
        name: 'example_field',
        label: 'Example Field',
        sectionId: sectionId,
        component: 'text',
        order: 1,
      },
    ],
    sections: [
      {
        id: sectionId,
        title: 'Example Section',
        columns: 2,
      },
    ],
  };
}

/**
 * Clone a schema
 */
export function cloneSchema(schema: FormSchema, newId: string, newSingularName: string, newPluralName: string): FormSchema {
  return {
    ...schema,
    id: newId,
    singular_name: newSingularName,
    plural_name: newPluralName,
    fields: schema.fields.map(f => ({
      ...f,
      id: generateFieldId(),
    })),
    sections: schema.sections.map(s => ({
      ...s,
      id: generateSectionId(),
    })),
  };
}

/**
 * Export schema to JSON
 */
export function exportSchemaToJson(schema: FormSchema, pretty: boolean = true): string {
  return JSON.stringify(schema, null, pretty ? 2 : undefined);
}

/**
 * Import schema from JSON
 */
export function importSchemaFromJson(json: string): FormSchema {
  const parsed = JSON.parse(json);
  
  // Validate the imported schema
  const validation = validateSchema(parsed);
  if (!validation.valid) {
    throw new Error(`Invalid schema: ${JSON.stringify(validation.errors)}`);
  }
  
  return parsed;
}

/**
 * Clean a schema (remove unused fields, fix orders, etc.)
 */
export function cleanSchema(schema: FormSchema): FormSchema {
  // Remove orphaned fields
  const sectionIds = new Set(schema.sections.map(s => s.id));
  const validFields = schema.fields.filter(f => sectionIds.has(f.sectionId));
  
  // Fix field orders
  const fieldsBySection = validFields.reduce((acc, field) => {
    if (!acc[field.sectionId]) {
      acc[field.sectionId] = [];
    }
    acc[field.sectionId].push(field);
    return acc;
  }, {} as Record<string, FormField[]>);
  
  const cleanedFields = Object.entries(fieldsBySection).flatMap(([sectionId, fields]) => {
    return fields
      .sort((a, b) => (a.order || 0) - (b.order || 0))
      .map((field, index) => ({
        ...field,
        order: index + 1,
      }));
  });
  
  return {
    ...schema,
    fields: cleanedFields,
  };
}

