import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';

/** Marker on SSR list-page shells so clients always hydrate the full definition. */
export const SCHEMA_PAGE_SHELL_MARKER = '__gradianSchemaPageShell' as const;

type SchemaPageShell = FormSchema & {
  [SCHEMA_PAGE_SHELL_MARKER]?: true;
};

/**
 * Slim ACL-stamped shell for `/page/[schema-id]` SSR props.
 * Keeps identity, ACL, and list chrome; omits heavy field/section defs so HTML stays small.
 * List field definitions hydrate on the client via IDB / `useSchemaById`.
 */
export function toSchemaPageShell(schema: FormSchema): FormSchema {
  const fieldCount = Array.isArray(schema.fields) ? schema.fields.length : 0;
  const sectionCount = Array.isArray(schema.sections) ? schema.sections.length : 0;

  const shell: SchemaPageShell = {
    id: schema.id,
    name: schema.name,
    title: schema.title,
    singular_name: schema.singular_name,
    plural_name: schema.plural_name,
    description: schema.description,
    icon: schema.icon,
    schemaType: schema.schemaType,
    isNotCompanyBased: schema.isNotCompanyBased,
    allowHierarchicalParent: schema.allowHierarchicalParent,
    permissions: schema.permissions,
    accessLevel: schema.accessLevel,
    defaultViews: schema.defaultViews,
    // Empty defs + counts → `isSchemaSummaryStub` / `hasMinimalSchemaDefinition` force hydrate.
    fields: [],
    sections: [],
    fieldsCount: typeof schema.fieldsCount === 'number' ? schema.fieldsCount : fieldCount,
    sectionsCount:
      typeof schema.sectionsCount === 'number' ? schema.sectionsCount : sectionCount,
    [SCHEMA_PAGE_SHELL_MARKER]: true,
  };

  return shell;
}

export function isSchemaPageShell(schema: FormSchema | null | undefined): boolean {
  if (!schema || typeof schema !== 'object') return false;
  return (schema as SchemaPageShell)[SCHEMA_PAGE_SHELL_MARKER] === true;
}

/**
 * Serialize schema for Server → Client Component props (RegExp → marker object).
 */
export function serializeSchema(schema: FormSchema): FormSchema {
  return JSON.parse(
    JSON.stringify(schema, (_key, value) => {
      if (value instanceof RegExp) {
        return {
          __regexp: true,
          source: value.source,
          flags: value.flags,
        };
      }
      return value;
    }),
  ) as FormSchema;
}

/** SSR list-page payload: slim shell + RegExp-safe JSON. */
export function serializeSchemaPageShell(schema: FormSchema): FormSchema {
  return serializeSchema(toSchemaPageShell(schema));
}

/**
 * Reconstruct RegExp from serialized markers. Passes through live RegExp instances.
 */
export function reconstructSchemaRegExp<T>(obj: T): T {
  if (obj == null || typeof obj !== 'object') {
    return obj;
  }

  if (obj instanceof RegExp) {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => reconstructSchemaRegExp(item)) as T;
  }

  const record = obj as Record<string, unknown>;
  if (record.__regexp === true && typeof record.source === 'string') {
    return new RegExp(record.source, (record.flags as string) || '') as T;
  }

  const result: Record<string, unknown> = {};
  for (const key of Object.keys(record)) {
    if (Object.prototype.hasOwnProperty.call(record, key)) {
      result[key] = reconstructSchemaRegExp(record[key]);
    }
  }
  return result as T;
}
