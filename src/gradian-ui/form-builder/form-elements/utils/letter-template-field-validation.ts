import type { FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import { getGlobalTranslator } from '@/gradian-ui/shared/utils/global-translator';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  LETTER_TEMPLATE_SCHEMA_ID,
  type LetterTemplateDefinition,
  type LetterTemplateKey,
  type LetterTemplateKeyValue,
  type LetterTemplateUsageValue,
} from '@/gradian-ui/letter-template';
import {
  areAllKeysFilled,
  filterLetterTemplateKeysUsedInTemplate,
  normalizeLetterTemplateDefinition,
  normalizeLetterTemplateUsageValue,
  isLetterTemplateKeyRequired,
  resolveLetterTemplateKeyRawValue,
} from '@/gradian-ui/letter-template/utils/letter-template-utils';
import { fetchLetterTemplate } from '@/gradian-ui/letter-template/utils/letter-template-api';
import { componentIsLetterTemplate } from '@/gradian-ui/schema-manager/utils/field-data-source-utils';

function translateValidationMessage(key: string, fallback: string, t?: (key: string) => string): string {
  const translator = t ?? getGlobalTranslator();
  if (!translator) return fallback;
  return translator(key) || fallback;
}

export function isLetterTemplateFieldComponent(field: unknown): boolean {
  if (!field || typeof field !== 'object') return false;
  const component = String((field as FormField).component ?? '').trim();
  return componentIsLetterTemplate(component);
}

export function resolveLetterTemplateReferenceId(field: FormField): string {
  const raw =
    (field as FormField & { referenceEntityId?: string }).referenceEntityId ??
    (field.validation as { referenceEntityId?: string } | undefined)?.referenceEntityId ??
    '';
  return String(raw ?? '').trim();
}

export function getUnfilledLetterTemplateKeys(
  keys: LetterTemplateKey[] | undefined,
  keyValues: LetterTemplateKeyValue[] | undefined,
): string[] {
  if (!keys || keys.length === 0) return [];
  return keys
    .filter(
      (entry) =>
        entry?.key &&
        isLetterTemplateKeyRequired(entry) &&
        resolveLetterTemplateKeyRawValue(entry, keyValues).length === 0,
    )
    .map((entry) => entry.key);
}

function extractKeysFromValue(value: unknown): LetterTemplateKey[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  const obj = value as Record<string, unknown>;
  if (Array.isArray(obj.keys)) {
    return normalizeLetterTemplateDefinition({ keys: obj.keys, template: obj.template ?? '' }).keys;
  }
  if (obj.definition) {
    return normalizeLetterTemplateDefinition(obj.definition).keys;
  }
  return [];
}

/**
 * Sync validation for letter-template fields.
 * When keys are present on the value (or as a definition), required enforces all params filled.
 */
export function validateLetterTemplateFieldValue(
  field: FormField,
  value: unknown,
  options?: {
    required?: boolean;
    keys?: LetterTemplateKey[];
    t?: (key: string) => string;
  },
): { isValid: boolean; error?: string; unfilledKeys?: string[] } {
  const fieldRequired = Boolean(options?.required ?? field.validation?.required);
  if (!fieldRequired) {
    return { isValid: true };
  }

  const letterTemplateRequired = translateValidationMessage(
    TRANSLATION_KEYS.LETTER_TEMPLATE_REQUIRED,
    'Letter template is required',
    options?.t,
  );
  const paramsRequired = translateValidationMessage(
    TRANSLATION_KEYS.LETTER_TEMPLATE_PARAMS_REQUIRED,
    'Please fill all letter template parameters',
    options?.t,
  );

  // Definition-mode value: { template, keys }
  const asDefinition = normalizeLetterTemplateDefinition(value);
  const looksLikeDefinition =
    value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    !('templateId' in (value as object)) &&
    (typeof (value as any).template === 'string' || Array.isArray((value as any).keys));

  if (looksLikeDefinition) {
    if (!String(asDefinition.template ?? '').trim() && asDefinition.keys.length === 0) {
      return { isValid: false, error: letterTemplateRequired };
    }
    return { isValid: true };
  }

  const usage = normalizeLetterTemplateUsageValue(value);
  const boundId = resolveLetterTemplateReferenceId(field);
  const templateId = String(usage?.templateId ?? boundId ?? '').trim();
  if (!templateId) {
    return { isValid: false, error: letterTemplateRequired };
  }

  // Bound field with no value object yet still needs params (async pass loads keys).
  if (value == null && boundId) {
    return { isValid: false, error: paramsRequired };
  }

  // An explicit `keys` list (even empty) wins over the stored snapshot.
  const keys = options?.keys ?? extractKeysFromValue(value);
  if (keys.length === 0) {
    // Keys unknown sync — treat presence of templateId as enough; async pass will refine.
    return { isValid: true };
  }

  const unfilledKeys = getUnfilledLetterTemplateKeys(keys, usage?.keyValues);
  if (unfilledKeys.length > 0 || !areAllKeysFilled(keys, usage?.keyValues)) {
    return { isValid: false, error: paramsRequired, unfilledKeys };
  }

  return { isValid: true };
}

export async function validateLetterTemplateFields(
  fields: FormField[],
  params: {
    values: Record<string, unknown>;
    requiredByName?: Record<string, boolean>;
    t?: (key: string) => string;
  },
): Promise<Record<string, string>> {
  const errors: Record<string, string> = {};
  const letterFields = fields.filter(
    (field) => isLetterTemplateFieldComponent(field) && field.inactive !== true,
  );
  if (letterFields.length === 0) return errors;

  await Promise.all(
    letterFields.map(async (field) => {
      const required = params.requiredByName?.[field.name] ?? Boolean(field.validation?.required);
      if (!required) return;

      const value = params.values[field.name];
      const usage = normalizeLetterTemplateUsageValue(value);
      const boundId = resolveLetterTemplateReferenceId(field);
      const templateId = String(usage?.templateId ?? boundId ?? '').trim();

      // Prefer the live template: a stored `keys` snapshot may list parameters that are not
      // used in the body (those can never be filled and must not block submit).
      let keys = extractKeysFromValue(value);
      if (templateId) {
        try {
          const record = await fetchLetterTemplate(templateId);
          if (record) {
            keys = filterLetterTemplateKeysUsedInTemplate(
              record.definition.keys,
              record.definition.template,
            );
          }
        } catch {
          // Keep the snapshot keys when the template cannot be loaded.
        }
      }

      const result = validateLetterTemplateFieldValue(field, value, {
        required: true,
        keys,
        t: params.t,
      });
      if (!result.isValid) {
        errors[field.name] = result.error || 'Invalid value';
      }
    }),
  );

  return errors;
}

/** @deprecated kept for type re-exports in tests */
export type { LetterTemplateUsageValue, LetterTemplateDefinition };

export { LETTER_TEMPLATE_SCHEMA_ID };
