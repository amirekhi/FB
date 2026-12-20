import { getSchemaTranslatedSingularName } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getDefaultLanguage, getT, resolveSchemaFieldLabel } from '@/gradian-ui/shared/utils/translation-utils';

/** System fields whose label is built from the schema singular name. */
export type EntitySystemFieldKind = 'code' | 'type' | 'category' | 'reference';

type NamedSchema = Parameters<typeof getSchemaTranslatedSingularName>[0];

const LABEL_KEY: Record<EntitySystemFieldKind, string> = {
  code: TRANSLATION_KEYS.LABEL_ENTITY_CODE,
  type: TRANSLATION_KEYS.LABEL_ENTITY_TYPE,
  category: TRANSLATION_KEYS.LABEL_ENTITY_CATEGORY,
  reference: TRANSLATION_KEYS.LABEL_REFERENCE_ENTITY,
};

const FALLBACK_TEMPLATE: Record<EntitySystemFieldKind, string> = {
  code: '{name} Code',
  type: '{name} Type',
  category: '{name} Category',
  reference: 'Reference to {name}',
};

/** Used only when the schema has no singular name (mixed lists such as the task inbox). */
const GENERIC_ENTITY_NAME: Record<string, string> = {
  en: 'Entity',
  tr: 'Varlık',
  fa: 'موجودیت',
  ar: 'الكيان',
  es: 'entidad',
  fr: 'entité',
  de: 'Entität',
  it: 'entità',
  ru: 'сущности',
};

export function entitySystemFieldKindFromName(
  fieldName: string | null | undefined,
): EntitySystemFieldKind | null {
  if (fieldName === 'entityCode') return 'code';
  if (fieldName === 'entityType') return 'type';
  if (fieldName === 'entityCategory') return 'category';
  if (fieldName === 'referenceEntity') return 'reference';
  return null;
}

/**
 * Label for entity code / type / category / reference using the schema singular name.
 * English: "Purchase Request Code". Persian: "شماره درخواست خرید" (شماره / نوع / گروه).
 * Reference uses the translated "Reference to {name}" template (e.g. "Reference to Purchase Request").
 */
export function resolveEntitySystemFieldLabel(
  kind: EntitySystemFieldKind,
  schema: NamedSchema,
  lang?: string,
  defaultLang?: string,
): string {
  const language = lang ?? getDefaultLanguage();
  const defLang = defaultLang ?? getDefaultLanguage();
  const singular = schema
    ? getSchemaTranslatedSingularName(schema, language, '').trim()
    : '';
  const name =
    singular ||
    GENERIC_ENTITY_NAME[language] ||
    GENERIC_ENTITY_NAME[defLang] ||
    'Entity';
  const template = getT(LABEL_KEY[kind], language, defLang);
  const source =
    template && !template.startsWith('LABEL_') ? template : FALLBACK_TEMPLATE[kind];
  return source.replace(/\{name\}/g, name);
}

type DisplayedField = {
  name?: string | null;
  role?: string | null;
  label?: string | Array<Record<string, string>>;
  translations?: Array<Record<string, string>>;
};

/** Field label for views: entity code/type/category/reference use the singular name; other fields keep schema labels. */
export function resolveDisplayedFieldLabel(
  field: DisplayedField,
  schema: NamedSchema,
  lang?: string,
  defaultLang?: string,
): string {
  const language = lang ?? getDefaultLanguage();
  const defLang = defaultLang ?? getDefaultLanguage();
  const kind =
    entitySystemFieldKindFromName(field.name) ??
    entitySystemFieldKindFromName(field.role);
  if (kind) return resolveEntitySystemFieldLabel(kind, schema, language, defLang);
  return resolveSchemaFieldLabel(field, language, defLang);
}
