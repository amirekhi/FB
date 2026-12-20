/**
 * Schema role-aware search for ?search= (title, subtitle, description, code).
 * Matches against all locale variants of localized fields (e.g. [{ en }, { fa }]).
 */

import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { getFieldsByRole } from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';

export const SEARCHABLE_DISPLAY_ROLES = ['title', 'subtitle', 'description', 'code'] as const;

const LEGACY_SEARCH_FIELD_NAMES = [
  'name',
  'title',
  'email',
  'phone',
  'description',
  'productName',
  'requestId',
  'batchNumber',
  'productSku',
  'companyName',
  'tenderTitle',
  'projectName',
  'serverName',
  'username',
  'firstName',
  'lastName',
  'singular_name',
  'plural_name',
  'label',
  'postTitle',
  'code',
  'entityCode',
] as const;

/** Nested object keys that often hold display text (options, relations, etc.). */
const NESTED_DISPLAY_KEYS = [
  'label',
  'name',
  'title',
  'value',
  'email',
  'username',
  'code',
  'entityCode',
  'description',
  'subtitle',
] as const;

function normalizeSearchQuery(search: string): string {
  return search.toLowerCase().trim();
}

/**
 * Collect every human-readable string from a field value, including all locales.
 * Supports plain strings, translation arrays [{ en }, { fa }], locale records, and option-like objects.
 */
export function collectLocalizedSearchStrings(value: unknown, depth = 0): string[] {
  if (value == null || depth > 5) return [];

  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? [trimmed] : [];
  }

  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return [String(value)];
  }

  if (Array.isArray(value)) {
    return value.flatMap((entry) => collectLocalizedSearchStrings(entry, depth + 1));
  }

  if (typeof value !== 'object') return [];

  const obj = value as Record<string, unknown>;
  const out: string[] = [];
  const seen = new Set<string>();

  const pushAll = (strings: string[]) => {
    for (const s of strings) {
      const key = s.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(s);
      }
    }
  };

  for (const key of NESTED_DISPLAY_KEYS) {
    if (key in obj) {
      pushAll(collectLocalizedSearchStrings(obj[key], depth + 1));
    }
  }

  // Locale / translation records: collect every string own-value (en, fa, …)
  for (const v of Object.values(obj)) {
    if (typeof v === 'string') {
      pushAll(collectLocalizedSearchStrings(v, depth + 1));
    } else if (Array.isArray(v) || (typeof v === 'object' && v !== null)) {
      // Avoid re-walking id-only noise deeply; only walk nested display-shaped values
      if (
        Array.isArray(v) ||
        NESTED_DISPLAY_KEYS.some((k) => k in (v as Record<string, unknown>)) ||
        Object.values(v as Record<string, unknown>).every((x) => typeof x === 'string')
      ) {
        pushAll(collectLocalizedSearchStrings(v, depth + 1));
      }
    }
  }

  return out;
}

function valueMatchesQuery(value: unknown, query: string): boolean {
  return collectLocalizedSearchStrings(value).some((text) => text.toLowerCase().includes(query));
}

function legacyFieldSearch(entity: Record<string, unknown>, query: string): boolean {
  return LEGACY_SEARCH_FIELD_NAMES.some((field) => valueMatchesQuery(entity[field], query));
}

function schemaHasSearchableRoles(schema: FormSchema): boolean {
  return (
    Array.isArray(schema.fields) &&
    schema.fields.some((f) =>
      SEARCHABLE_DISPLAY_ROLES.includes(f.role as (typeof SEARCHABLE_DISPLAY_ROLES)[number]),
    )
  );
}

/**
 * Returns true if entity matches search using schema field roles (preferred) or legacy column names.
 * Searches all language variants of localized fields so e.g. fa "خسرو" matches lastName fa "خسروجردی".
 */
export function entityMatchesSearch(
  schema: FormSchema | null | undefined,
  entity: unknown,
  search: string,
): boolean {
  const query = normalizeSearchQuery(search);
  if (!query) return true;
  if (entity == null || typeof entity !== 'object') return false;

  const record = entity as Record<string, unknown>;

  // id: exact match only (not substring / LIKE) — e.g. DynamicPageRenderer ?search=
  if (record.id != null && String(record.id).toLowerCase().trim() === query) {
    return true;
  }

  if (schema && schemaHasSearchableRoles(schema)) {
    const roleHit = SEARCHABLE_DISPLAY_ROLES.some((role) => {
      const fields = getFieldsByRole(schema, role);
      return fields.some((field) => {
        if (!field?.name) return false;
        return valueMatchesQuery(record[field.name], query);
      });
    });
    if (roleHit) return true;
  }

  // System entity codes (`allowDataEntityCode`) may not have a role=code field on
  // client-loaded schemas — still search `entityCode` when the feature is enabled.
  if (schema?.allowDataEntityCode === true && valueMatchesQuery(record.entityCode, query)) {
    return true;
  }

  return legacyFieldSearch(record, query);
}
