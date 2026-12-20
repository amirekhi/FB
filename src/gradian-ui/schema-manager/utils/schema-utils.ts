import React from 'react';
import { FormSchema as SharedFormSchema } from '../types/form-schema';
import { FormSchema as FormBuilderFormSchema } from '../types/form-schema';
import { resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { hydrateAiQuickActionFromPayloadTemplate } from './ai-quick-action-payload.util';

/** Schema with optional translation arrays for names and description */
type SchemaWithNameTranslations = {
  /** API may return MultilingualText `{ en, fa }` instead of a plain string. */
  singular_name?: string | Record<string, string>;
  plural_name?: string | Record<string, string>;
  singular_name_translations?: Array<Record<string, string>>;
  plural_name_translations?: Array<Record<string, string>>;
  description?: string | Record<string, string>;
  description_translations?: Array<Record<string, string>>;
};

/**
 * Resolve a translated string from schema name translations array.
 * Format: [{"en": "Task"}, {"fa": "وظیفه"}]
 * Always returns a string (coerces entry[lang] to string if needed).
 */
function resolveFromNameTranslations(
  translations: Array<Record<string, string>> | undefined,
  lang: string | undefined,
  fallback: string
): string {
  if (!lang || !Array.isArray(translations)) return fallback;
  for (const entry of translations) {
    if (entry && typeof entry === 'object' && lang in entry) {
      const v = entry[lang];
      if (v != null) return typeof v === 'string' ? v : String(v);
    }
  }
  return fallback;
}

/**
 * Coerce schema name/description values (and call-site fallbacks) to a display string.
 * Callers often pass `schema.singular_name` as fallback; that can be `{ en, fa }`.
 * Returning that object causes React error #31 when rendered as a child.
 */
function coerceSchemaDisplayString(
  value: unknown,
  lang: string | undefined,
  defaultFallback: string,
): string {
  if (value == null || value === '') return defaultFallback;
  if (typeof value === 'string') return value;
  const resolved = resolveDisplayLabel(value, lang);
  return resolved || defaultFallback;
}

/**
 * Get the singular name for a schema in the given language.
 * Uses singular_name_translations when present and lang is set; otherwise returns schema.singular_name or fallback.
 * Ensures return value is always a string (API may return singular_name as translation object).
 */
export function getSchemaTranslatedSingularName(
  schema: SchemaWithNameTranslations | null | undefined,
  lang: string | undefined,
  fallback: unknown = 'Entity'
): string {
  const safeFallback = coerceSchemaDisplayString(fallback, lang, 'Entity');
  if (!schema) return safeFallback;
  const base = coerceSchemaDisplayString(schema.singular_name ?? safeFallback, lang, safeFallback);
  return resolveFromNameTranslations(schema.singular_name_translations, lang, base);
}

/**
 * Get the plural name for a schema in the given language.
 * Uses plural_name_translations when present and lang is set; otherwise returns schema.plural_name or fallback.
 * Ensures return value is always a string (API may return plural_name as translation object).
 */
export function getSchemaTranslatedPluralName(
  schema: SchemaWithNameTranslations | null | undefined,
  lang: string | undefined,
  fallback: unknown = 'Entities'
): string {
  const safeFallback = coerceSchemaDisplayString(fallback, lang, 'Entities');
  if (!schema) return safeFallback;
  const base = coerceSchemaDisplayString(schema.plural_name ?? safeFallback, lang, safeFallback);
  return resolveFromNameTranslations(schema.plural_name_translations, lang, base);
}

/**
 * Get the schema description in the given language.
 * Uses description_translations when present and lang is set; otherwise returns schema.description or fallback.
 * Ensures return value is always a string (API may return description as translation object).
 */
export function getSchemaTranslatedDescription(
  schema: SchemaWithNameTranslations | null | undefined,
  lang: string | undefined,
  fallback: unknown = ''
): string {
  const safeFallback = coerceSchemaDisplayString(fallback, lang, '');
  if (!schema) return safeFallback;
  const base = coerceSchemaDisplayString(schema.description ?? safeFallback, lang, safeFallback);
  return resolveFromNameTranslations(schema.description_translations, lang, base);
}

/**
 * Splits `text` on every case-insensitive occurrence of `query` and returns
 * an array of React nodes where each match is wrapped in a yellow highlight
 * `<mark>` span.  Returns the plain string when query is empty/blank so the
 * caller can keep a consistent React-node signature without extra branches.
 */
export function highlightText(
  text: string,
  query: string | undefined,
): React.ReactNode {
  const trimmed = query?.trim() ?? '';
  if (!trimmed || !text) return text;

  // Escape special regex characters in the query to prevent injection
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Use a capturing group so split() preserves the matched segments in the parts array.
  // Odd-indexed parts (1, 3, 5…) are the matched substrings; even-indexed are non-matches.
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));

  if (parts.length <= 1) return text;

  // Use a fresh case-insensitive (non-global) regex just for the match check so
  // there is no lastIndex state that could cause alternating false results.
  const matchRegex = new RegExp(`^${escaped}$`, 'i');

  return React.createElement(
    React.Fragment,
    null,
    ...parts.map((part, i) =>
      matchRegex.test(part)
        ? React.createElement(
            'mark',
            {
              key: i,
              className:
                'bg-yellow-200 text-yellow-900 dark:bg-yellow-400/30 dark:text-yellow-200 rounded-[2px] px-0',
            },
            part,
          )
        : part,
    ),
  );
}

/** Section with title/description as string or translation array */
type SectionWithTranslations = {
  title?: string | Array<Record<string, string>>;
  description?: string | Array<Record<string, string>>;
  /** @deprecated Use title as array instead */
  titleTranslations?: Array<Record<string, string>>;
  /** @deprecated Use description as array instead */
  descriptionTranslations?: Array<Record<string, string>>;
};

/**
 * Get the section title in the given language.
 * Supports title as string, translation array [{en:"..."}, {fa:"..."}], or legacy titleTranslations.
 * Always returns a string (safe for React children).
 */
export function getSectionTranslatedTitle(
  section: SectionWithTranslations | null | undefined,
  lang: string | undefined,
  fallback = ''
): string {
  if (!section) return fallback;
  // Prefer legacy titleTranslations when present (schema sections use this format)
  const fromLegacy = resolveFromNameTranslations(section.titleTranslations, lang, '');
  if (fromLegacy) return fromLegacy;
  const resolved = resolveDisplayLabel(section.title, lang, 'en');
  if (resolved) return resolved;
  const raw = section.title;
  return typeof raw === 'string' ? (raw || fallback) : fallback;
}

/**
 * Get the section description in the given language.
 * Supports description as string, translation array, or legacy descriptionTranslations.
 * Always returns a string (safe for React children).
 */
export function getSectionTranslatedDescription(
  section: SectionWithTranslations | null | undefined,
  lang: string | undefined,
  fallback = ''
): string {
  if (!section) return fallback;
  const fromLegacy = resolveFromNameTranslations(section.descriptionTranslations, lang, '');
  if (fromLegacy) return fromLegacy;
  const resolved = resolveDisplayLabel(section.description, lang, 'en');
  if (resolved) return resolved;
  const raw = section.description;
  return typeof raw === 'string' ? (raw ?? fallback) : fallback;
}

// Extended form schema with additional properties
export type ExtendedFormSchema = SharedFormSchema & {
  // Add any extended properties here if needed
  [key: string]: any;
};

/**
 * Safely cast an ExtendedFormSchema to SharedFormSchema for components that require it
 */
export const asFormSchema = (schema: ExtendedFormSchema): SharedFormSchema => {
  // Ensure name and title are set as aliases for compatibility
  if (!schema.name && schema.singular_name) {
    schema.name = schema.singular_name;
  }
  
  if (!schema.title && schema.plural_name) {
    schema.title = schema.plural_name;
  }
  
  // Add default actions if not present
  if (!schema.actions) {
    schema.actions = ['submit'];
  }
  
  // Add default validation settings if not present
  if (!schema.validation) {
    schema.validation = {
      mode: 'onChange',
      showErrors: true,
    };
  }
  
  return schema as SharedFormSchema;
};

/**
 * Convert ExtendedFormSchema to FormBuilderFormSchema for form-builder components.
 * Normalizes fields, sections, and detailPageMetadata so null/undefined from backend
 * never cause "Cannot read properties of null (reading 'length')" in consumers.
 */
export const asFormBuilderSchema = (schema: ExtendedFormSchema): FormBuilderFormSchema => {
  if (!schema || typeof schema !== 'object') {
    throw new Error('asFormBuilderSchema: schema must be a non-null object');
  }

  // Ensure name is set (required by form-builder FormSchema)
  const name = schema.name || schema.singular_name || 'Item';
  
  // Ensure title is set (required by form-builder FormSchema)
  const title = schema.title || schema.plural_name || 'Items';
  
  // Normalize arrays so backend null/undefined never cause .length access on null
  const fields = Array.isArray(schema.fields) ? schema.fields : [];
  const sections = Array.isArray(schema.sections)
    ? schema.sections.map((s: any) => (s && typeof s === 'object'
        ? {
            ...s,
            // Ensure repeatingConfig exists and is object if section is repeating
            ...(s.isRepeatingSection && (!s.repeatingConfig || typeof s.repeatingConfig !== 'object')
              ? { repeatingConfig: s.repeatingConfig || {} }
              : {}),
          }
        : s))
    : [];
  const cardMetadata = Array.isArray(schema.cardMetadata) ? schema.cardMetadata : [];
  // When schema has wizards, ensure it is always an array (do not add default so schemas without wizards stay flat)
  const wizards = schema.wizards == null ? undefined : (Array.isArray(schema.wizards) ? schema.wizards : []);
  
  // Always provide detailPageMetadata as an object with arrays (never null/undefined) so consumers never hit .length on null
  const detailPageMetadata = schema.detailPageMetadata != null
    ? {
        ...schema.detailPageMetadata,
        sections: Array.isArray(schema.detailPageMetadata?.sections) ? schema.detailPageMetadata.sections : [],
        componentRenderers: Array.isArray(schema.detailPageMetadata?.componentRenderers) ? schema.detailPageMetadata.componentRenderers : [],
        tableRenderers: Array.isArray(schema.detailPageMetadata?.tableRenderers) ? schema.detailPageMetadata.tableRenderers : [],
        quickActions: Array.isArray(schema.detailPageMetadata?.quickActions)
          ? schema.detailPageMetadata.quickActions.map((action: any) =>
              hydrateAiQuickActionFromPayloadTemplate(action),
            )
          : [],
      }
    : {
        sections: [] as any[],
        componentRenderers: [] as any[],
        tableRenderers: [] as any[],
        quickActions: [] as any[],
      };
  
  // Normalize system group fields - always use arrays so backend null never causes .length on null
  const statusGroup = Array.isArray(schema.statusGroup) ? schema.statusGroup : [];
  const statusTargetSchema = Array.isArray(schema.statusTargetSchema)
    ? schema.statusTargetSchema
    : [];
  const entityTypeGroup = Array.isArray(schema.entityTypeGroup) ? schema.entityTypeGroup : [];
  const entityTypeTargetSchema = Array.isArray(schema.entityTypeTargetSchema)
    ? schema.entityTypeTargetSchema
    : [];
  const entityCategoryGroup = Array.isArray(schema.entityCategoryGroup) ? schema.entityCategoryGroup : [];
  const entityCategoryTargetSchema = Array.isArray(schema.entityCategoryTargetSchema)
    ? schema.entityCategoryTargetSchema
    : [];
  const parameterGroup = Array.isArray(schema.parameterGroup) ? schema.parameterGroup : [];
  const forceGroup = Array.isArray(schema.forceGroup) ? schema.forceGroup : [];
  const terminationGroup = Array.isArray(schema.terminationGroup) ? schema.terminationGroup : [];
  const ratingGroup = Array.isArray(schema.ratingGroup) ? schema.ratingGroup : [];
  const ratingTargetSchema = Array.isArray(schema.ratingTargetSchema)
    ? schema.ratingTargetSchema
    : [];
  const process = Array.isArray(schema.process) ? schema.process : [];
  
  const formBuilderSchema = {
    ...schema,
    name,
    title,
    description: schema.description,
    fields,
    sections,
    ...(wizards !== undefined ? { wizards } : {}),
    cardMetadata,
    detailPageMetadata,
    statusGroup,
    statusTargetSchema,
    entityTypeGroup,
    entityTypeTargetSchema,
    entityCategoryGroup,
    entityCategoryTargetSchema,
    parameterGroup,
    forceGroup,
    terminationGroup,
    ratingGroup,
    ratingTargetSchema,
    process,
    layout: schema.layout,
    styling: schema.styling,
    validation: schema.validation || {
      mode: 'onChange' as const,
      showErrors: true,
    },
    actions: schema.actions || ['submit'],
  } as FormBuilderFormSchema;
  
  return formBuilderSchema;
};

/** Group of schemas under a related application (from schema.application). */
export interface ApplicationSchemaGroup {
  id: string;
  name: string;
  icon?: string;
  schemas: SharedFormSchema[];
}

const UNGROUPED_APP_ID = '__ungrouped__';

/**
 * Display label for an application name (string or translation array like [{ en }, { fa }]).
 */
export function resolveApplicationDisplayName(
  name: string | Array<Record<string, string>> | undefined,
  language: string | null | undefined,
): string {
  if (name == null) return '';
  if (typeof name === 'string') return name;
  if (!Array.isArray(name)) return '';
  const lang = language || 'en';
  for (const entry of name) {
    if (entry && lang in entry) return String(entry[lang]);
  }
  for (const entry of name) {
    if (entry && 'en' in entry) return String(entry.en);
  }
  return '';
}

/** Singular owning application for a schema (compat with legacy applications[]). */
export function getSchemaApplication(
  schema: SharedFormSchema | null | undefined,
): SharedFormSchema['application'] | null {
  if (!schema) return null;
  if (schema.application?.id) return schema.application;
  const legacy = (schema as { applications?: SharedFormSchema['application'][] }).applications;
  if (Array.isArray(legacy) && legacy[0]?.id) return legacy[0];
  return null;
}

/**
 * sortOrderInApplication for a schema under a specific application.
 * Falls back to legacy application.sortOrder when the top-level field is unset.
 */
export function getSchemaSortOrderForApplication(
  schema: SharedFormSchema,
  applicationId: string | null | undefined,
): number | undefined {
  if (!applicationId) return undefined;
  const app = getSchemaApplication(schema);
  if (!app || app.id !== applicationId) return undefined;

  const topLevel = (schema as { sortOrderInApplication?: number | null })
    .sortOrderInApplication;
  if (topLevel !== undefined && topLevel !== null) {
    const order = Number(topLevel);
    return Number.isFinite(order) ? order : undefined;
  }

  if (app.sortOrder === undefined || app.sortOrder === null) return undefined;
  const order = Number(app.sortOrder);
  return Number.isFinite(order) ? order : undefined;
}

function schemaDisplayNameForSort(schema: SharedFormSchema): string {
  return String(schema.plural_name || schema.singular_name || (schema as { name?: string }).name || schema.id || '');
}

/**
 * Compare schemas by sortOrderInApplication within an application.
 * Missing order → A–Z by display name (after ordered schemas).
 */
export function compareSchemasByApplicationSortOrder(
  a: SharedFormSchema,
  b: SharedFormSchema,
  applicationId: string | null | undefined,
): number {
  const aOrder = getSchemaSortOrderForApplication(a, applicationId);
  const bOrder = getSchemaSortOrderForApplication(b, applicationId);
  const aNull = aOrder === undefined;
  const bNull = bOrder === undefined;
  if (!aNull && !bNull && aOrder !== bOrder) {
    return aOrder - bOrder;
  }
  if (aNull !== bNull) {
    return aNull ? 1 : -1;
  }
  return schemaDisplayNameForSort(a).localeCompare(schemaDisplayNameForSort(b));
}

/**
 * Group schemas by owning application. Schemas without an application go under "Other".
 * Within each application group, schemas follow sortOrderInApplication (null → A–Z).
 */
export function groupSchemasByApplication(
  schemas: SharedFormSchema[],
  language: string | null | undefined,
): ApplicationSchemaGroup[] {
  const groupMap = new Map<string, ApplicationSchemaGroup>();

  for (const schema of schemas) {
    if (schema == null) continue;

    const app = getSchemaApplication(schema);
    if (app?.id) {
      if (!groupMap.has(app.id)) {
        groupMap.set(app.id, {
          id: app.id,
          name: resolveApplicationDisplayName(app.name, language),
          icon: app.icon,
          schemas: [],
        });
      }
      groupMap.get(app.id)!.schemas.push(schema);
    } else {
      if (!groupMap.has(UNGROUPED_APP_ID)) {
        groupMap.set(UNGROUPED_APP_ID, {
          id: UNGROUPED_APP_ID,
          name: 'Other',
          schemas: [],
        });
      }
      groupMap.get(UNGROUPED_APP_ID)!.schemas.push(schema);
    }
  }

  for (const group of groupMap.values()) {
    const applicationId = group.id === UNGROUPED_APP_ID ? null : group.id;
    group.schemas.sort((a, b) => compareSchemasByApplicationSortOrder(a, b, applicationId));
  }

  const groups = Array.from(groupMap.values());
  groups.sort((a, b) => {
    if (a.id === UNGROUPED_APP_ID) return 1;
    if (b.id === UNGROUPED_APP_ID) return -1;
    return a.name.localeCompare(b.name);
  });

  return groups;
}

/**
 * Whether an app list search query matches schema fields, translations, or related application titles.
 */
export function schemaMatchesAppsSearchQuery(
  schema: SharedFormSchema,
  query: string,
  language: string | undefined,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;

  const chunks: string[] = [
    schema.id,
    getSchemaTranslatedPluralName(schema, language, schema.plural_name ?? ''),
    getSchemaTranslatedSingularName(schema, language, schema.singular_name ?? ''),
    getSchemaTranslatedDescription(schema, language, schema.description ?? ''),
  ].filter(Boolean) as string[];

  for (const arr of [
    schema.plural_name_translations,
    schema.singular_name_translations,
    schema.description_translations,
  ]) {
    if (!Array.isArray(arr)) continue;
    for (const entry of arr) {
      if (entry && typeof entry === 'object') {
        for (const v of Object.values(entry)) {
          if (v != null) chunks.push(String(v));
        }
      }
    }
  }

  const app = getSchemaApplication(schema);
  if (app) {
    const displayName = resolveApplicationDisplayName(app.name, language);
    if (displayName) chunks.push(displayName);
    if (app.id) chunks.push(app.id);
    const n = app.name;
    if (typeof n === 'string') chunks.push(n);
    else if (Array.isArray(n)) {
      for (const entry of n) {
        if (entry && typeof entry === 'object') {
          for (const v of Object.values(entry)) {
            if (v != null) chunks.push(String(v));
          }
        }
      }
    }
  }

  return chunks.some((s) => String(s).toLowerCase().includes(q));
}

/**
 * Whether an application accordion group title matches the search query.
 */
export function applicationGroupMatchesSearchQuery(
  group: Pick<ApplicationSchemaGroup, 'id' | 'name'>,
  query: string,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (group.id === UNGROUPED_APP_ID) {
    return 'other'.includes(q);
  }
  return group.name.toLowerCase().includes(q);
}

