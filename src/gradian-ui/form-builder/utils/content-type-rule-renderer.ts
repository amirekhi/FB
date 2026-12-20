import type {
  ContentTypeRequiredWhen,
  ContentTypeRule,
  FormData,
  FormField,
  FormSchema,
  FormSection,
  FormWizard,
  ContentTypeRuleType,
  FormValidationIntent,
  SchemaContentType,
} from '@/gradian-ui/schema-manager/types/form-schema';

export type { FormValidationIntent };

/** Normalize requiredWhen; omit / unknown → always. */
export function normalizeContentTypeRequiredWhen(
  value: ContentTypeRequiredWhen | undefined,
): ContentTypeRequiredWhen {
  return value === 'sendOnly' ? 'sendOnly' : 'always';
}

/**
 * When OR-merging required flags across profiles, pick the stricter requiredWhen.
 * `always` wins over `sendOnly`. Pass `undefined` for a side that did not contribute `required: true`
 * (so it does not silently count as `always`).
 */
export function coalesceContentTypeRequiredWhen(
  a: ContentTypeRequiredWhen | undefined,
  b: ContentTypeRequiredWhen | undefined,
): ContentTypeRequiredWhen {
  if (a === undefined && b === undefined) return 'always';
  if (a === undefined) return normalizeContentTypeRequiredWhen(b);
  if (b === undefined) return normalizeContentTypeRequiredWhen(a);
  const na = normalizeContentTypeRequiredWhen(a);
  const nb = normalizeContentTypeRequiredWhen(b);
  if (na === 'always' || nb === 'always') return 'always';
  return 'sendOnly';
}
import { getDefaultContentTypeId } from '@/gradian-ui/form-builder/utils/content-type-active-from-rules';
import { getSystemSectionFields } from '@/gradian-ui/form-builder/configs/system-section-fields';

const DEFAULT_WIZARD_ID = '__default__';

/** Sorted wizards, or a single synthetic step when the schema has no wizards. */
export function getEffectiveWizards(schema: FormSchema): FormWizard[] {
  const list =
    schema.wizards && schema.wizards.length > 0
      ? [...schema.wizards].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      : [{ id: DEFAULT_WIZARD_ID, title: [{ en: 'Form' }], order: 0 }];
  return list as FormWizard[];
}

export function getEffectiveWizardIdForSection(schema: FormSchema, section: FormSection): string {
  const effectiveWizards = getEffectiveWizards(schema);
  const firstWizardId = effectiveWizards[0]?.id ?? DEFAULT_WIZARD_ID;
  const wid = section.wizardId;
  if (wid && effectiveWizards.some((w) => w.id === wid)) {
    return wid;
  }
  return firstWizardId;
}

type FieldLike = Pick<FormField, 'id' | 'sectionId' | 'order'>;

/**
 * Monotonic rank for each field id following form layout: wizard order → section order (ties: first
 * occurrence in `schema.sections`) → field order (ties: index in `fieldsForLayout`).
 * Fields never reached (e.g. unknown section) are appended in `fieldsForLayout` order at the end.
 *
 * @param fieldsForLayout Field definitions used for section membership and tie-break index; pass
 * `schema.fields` when available, otherwise the same array you are sorting (e.g. subset from API).
 */
export function buildFieldSchemaLayoutRankMap(
  schema: FormSchema,
  fieldsForLayout: Pick<FormField, 'id' | 'sectionId' | 'order'>[],
): Map<string, number> {
  const rank = new Map<string, number>();
  let r = 0;
  const sections = schema.sections ?? [];
  const fieldsList = fieldsForLayout ?? [];

  const sectionFirstIndex = new Map<string, number>();
  sections.forEach((s, i) => {
    if (!sectionFirstIndex.has(s.id)) sectionFirstIndex.set(s.id, i);
  });

  const effectiveWizards = getEffectiveWizards(schema);
  const sectionsByWizard = new Map<string, FormSection[]>();
  for (const sec of sections) {
    const wid = getEffectiveWizardIdForSection(schema, sec);
    const list = sectionsByWizard.get(wid) ?? [];
    list.push(sec);
    sectionsByWizard.set(wid, list);
  }

  for (const wiz of effectiveWizards) {
    const wizSections = sectionsByWizard.get(wiz.id) ?? [];
    wizSections.sort((a, b) => {
      const ao = a.order ?? 0;
      const bo = b.order ?? 0;
      if (ao !== bo) return ao - bo;
      return (sectionFirstIndex.get(a.id) ?? 0) - (sectionFirstIndex.get(b.id) ?? 0);
    });
    for (const sec of wizSections) {
      const secFields = fieldsList
        .map((f, idx) => ({ f, idx }))
        .filter(({ f }) => f?.sectionId === sec.id);
      secFields.sort((a, b) => {
        const ao = a.f.order ?? 999;
        const bo = b.f.order ?? 999;
        if (ao !== bo) return ao - bo;
        return a.idx - b.idx;
      });
      for (const { f } of secFields) {
        if (f?.id && !rank.has(f.id)) rank.set(f.id, r++);
      }
    }
  }

  for (let idx = 0; idx < fieldsList.length; idx++) {
    const f = fieldsList[idx];
    if (f?.id && !rank.has(f.id)) rank.set(f.id, r++);
  }

  return rank;
}

/**
 * Sort fields like the form UI: wizard → section → field, using explicit `order` when set and
 * otherwise preserving definition order in `schema.sections` / schema field list (not A–Z by id).
 */
export function sortFieldsByWizardSectionColumnOrder<T extends FieldLike>(schema: FormSchema, fields: T[]): T[] {
  const layoutSource: FieldLike[] =
    schema.fields && schema.fields.length > 0 ? schema.fields : fields;
  const rankMap = buildFieldSchemaLayoutRankMap(schema, layoutSource);
  return [...fields].sort((a, b) => {
    const ra = rankMap.get(a.id);
    const rb = rankMap.get(b.id);
    if (ra !== undefined && rb !== undefined && ra !== rb) return ra - rb;
    if (ra !== undefined && rb === undefined) return -1;
    if (ra === undefined && rb !== undefined) return 1;
    return String(a.id).localeCompare(String(b.id));
  });
}

export function findRule(
  rules: ContentTypeRule[],
  objectType: ContentTypeRule['objectType'],
  objectId: string,
): ContentTypeRule | undefined {
  return rules.find((r) => r.objectType === objectType && r.objectId === objectId);
}

/**
 * Strictness rank for merging **one field/section/wizard** across **multiple satisfied content types**.
 * Higher number wins. Matches product order:
 * `hidden` > `read-only` > `editable` + `required: true` > `editable` (optional).
 *
 * (`required` here is the `editable` row with `required: true`, not a separate `ruleType`.)
 */
const RULE_MERGE_RANK = {
  hidden: 4,
  'read-only': 3,
  editableRequired: 2,
  editable: 1,
} as const;

function contentTypeRuleMergeRank(rule: ContentTypeRule): number {
  if (rule.ruleType === 'hidden') return RULE_MERGE_RANK.hidden;
  if (rule.ruleType === 'read-only') return RULE_MERGE_RANK['read-only'];
  if (rule.ruleType === 'editable') {
    return rule.required === true ? RULE_MERGE_RANK.editableRequired : RULE_MERGE_RANK.editable;
  }
  return RULE_MERGE_RANK.editable;
}

/** Hidden / read-only rules must not carry `required` on the merged row (no red * / validation). */
export function stripRequiredWhenRuleBlocksInput(rule: ContentTypeRule): ContentTypeRule {
  if (rule.ruleType === 'hidden' || rule.ruleType === 'read-only') {
    const { requiredWhen: _rw, ...rest } = rule;
    return { ...rest, required: false };
  }
  return rule;
}

/** Prefer `laterRule`’s `defaultValue`, else `earlierRule`’s (last content-type index wins when both set). */
function coalesceContentTypeRuleDefaultPreferLaterProfile(
  earlierRule: ContentTypeRule,
  laterRule: ContentTypeRule,
): unknown | undefined {
  if (!isUnsetContentTypeDefaultValue(laterRule.defaultValue)) return laterRule.defaultValue;
  if (!isUnsetContentTypeDefaultValue(earlierRule.defaultValue)) return earlierRule.defaultValue;
  return undefined;
}

/**
 * **Pair step** for folding **N content-type rule lists** into one merged list (see
 * {@link mergeContentTypeRulesAcrossProfiles}). Any number of profiles is merged as
 * `((rule₁ ⊕ rule₂) ⊕ rule₃) …` while preserving order: `next` is always from a profile **after**
 * everything already folded into `accumulated`.
 *
 * **Strictness (winner `ruleType` / required):** {@link RULE_MERGE_RANK} — hidden beats read-only beats
 * editable+required beats editable optional.
 *
 * **`defaultValue`:** if only one side sets it, the merged row keeps it. If both set it, the **later**
 * profile’s value wins. If the winning strictness row has no default, the merged row still inherits a
 * default from the losing side when present (so read-only can keep an editable-only default).
 */
export function mergeTwoContentTypeRules(
  accumulated: ContentTypeRule,
  next: ContentTypeRule,
): ContentTypeRule {
  const ra = contentTypeRuleMergeRank(accumulated);
  const rb = contentTypeRuleMergeRank(next);
  if (ra > rb) {
    const winner = stripRequiredWhenRuleBlocksInput({ ...accumulated });
    if (!isUnsetContentTypeDefaultValue(winner.defaultValue)) return winner;
    if (!isUnsetContentTypeDefaultValue(next.defaultValue)) {
      return { ...winner, defaultValue: cloneContentTypeDefaultValue(next.defaultValue) };
    }
    return winner;
  }
  if (rb > ra) {
    const winner = stripRequiredWhenRuleBlocksInput({ ...next });
    if (!isUnsetContentTypeDefaultValue(winner.defaultValue)) return winner;
    if (!isUnsetContentTypeDefaultValue(accumulated.defaultValue)) {
      return { ...winner, defaultValue: cloneContentTypeDefaultValue(accumulated.defaultValue) };
    }
    return winner;
  }

  if (accumulated.ruleType === 'editable' && next.ruleType === 'editable') {
    const coalescedDefault = coalesceContentTypeRuleDefaultPreferLaterProfile(accumulated, next);
    const required = Boolean(accumulated.required) || Boolean(next.required);
    const merged: ContentTypeRule = {
      ...accumulated,
      required,
      ...(coalescedDefault !== undefined ? { defaultValue: cloneContentTypeDefaultValue(coalescedDefault) } : {}),
    };
    if (required) {
      merged.requiredWhen = coalesceContentTypeRequiredWhen(
        accumulated.required === true
          ? normalizeContentTypeRequiredWhen(accumulated.requiredWhen)
          : undefined,
        next.required === true ? normalizeContentTypeRequiredWhen(next.requiredWhen) : undefined,
      );
    } else {
      delete merged.requiredWhen;
    }
    return stripRequiredWhenRuleBlocksInput(merged);
  }

  const coalescedDefault = coalesceContentTypeRuleDefaultPreferLaterProfile(accumulated, next);
  const tieBase =
    String(accumulated.objectId) <= String(next.objectId) ? { ...accumulated } : { ...next };
  return stripRequiredWhenRuleBlocksInput({
    ...tieBase,
    ...(coalescedDefault !== undefined ? { defaultValue: cloneContentTypeDefaultValue(coalescedDefault) } : {}),
  });
}

function ruleMergeKey(rule: ContentTypeRule): string {
  return `${rule.objectType}\u0000${rule.objectId}`;
}

/**
 * Merge **N** content-type `rules` arrays (one per satisfied profile, in merge order: default profile
 * first when present, then schema declaration order — see {@link orderContentTypeIdsForBaselineMerge}).
 *
 * For each `(objectType, objectId)` key, rules are **folded** with {@link mergeTwoContentTypeRules}:
 * the running value is `accumulated`, each new row from a later list is `next`, so strictness and
 * `defaultValue` follow the product rules for arbitrarily many profiles.
 */
export function mergeContentTypeRulesAcrossProfiles(ruleLists: ContentTypeRule[][]): ContentTypeRule[] {
  const map = new Map<string, ContentTypeRule>();
  for (const list of ruleLists) {
    if (!Array.isArray(list)) continue;
    for (const r of list) {
      if (!r || typeof r.objectId !== 'string') continue;
      const k = ruleMergeKey(r);
      const prev = map.get(k);
      map.set(k, prev ? mergeTwoContentTypeRules(prev, r) : stripRequiredWhenRuleBlocksInput({ ...r }));
    }
  }
  return [...map.values()];
}

/** Default profile first, then schema declaration order. */
export function orderContentTypeIdsForBaselineMerge(schema: Pick<FormSchema, 'contentTypes'>, ids: Set<string>): string[] {
  const list = Array.isArray(schema.contentTypes) ? schema.contentTypes : [];
  const baselineId = getDefaultContentTypeId(list);
  const ordered: string[] = [];
  if (baselineId && ids.has(baselineId)) ordered.push(baselineId);
  for (const ct of list) {
    const id = String(ct.id || '').trim();
    if (!id || !ids.has(id)) continue;
    if (id === baselineId) continue;
    ordered.push(id);
  }
  return ordered;
}

export interface FieldContentTypeDisplayState {
  hidden: boolean;
  readonly: boolean;
  required: boolean;
  /** When required, whether Save is blocked or only Send. Omitted means always. */
  requiredWhen?: ContentTypeRequiredWhen;
  ruleType: ContentTypeRuleType;
  /** True when a content-type rule layer set `required: true` (show * in editor preview chrome only). */
  showRuleRequiredInChrome?: boolean;
  /** Field rule override for picker/multiselect max items. */
  maxItems?: number;
}

/**
 * Wizard/section hidden omits the whole block. Otherwise ruleType coalesces field → section → wizard.
 * Required: wizard.required → section.required → field.required → schema.validation.required.
 * requiredWhen uses the same wizard → section → field precedence (from the winning required override layer).
 */
export function resolveFieldContentTypeDisplayState(params: {
  rules: ContentTypeRule[];
  field: FormField;
  section: FormSection;
  wizardId: string;
}): FieldContentTypeDisplayState {
  const { rules, field, section, wizardId } = params;
  const wRule = findRule(rules, 'wizard', wizardId);
  const sRule = findRule(rules, 'section', section.id);
  const fRule =
    findRule(rules, 'field', field.id) ||
    (field.name ? findRule(rules, 'field', field.name) : undefined);

  const wizardHidden = wRule?.ruleType === 'hidden';
  const sectionHidden = sRule?.ruleType === 'hidden';
  const sectionOrWizardHidden = wizardHidden || sectionHidden;

  const coalescedType: ContentTypeRuleType =
    (fRule?.ruleType as ContentTypeRuleType | undefined) ??
    (sRule?.ruleType as ContentTypeRuleType | undefined) ??
    (wRule?.ruleType as ContentTypeRuleType | undefined) ??
    'editable';

  const hidden = sectionOrWizardHidden || coalescedType === 'hidden';
  const readonly = !hidden && coalescedType === 'read-only';

  const schemaRequired = field.validation?.required ?? false;
  let ruleRequiredOverride: boolean | undefined;
  let ruleRequiredWhen: ContentTypeRequiredWhen | undefined;
  if (fRule && fRule.required !== undefined) {
    ruleRequiredOverride = fRule.required;
    ruleRequiredWhen = fRule.requiredWhen;
  } else if (sRule && sRule.required !== undefined) {
    ruleRequiredOverride = sRule.required;
    ruleRequiredWhen = sRule.requiredWhen;
  } else if (wRule && wRule.required !== undefined) {
    ruleRequiredOverride = wRule.required;
    ruleRequiredWhen = wRule.requiredWhen;
  }

  const requiredBase = ruleRequiredOverride !== undefined ? ruleRequiredOverride : schemaRequired;
  const required = hidden || readonly ? false : requiredBase;
  const showRuleRequiredInChrome = ruleRequiredOverride === true;
  const requiredWhen =
    required && ruleRequiredOverride === true
      ? normalizeContentTypeRequiredWhen(ruleRequiredWhen)
      : undefined;

  const maxItems =
    typeof fRule?.maxItems === 'number' && Number.isFinite(fRule.maxItems) && fRule.maxItems >= 0
      ? Math.floor(fRule.maxItems)
      : undefined;

  return {
    hidden,
    readonly,
    required,
    ...(requiredWhen ? { requiredWhen } : {}),
    ruleType: hidden ? 'hidden' : coalescedType,
    showRuleRequiredInChrome,
    ...(maxItems !== undefined ? { maxItems } : {}),
  };
}

export function isSectionHiddenByContentType(params: {
  rules: ContentTypeRule[];
  section: FormSection;
  wizardId: string;
}): boolean {
  const { rules, section, wizardId } = params;
  const wRule = findRule(rules, 'wizard', wizardId);
  const sRule = findRule(rules, 'section', section.id);
  return wRule?.ruleType === 'hidden' || sRule?.ruleType === 'hidden';
}

export function getRulesForContentType(
  schema: FormSchema,
  contentTypeId: string | null | undefined,
): ContentTypeRule[] {
  if (!contentTypeId || !Array.isArray(schema.contentTypes)) return [];
  const ct = schema.contentTypes.find((c) => c.id === contentTypeId);
  return ct?.rules && Array.isArray(ct.rules) ? ct.rules : [];
}

/** Maps schema objects that have their own rule row (for dashed-border chrome in content-type preview). */
export function buildContentTypeExplicitRuleFlags(
  schema: FormSchema,
  contentTypeId: string | null | undefined,
): {
  /** Includes schema field names and ids; also keeps unknown field-rule objectIds as-is. */
  fieldByFieldName: Record<string, boolean>;
  sectionById: Record<string, boolean>;
  wizardById: Record<string, boolean>;
} | undefined {
  if (!contentTypeId) return undefined;
  const rules = getRulesForContentType(schema, contentTypeId);
  if (rules.length === 0) return undefined;
  return buildContentTypeExplicitRuleFlagsFromRules(schema, rules);
}

/** Same as {@link buildContentTypeExplicitRuleFlags} but from an arbitrary merged rule list (simulate / merged preview). */
export function buildContentTypeExplicitRuleFlagsFromRules(
  schema: FormSchema,
  rules: ContentTypeRule[] | null | undefined,
): {
  fieldByFieldName: Record<string, boolean>;
  sectionById: Record<string, boolean>;
  wizardById: Record<string, boolean>;
} | undefined {
  if (!rules || rules.length === 0) return undefined;
  const fieldByFieldName: Record<string, boolean> = {};
  const sectionById: Record<string, boolean> = {};
  const wizardById: Record<string, boolean> = {};
  for (const r of rules) {
    if (r.objectType === 'field') {
      const f = schema.fields?.find((x) => x.id === r.objectId);
      if (f) {
        fieldByFieldName[f.name] = true;
        fieldByFieldName[f.id] = true;
      } else {
        // Keep non-schema field ids too (e.g. dynamic system-section fields).
        fieldByFieldName[r.objectId] = true;
      }
    } else if (r.objectType === 'section') {
      sectionById[r.objectId] = true;
    } else if (r.objectType === 'wizard') {
      wizardById[r.objectId] = true;
    }
  }
  return { fieldByFieldName, sectionById, wizardById };
}

export function buildContentTypeFieldUiMapFromRules(
  schema: FormSchema,
  rules: ContentTypeRule[],
): Record<string, FieldContentTypeDisplayState> {
  const fields = Array.isArray(schema.fields) ? schema.fields : [];
  const sections = Array.isArray(schema.sections) ? schema.sections : [];
  const map: Record<string, FieldContentTypeDisplayState> = {};

  for (const field of fields) {
    const section = sections.find((s) => s.id === field.sectionId);
    if (!section) continue;
    const wizardId = getEffectiveWizardIdForSection(schema, section);
    map[field.name] = resolveFieldContentTypeDisplayState({
      rules,
      field,
      section,
      wizardId,
    });
  }
  return map;
}

export function buildContentTypeSectionHiddenMapFromRules(
  schema: FormSchema,
  rules: ContentTypeRule[],
): Record<string, boolean> {
  const sections = Array.isArray(schema.sections) ? schema.sections : [];
  const out: Record<string, boolean> = {};
  for (const section of sections) {
    const wizardId = getEffectiveWizardIdForSection(schema, section);
    out[section.id] = isSectionHiddenByContentType({ rules, section, wizardId });
  }
  return out;
}

export function buildContentTypeFieldUiMap(
  schema: FormSchema,
  contentTypeId: string | null | undefined,
): Record<string, FieldContentTypeDisplayState> | undefined {
  if (!contentTypeId) return undefined;
  const rules = getRulesForContentType(schema, contentTypeId);
  if (rules.length === 0 && !schema.contentTypes?.some((c) => c.id === contentTypeId)) {
    return undefined;
  }
  return buildContentTypeFieldUiMapFromRules(schema, rules);
}

export function getEffectiveRequiredForFieldValidation(
  field: FormField,
  contentTypeFieldUi: Record<string, FieldContentTypeDisplayState> | undefined,
  intent: FormValidationIntent = 'save',
): boolean {
  if (field.inactive === true) {
    return false;
  }
  const fromMap = contentTypeFieldUi?.[field.name];
  if (fromMap) {
    if (!fromMap.required) return false;
    if (normalizeContentTypeRequiredWhen(fromMap.requiredWhen) === 'sendOnly' && intent === 'save') {
      return false;
    }
    return true;
  }
  return field.validation?.required ?? false;
}

/** Deep-clone a value stored on a content-type rule `defaultValue` (safe for JSON-like payloads). */
export function cloneContentTypeDefaultValue(value: unknown): unknown {
  if (value === undefined || value === null) {
    return value;
  }
  try {
    if (typeof structuredClone === 'function') {
      return structuredClone(value);
    }
  } catch {
    // fall through
  }
  try {
    return JSON.parse(JSON.stringify(value)) as unknown;
  } catch {
    return value;
  }
}

/**
 * Resolves dynamic system-section field ids/names for content-type default hydration / apply.
 * Uses current form values plus a boosted pass (`isForce`) so conditional system fields (e.g. force reason) participate when relevant.
 */
function collectSystemSectionFieldEntries(schema: FormSchema, values: FormData): Array<{ fieldId: string; fieldName: string }> {
  const map = new Map<string, { fieldId: string; fieldName: string }>();
  const addFrom = (configs: ReturnType<typeof getSystemSectionFields>, vals: FormData) => {
    for (const cfg of configs) {
      const f = cfg.getFieldConfig(schema, vals) as Partial<FormField>;
      const fieldId = String(f.id || '').trim();
      const fieldName = String(f.name || '').trim();
      if (!fieldId || !fieldName) continue;
      map.set(fieldId, { fieldId, fieldName });
    }
  };
  addFrom(getSystemSectionFields(schema, values), values);
  addFrom(getSystemSectionFields(schema, { ...values, isForce: true }), { ...values, isForce: true });
  return [...map.values()];
}

/** Initial form values from field-level content-type `defaultValue` rules (non-repeating fields only). */
export function buildInitialValuesFromContentTypeFieldDefaults(
  schema: FormSchema,
  contentTypeId: string | null | undefined,
): FormData {
  const out: FormData = {};
  if (!contentTypeId) return out;
  const rules = getRulesForContentType(schema, contentTypeId);
  const fields = Array.isArray(schema.fields) ? schema.fields : [];
  const sections = Array.isArray(schema.sections) ? schema.sections : [];
  for (const field of fields) {
    const sec = sections.find((s) => s.id === field.sectionId);
    if (sec?.isRepeatingSection) continue;
    const r = findRule(rules, 'field', field.id);
    if (r?.defaultValue !== undefined) {
      out[field.name] = cloneContentTypeDefaultValue(r.defaultValue);
    }
  }

  for (const { fieldId, fieldName } of collectSystemSectionFieldEntries(schema, out)) {
    const r = findRule(rules, 'field', fieldId);
    if (r?.defaultValue !== undefined) {
      out[fieldName] = cloneContentTypeDefaultValue(r.defaultValue);
    }
  }

  return out;
}

/**
 * Merge field-level content-type `defaultValue` rules from several profiles in order.
 * Later profiles only set a field when their default is non-empty (“last filled” wins; empty does not wipe earlier).
 */
export function buildMergedInitialValuesFromContentTypeFieldDefaults(
  schema: FormSchema,
  orderedContentTypeIds: string[],
): FormData {
  const out: FormData = {};
  for (const id of orderedContentTypeIds) {
    const layer = buildInitialValuesFromContentTypeFieldDefaults(schema, id);
    for (const [k, v] of Object.entries(layer)) {
      if (!isUnsetContentTypeDefaultValue(v)) {
        out[k] = v;
      }
    }
  }
  return out;
}

/** True when a content-type default should be treated as “no value” for merge / coalescing. */
export function isUnsetContentTypeDefaultValue(value: unknown): boolean {
  return value === undefined || value === null || value === '';
}

/**
 * True when an existing form value should be replaced by a content-type default during hydration.
 * Includes empty arrays so picker-style fields cleared to `[]` still receive read-only defaults.
 */
export function isEmptyForContentTypeDefaultOverlay(value: unknown): boolean {
  if (isUnsetContentTypeDefaultValue(value)) return true;
  return Array.isArray(value) && value.length === 0;
}

function isUnsetForContentTypeDefault(value: unknown): boolean {
  // Empty arrays are preview placeholders (e.g. repeating / key-value), not intentional defaults.
  // Treating them as unset prevents Apply from inventing field rules that override section access.
  return isEmptyForContentTypeDefaultOverlay(value);
}

/**
 * Access mode a new field-default rule should use when the field has no explicit rule yet.
 * Matches {@link resolveFieldContentTypeDisplayState}: section → wizard → editable.
 */
export function resolveInheritedContentTypeRuleTypeForNewFieldDefault(params: {
  rules: ContentTypeRule[];
  schema: FormSchema;
  section?: FormSection | null;
}): ContentTypeRuleType {
  const { rules, schema, section } = params;
  const sRule = section ? findRule(rules, 'section', section.id) : undefined;
  const wizardId = section ? getEffectiveWizardIdForSection(schema, section) : '';
  const wRule = wizardId ? findRule(rules, 'wizard', wizardId) : undefined;
  return (
    (sRule?.ruleType as ContentTypeRuleType | undefined) ??
    (wRule?.ruleType as ContentTypeRuleType | undefined) ??
    'editable'
  );
}

/**
 * Writes current flat field values into `defaultValue` on field rules for one content type.
 * Clears `defaultValue` when the form value is undefined, empty string, or empty array.
 * Repeating sections skipped.
 * New field rows inherit section/wizard access mode (never force `editable` over a read-only section).
 */
export function mergeFormValuesIntoContentTypeFieldDefaults(
  contentTypes: SchemaContentType[],
  contentTypeId: string,
  schema: FormSchema,
  formValues: FormData,
): SchemaContentType[] {
  const fields = Array.isArray(schema.fields) ? schema.fields : [];
  const sections = Array.isArray(schema.sections) ? schema.sections : [];

  return contentTypes.map((ct) => {
    if (ct.id !== contentTypeId) return ct;
    const rules = [...(ct.rules ?? [])];

    for (const field of fields) {
      const section = sections.find((s) => s.id === field.sectionId);
      if (!section || section.isRepeatingSection) continue;

      const raw = formValues[field.name];
      const ix = rules.findIndex((r) => r.objectType === 'field' && r.objectId === field.id);

      if (isUnsetForContentTypeDefault(raw)) {
        if (ix === -1) continue;
        const row = { ...rules[ix] } as ContentTypeRule;
        delete row.defaultValue;
        rules[ix] = row;
        continue;
      }

      const cloned = cloneContentTypeDefaultValue(raw);
      if (ix === -1) {
        rules.push({
          objectType: 'field',
          objectId: field.id,
          ruleType: resolveInheritedContentTypeRuleTypeForNewFieldDefault({
            rules,
            schema,
            section,
          }),
          defaultValue: cloned,
        });
      } else {
        rules[ix] = { ...rules[ix], defaultValue: cloned };
      }
    }

    const systemSection =
      sections.find((s) => s.id === 'system-section') ??
      ({ id: 'system-section', title: 'System', wizardId: '' } as FormSection);

    for (const { fieldId, fieldName } of collectSystemSectionFieldEntries(schema, formValues)) {
      const raw = formValues[fieldName];
      const ix = rules.findIndex((r) => r.objectType === 'field' && r.objectId === fieldId);

      if (isUnsetForContentTypeDefault(raw)) {
        if (ix === -1) continue;
        const row = { ...rules[ix] } as ContentTypeRule;
        delete row.defaultValue;
        rules[ix] = row;
        continue;
      }

      const cloned = cloneContentTypeDefaultValue(raw);
      if (ix === -1) {
        rules.push({
          objectType: 'field',
          objectId: fieldId,
          ruleType: resolveInheritedContentTypeRuleTypeForNewFieldDefault({
            rules,
            schema,
            section: systemSection,
          }),
          defaultValue: cloned,
        });
      } else {
        rules[ix] = { ...rules[ix], defaultValue: cloned };
      }
    }

    return { ...ct, rules };
  });
}
