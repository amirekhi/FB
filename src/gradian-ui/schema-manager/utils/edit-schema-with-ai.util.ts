import type { FormSchema } from '../types/form-schema';
import { validateSchema } from './builder-utils';
import { extractJson } from '@/gradian-ui/shared/utils/json-extractor';
import { getSystemSectionFields } from '@/gradian-ui/form-builder/configs/system-section-fields';
import {
  SYSTEM_SECTION_BUILDER_PREVIEW_VALUES,
  getSystemSectionFieldOptionsFromConfigs,
} from '@/gradian-ui/form-builder/utils/required-system-section-fields.util';
import {
  extractAllGenoraFormSchemaDslFromText,
  extractGenoraFormSchemaDslFromText,
  importSchemaFromGenora,
} from './genora';

const SYSTEM_SECTION_RESERVED_ROOT_KEYS = new Set([
  'systemSectionFields',
  'system-section-fields',
  'system_section_fields',
]);

/** Preview schema with all system-section toggles on — used to detect reserved field names. */
const PREVIEW_SCHEMA_FOR_SYSTEM_NAMES: FormSchema = {
  id: '__system-field-names__',
  description: 'preview',
  singular_name: 'Item',
  plural_name: 'Items',
  fields: [],
  sections: [],
  allowDataInactive: true,
  allowDataForce: true,
  allowDataBookmark: true,
  allowDataAssignedTo: true,
  allowDataAssignedToProcessDefinition: true,
  allowDataDueDate: true,
  allowDataStartDate: true,
  allowHierarchicalParent: true,
  allowFillWithAi: true,
  allowQuadrantView: true,
  allowReferenceEntity: true,
  allowDataRelatedTenants: true,
  canSelectMultiCompanies: true,
  isNotCompanyBased: false,
  allowDataEntityCode: true,
  allowPublish: true,
  statusGroup: [{ id: '__status__' }],
  entityTypeGroup: [{ id: '__entity-type__' }],
  entityCategoryGroup: [{ id: '__entity-category__' }],
  requireReferenceOnEntityTypes: [{ id: '__entity-type-item__' }],
  forceGroup: [{ id: '__force__' }],
  terminationGroup: [{ id: '__termination__' }],
};

let cachedReservedSystemFieldNames: Set<string> | null = null;

function reservedSystemSectionFieldNames(): Set<string> {
  if (!cachedReservedSystemFieldNames) {
    const configs = getSystemSectionFields(
      PREVIEW_SCHEMA_FOR_SYSTEM_NAMES,
      SYSTEM_SECTION_BUILDER_PREVIEW_VALUES,
    );
    cachedReservedSystemFieldNames = new Set(
      getSystemSectionFieldOptionsFromConfigs(configs, PREVIEW_SCHEMA_FOR_SYSTEM_NAMES).map(
        (o) => o.id,
      ),
    );
  }
  return cachedReservedSystemFieldNames;
}

/**
 * Strip system-section field defs from schema JSON. Runtime system UI comes from
 * `system-section-fields.ts` + allowData* flags — not from `fields[]` or root JSON files.
 */
export function sanitizeSchemaFromAi(raw: Record<string, unknown>): FormSchema {
  const reservedNames = reservedSystemSectionFieldNames();
  const cleaned: Record<string, unknown> = { ...raw };

  for (const key of SYSTEM_SECTION_RESERVED_ROOT_KEYS) {
    delete cleaned[key];
  }

  const fields = Array.isArray(cleaned.fields)
    ? cleaned.fields.filter((field) => {
        if (!field || typeof field !== 'object') return true;
        const name = String((field as { name?: unknown }).name ?? '').trim();
        const sectionId = String((field as { sectionId?: unknown }).sectionId ?? '').trim();
        const id = String((field as { id?: unknown }).id ?? '').trim();
        if (sectionId === 'system-section' || id.startsWith('system-')) return false;
        return !reservedNames.has(name);
      })
    : cleaned.fields;

  const sections = Array.isArray(cleaned.sections)
    ? cleaned.sections.filter((section) => {
        if (!section || typeof section !== 'object') return true;
        return String((section as { id?: unknown }).id ?? '').trim() !== 'system-section';
      })
    : cleaned.sections;

  return { ...cleaned, fields, sections } as FormSchema;
}

type SchemaOverrideGroup = {
  keys: (keyof FormSchema)[];
  pattern: RegExp;
};

/** Root-level keys that may change when instructions explicitly mention them. */
const OPTIONAL_OVERRIDE_GROUPS: SchemaOverrideGroup[] = [
  {
    keys: [
      'description',
      'singular_name',
      'plural_name',
      'name',
      'title',
      'icon',
      'singular_name_translations',
      'plural_name_translations',
      'description_translations',
      'showInNavigation',
      'schemaType',
      'schemaCode',
      'inactive',
      '21cfrPart11',
    ],
    pattern:
      /\b(general|description|singular|plural|rename|name|icon|translation|schema\s*type|navigation|gxp|part\s*11)\b/i,
  },
  {
    keys: ['cardMetadata', 'cardConfig', 'listMetadata', 'listRelationCalculations', 'defaultSettings'],
    pattern: /\b(card\s*metadata|card\s*config|list\s*metadata|list\s*view|default\s*settings|relation\s*calc)\b/i,
  },
  {
    keys: ['detailPageMetadata'],
    pattern: /\b(detail\s*page|detail\s*metadata)\b/i,
  },
  {
    keys: [
      'allowDataInactive',
      'enableDataQuickEdit',
      'allowDataForce',
      'allowDataBookmark',
      'allowDataAssignedTo',
      'allowDataAssignedToProcessDefinition',
      'allowDataDueDate',
      'minimumDistanceToDueDate',
      'allowDataStartDate',
      'allowHierarchicalParent',
      'allowFillWithAi',
      'allowAttachment',
      'attachmentSettings',
      'allowDataTimesheet',
      'requireDataTimesheet',
      'allowQuadrantView',
      'allowReferenceEntity',
      'allowDataRelatedTenants',
      'canSelectMultiCompanies',
      'isNotCompanyBased',
      'allowDataEntityCode',
      'allowPublish',
      'immutableWhenPublished',
      'allowCrudInProduction',
      'allowDataHardDelete',
      'restrictDataToCreator',
      'allowAssignTo',
      'requiredSystemSectionFields',
      'statusGroup',
      'statusTargetSchema',
      'entityTypeGroup',
      'entityTypeTargetSchema',
      'entityCategoryGroup',
      'entityCategoryTargetSchema',
      'requireReferenceOnEntityTypes',
      'entityTypeSystemFieldConfig',
      'entityTypeSystemFieldApplyToHierarchy',
      'parameterGroup',
      'forceGroup',
      'terminationGroup',
      'ratingGroup',
      'ratingTargetSchema',
      'process',
      'processFlow',
      'serializationStrategy',
      'uniquenessStrategy',
    ],
    pattern:
      /\b(system\s*section|allow\s*data|status\s*group|status\s*target\s*schema|entity\s*type|entity\s*categor(?:y|ies)|parameter\s*group|force\s*group|termination\s*group|rating\s*group|rating\s*target\s*schema|target\s*schema|publish|assigned|due\s*date|start\s*date|bookmark|entity\s*code|uniqueness|unique\s*field|hierarchical|fill\s*with\s*ai|attachment|tenant|company|process)\b/i,
  },
  {
    keys: ['contentTypes', 'businessRuleIds'],
    pattern: /\b(content\s*type|business\s*rule)\b/i,
  },
  {
    keys: [
      'permissions',
      'schemaAccessMappings',
      'externalUrlSettings',
      'externalBaseUrl',
      'externalFetchPathTemplate',
      'applyToAllTenants',
      'relatedTenants',
      'publishForAllTenants',
      'publishedForTenants',
      'visibleToAllUsers',
      'syncToDatabases',
      'syncStrategy',
    ],
    pattern: /\b(permission|security|schema\s*access|external\s*url|sync|database)\b/i,
  },
  {
    keys: [
      'layout',
      'styling',
      'actions',
      'showActionsInModal',
      'validation',
      'customButtons',
      'isCollapsibleSections',
    ],
    pattern: /\b(layout|styling|validation|custom\s*button|collapsible)\b/i,
  },
];

/**
 * Keep the original schema intact except for wizards/sections/fields (always from AI)
 * and other root keys only when the user's instructions explicitly mention them.
 */
export function mergeConservativeSchemaAiEdit(
  original: FormSchema,
  aiResult: FormSchema,
  changeInstructions: string,
): FormSchema {
  const merged: FormSchema = { ...original, id: original.id };

  merged.wizards = aiResult.wizards;
  merged.sections = aiResult.sections;
  merged.fields = aiResult.fields;

  const instructions = changeInstructions.trim();
  if (!instructions) {
    return merged;
  }

  for (const group of OPTIONAL_OVERRIDE_GROUPS) {
    if (!group.pattern.test(instructions)) {
      continue;
    }
    for (const key of group.keys) {
      if (key in aiResult) {
        (merged as unknown as Record<string, unknown>)[key as string] = (
          aiResult as unknown as Record<string, unknown>
        )[key as string];
      }
    }
  }

  return merged;
}

/** User-visible change instructions (current schema JSON is sent as previousAiResponse). */
export function buildEditSchemaUserPrompt(schemaId: string, changeInstructions: string): string {
  return `${changeInstructions.trim()}

---

## EDIT EXISTING FORM SCHEMA

You are editing an existing form schema using the **App Builder** rules from your system prompt.

The complete current schema JSON is provided as the previous AI response.

**OUTPUT FORMAT (either is valid):**
- **Genora DSL (preferred):** one \`\`\`genora-form\`\`\` fence with inline \`schema …\` DSL (see App Builder rules)
- **JSON:** one complete form schema JSON object (legacy)

**SCOPE — MINIMAL EDIT (mandatory):**
- Apply ONLY the changes described in the instructions above.
- By default, modify ONLY \`wizards\`, \`sections\`, and \`fields\` to fulfill the request.
- Do NOT change general metadata, card metadata, detail page metadata, system-section flags, permissions, or any other root-level property unless the instructions explicitly ask for that change.
- Keep every unchanged property identical to the previous schema JSON.

**CRITICAL:**
1. Preserve schema id exactly: \`${schemaId}\`
2. Output ONE complete schema (Genora DSL fence or JSON object — not an array)
3. No commentary outside the fence / JSON
4. Do NOT output AI agent fields (systemPrompt, renderComponents, agentType, etc.)
5. Do NOT output contentTypes unless the user explicitly asks for them
6. **System section**: use schema boolean flags only (\`allow dueDate\`, \`allow assignedTo\`, \`allow assignedToProcessDefinition\`, etc. in DSL, or \`allowDataDueDate\`, \`allowDataAssignedTo\`, \`allowDataAssignedToProcessDefinition\` in JSON). Never add \`status\`, \`assignedTo\`, \`approvalToPostLevel\`, \`requireMyApproval\`, \`inactive\`, \`entityType\`, or other platform fields to business \`fields[]\`. Never add a \`system-section\` business section. Never embed \`system-section-fields.json\` or a \`systemSectionFields\` array — those are runtime config in code, not schema JSON.`;
}

export function formatSchemaValidationErrors(errors: Record<string, string[]>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, messages] of Object.entries(errors)) {
    out[key] = messages.join('; ');
  }
  return out;
}

export type ParseSchemaFromAiResponseResult =
  | { ok: true; data: FormSchema }
  | { ok: false; error: string };

function applyAiSchemaDefaults(schema: FormSchema): FormSchema {
  const singular = schema.singular_name?.trim();
  return {
    ...schema,
    description:
      schema.description?.trim() ||
      (singular ? `${singular} schema.` : 'Generated schema.'),
    icon: schema.icon || 'LayoutList',
    showInNavigation: schema.showInNavigation ?? true,
  };
}

function tryParseJsonSchemaDocument(trimmed: string): Record<string, unknown> | null {
  try {
    let parsed: unknown = JSON.parse(extractJson(trimmed) ?? trimmed);
    if (Array.isArray(parsed)) {
      if (parsed.length === 0) return null;
      parsed = parsed[0];
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function tryParseGenoraSchemaDocument(trimmed: string): FormSchema | null {
  const dsl = extractGenoraFormSchemaDslFromText(trimmed);
  if (!dsl) return null;
  const parsed = importSchemaFromGenora(dsl);
  if (!parsed.ok || !parsed.data) return null;
  return parsed.data;
}

function finalizeSchemaDocument(
  parsed: Record<string, unknown>,
  expectedSchemaId: string,
): ParseSchemaFromAiResponseResult {
  const withId = applyAiSchemaDefaults(
    sanitizeSchemaFromAi({ ...parsed, id: expectedSchemaId }) as FormSchema,
  );
  const validation = validateSchema(withId);
  if (!validation.valid) {
    return {
      ok: false,
      error: Object.values(formatSchemaValidationErrors(validation.errors)).join('; '),
    };
  }
  return { ok: true, data: withId };
}

function finalizeGenoraSchemaDocument(
  schema: FormSchema,
  expectedSchemaId: string,
): ParseSchemaFromAiResponseResult {
  return finalizeSchemaDocument(
    { ...schema, id: expectedSchemaId } as unknown as Record<string, unknown>,
    expectedSchemaId,
  );
}

/**
 * Parse AI app-builder output as JSON or Genora DSL (```genora-form``` fence).
 */
export function parseSchemaFromAiResponse(
  response: string,
  expectedSchemaId: string,
  options?: {
    originalSchema?: FormSchema;
    changeInstructions?: string;
  },
): ParseSchemaFromAiResponseResult {
  const trimmed = response.trim();
  if (!trimmed) {
    return { ok: false, error: 'AI response is empty.' };
  }

  const jsonDoc = tryParseJsonSchemaDocument(trimmed);
  if (jsonDoc) {
    const baseResult = finalizeSchemaDocument(jsonDoc, expectedSchemaId);
    if (!baseResult.ok || !options?.originalSchema) {
      return baseResult;
    }
    const merged = mergeConservativeSchemaAiEdit(
      options.originalSchema,
      baseResult.data,
      options.changeInstructions ?? '',
    );
    return finalizeSchemaDocument(merged as unknown as Record<string, unknown>, expectedSchemaId);
  }

  const genoraSchema = tryParseGenoraSchemaDocument(trimmed);
  if (!genoraSchema) {
    return {
      ok: false,
      error: 'AI response is not valid JSON or Genora form-schema DSL.',
    };
  }

  const baseResult = finalizeGenoraSchemaDocument(genoraSchema, expectedSchemaId);
  if (!baseResult.ok || !options?.originalSchema) {
    return baseResult;
  }

  const merged = mergeConservativeSchemaAiEdit(
    options.originalSchema,
    baseResult.data,
    options.changeInstructions ?? '',
  );
  return finalizeSchemaDocument(merged as unknown as Record<string, unknown>, expectedSchemaId);
}

/** @deprecated Use parseSchemaFromAiResponse — accepts JSON and Genora DSL. */
export function parseSchemaJsonFromAiResponse(
  response: string,
  expectedSchemaId: string,
  options?: {
    originalSchema?: FormSchema;
    changeInstructions?: string;
  },
): ParseSchemaFromAiResponseResult {
  return parseSchemaFromAiResponse(response, expectedSchemaId, options);
}

function softFinalizeSchemaItem(doc: Record<string, unknown>, id: string): FormSchema {
  const finalized = finalizeSchemaDocument(doc, id);
  if (finalized.ok) return finalized.data;
  // Still surface a card for preview/annotations when validation is incomplete.
  return applyAiSchemaDefaults(sanitizeSchemaFromAi({ ...doc, id }) as FormSchema);
}

function softFinalizeGenoraSchema(schema: FormSchema): FormSchema {
  const finalized = finalizeGenoraSchemaDocument(schema, schema.id);
  if (finalized.ok) return finalized.data;
  return applyAiSchemaDefaults(
    sanitizeSchemaFromAi({ ...schema, id: schema.id }) as FormSchema,
  );
}

/** Normalize create-flow AI output into schema-like items for response cards / deploy. */
export function normalizeSchemaItemsFromAiResponse(response: string): FormSchema[] {
  const trimmed = response?.trim();
  if (!trimmed) return [];

  try {
    const parsed: unknown = JSON.parse(extractJson(trimmed) ?? trimmed);
    if (Array.isArray(parsed)) {
      return finalizeSchemaItemList(parsed);
    }
    if (parsed && typeof parsed === 'object') {
      return normalizeJsonSchemaItems(parsed as Record<string, unknown>);
    }
  } catch {
    // Not JSON — try Genora fences below.
  }

  const dslList = extractAllGenoraFormSchemaDslFromText(trimmed);
  if (dslList.length === 0) return [];

  const schemas: FormSchema[] = [];
  for (const dsl of dslList) {
    const parsed = importSchemaFromGenora(dsl);
    if (!parsed.ok || !parsed.data) continue;
    schemas.push(softFinalizeGenoraSchema(parsed.data));
  }
  return schemas;
}

function finalizeSchemaItemList(items: unknown[]): FormSchema[] {
  const schemas: FormSchema[] = [];
  for (const item of items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const doc = item as Record<string, unknown>;
    if (!looksLikeSchemaObject(doc)) continue;
    const id = String(doc.id ?? '').trim();
    if (!id) continue;
    schemas.push(softFinalizeSchemaItem(doc, id));
  }
  return schemas;
}

function normalizeJsonSchemaItems(parsed: Record<string, unknown>): FormSchema[] {
  const items: unknown[] = [];
  if (looksLikeSchemaObject(parsed)) {
    items.push(parsed);
  } else {
    for (const key of ['schemas', 'data', 'items', 'modules']) {
      const candidate: unknown = parsed[key];
      if (Array.isArray(candidate) && candidate.length > 0) {
        items.push(...candidate);
        break;
      }
    }
    if (items.length === 0) {
      const arrayValues = Object.values(parsed).filter(
        (value): value is unknown[] => Array.isArray(value),
      );
      const soleArray = arrayValues[0];
      if (arrayValues.length === 1 && soleArray && soleArray.length > 0) {
        items.push(...soleArray);
      }
    }
  }

  return finalizeSchemaItemList(items);
}

function looksLikeSchemaObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return Boolean(
    obj.id && (obj.singular_name || obj.plural_name || obj.fields || obj.sections),
  );
}

export function validateSchemaDocument(
  parsed: unknown,
  expectedSchemaId: string,
): ParseSchemaFromAiResponseResult {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Schema must be a JSON object.' };
  }
  return finalizeSchemaDocument(parsed as Record<string, unknown>, expectedSchemaId);
}
