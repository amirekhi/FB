import type { BusinessRule } from '@/domains/business-rule-engine/types';
import { evaluateRule } from '@/domains/business-rule-engine/utils/rule-evaluator';
import type {
  ContentTypeRule,
  ContentTypeRuleType,
  FormSchema,
  SchemaContentType,
} from '@/gradian-ui/schema-manager/types/form-schema';
import {
  getDefaultContentTypeId,
  schemaHasRuleGatedContentTypes,
} from '@/gradian-ui/form-builder/utils/content-type-active-from-rules';
import {
  buildContentTypeFieldUiMapFromRules,
  buildContentTypeSectionHiddenMapFromRules,
  findRule,
  getEffectiveWizards,
  getRulesForContentType,
  mergeContentTypeRulesAcrossProfiles,
  orderContentTypeIdsForBaselineMerge,
} from '@/gradian-ui/form-builder/utils/content-type-rule-renderer';
import type { FieldContentTypeDisplayState } from '@/gradian-ui/form-builder/utils/content-type-rule-renderer';

/** Maps passed into SchemaFormWrapper for merged profile previews (no dashed “explicit rule” chrome). */
export type ContentTypeMergedPreviewMaps = {
  fieldUi: Record<string, FieldContentTypeDisplayState>;
  sectionHidden: Record<string, boolean>;
  wizardHints?: Record<
    string,
    {
      hidden: boolean;
      hasExplicitRule: boolean;
      ruleType?: ContentTypeRuleType;
      ruleRequired?: boolean;
    }
  >;
};

export type MergedBusinessRuleContentTypePreview = ContentTypeMergedPreviewMaps & {
  /** Profiles whose linked business rules all pass, plus baseline default when it has no gates. */
  activeContentTypeIds: string[];
  mergedRules: ContentTypeRule[];
};

function isContentTypeSatisfiedByBusinessRules(
  ct: SchemaContentType,
  rulesById: Map<string, BusinessRule>,
  formValues: Record<string, unknown>,
): boolean {
  const ids =
    ct.businessRuleIds?.filter((x) => typeof x === 'string' && String(x).trim().length > 0).map((x) => String(x).trim()) ??
    [];
  if (ids.length === 0) return false;
  for (const rid of ids) {
    const rule = rulesById.get(rid);
    if (!rule || !evaluateRule(rule, formValues as Record<string, any>)) {
      return false;
    }
  }
  return true;
}

/**
 * Profiles active for merge:
 * - Default profile when it has no linked business rules (baseline).
 * - Every profile whose linked business rules all evaluate true (multiple allowed).
 */
export function resolveMergedBusinessRuleSatisfiedContentTypeIds(
  schema: Pick<FormSchema, 'contentTypes'>,
  formValues: Record<string, unknown>,
  rulesById: Map<string, BusinessRule>,
): string[] {
  const list = Array.isArray(schema.contentTypes) ? schema.contentTypes : [];
  if (list.length === 0) return [];

  const baselineId = getDefaultContentTypeId(list);
  const active = new Set<string>();

  for (const ct of list) {
    const id = String(ct.id || '').trim();
    if (!id) continue;
    const brIds =
      ct.businessRuleIds?.filter((x) => typeof x === 'string' && String(x).trim().length > 0).map((x) =>
        String(x).trim(),
      ) ?? [];
    if (brIds.length === 0) {
      if (baselineId && id === baselineId) active.add(id);
      continue;
    }
    if (isContentTypeSatisfiedByBusinessRules(ct, rulesById, formValues)) {
      active.add(id);
    }
  }

  return orderContentTypeIdsForBaselineMerge(schema, active);
}

function buildWizardHintsNoExplicitChrome(
  schema: FormSchema,
  rules: ContentTypeRule[],
): Record<
  string,
  { hidden: boolean; hasExplicitRule: boolean; ruleType?: ContentTypeRuleType; ruleRequired?: boolean }
> | undefined {
  const wizards = getEffectiveWizards(schema);
  const out: Record<
    string,
    { hidden: boolean; hasExplicitRule: boolean; ruleType?: ContentTypeRuleType; ruleRequired?: boolean }
  > = {};
  for (const w of wizards) {
    const r = findRule(rules, 'wizard', w.id);
    out[w.id] = {
      hidden: r?.ruleType === 'hidden',
      /** When `contentTypeEditorChrome` is on, dashed border matches single-profile preview. */
      hasExplicitRule: Boolean(r),
      ruleType: r?.ruleType,
      ruleRequired: r?.required === true,
    };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Builds merged visibility / readonly / required maps from every satisfied profile,
 * merging overlapping rules with priority: hidden > read-only > editable+required > editable.
 */
export function buildMergedBusinessRuleContentTypePreview(
  schema: FormSchema,
  formValues: Record<string, unknown>,
  rulesById: Map<string, BusinessRule>,
): MergedBusinessRuleContentTypePreview {
  const list = Array.isArray(schema.contentTypes) ? schema.contentTypes : [];
  let activeContentTypeIds = resolveMergedBusinessRuleSatisfiedContentTypeIds(schema, formValues, rulesById);
  if (activeContentTypeIds.length === 0) {
    const fb = getDefaultContentTypeId(list);
    activeContentTypeIds = fb ? [fb] : [];
  }
  const ruleLists = activeContentTypeIds.map((id) => getRulesForContentType(schema, id));
  const mergedRules = mergeContentTypeRulesAcrossProfiles(ruleLists);

  const fieldUi = buildContentTypeFieldUiMapFromRules(schema, mergedRules);
  const sectionHidden = buildContentTypeSectionHiddenMapFromRules(schema, mergedRules);
  const wizardHints = buildWizardHintsNoExplicitChrome(schema, mergedRules);

  return {
    activeContentTypeIds,
    mergedRules,
    fieldUi,
    sectionHidden,
    wizardHints,
  };
}

/**
 * Ordered content-type ids used to hydrate field defaults (create form, repeating “add item”, etc.).
 * Matches simulate: baseline first when BR merge is not ready; when ready, all satisfied profiles in merge order.
 */
export function resolveOrderedContentTypeIdsForFieldDefaults(params: {
  schema: FormSchema;
  formValues: Record<string, unknown>;
  rulesById: Map<string, BusinessRule>;
  /** Same flag as SchemaFormWrapper: when false, only the default profile supplies defaults. */
  autoSwitchContentTypeByBusinessRules: boolean;
  /** When set, only this profile’s rules apply (content-type editor preview). */
  activeContentTypeId?: string | null;
  /** When true, treat rules map as ready (explicit CT path skips async BR load). */
  businessRulesReady: boolean;
}): string[] {
  const {
    schema,
    formValues,
    rulesById,
    autoSwitchContentTypeByBusinessRules,
    activeContentTypeId,
    businessRulesReady,
  } = params;

  const explicit =
    activeContentTypeId != null && String(activeContentTypeId).trim() !== ''
      ? String(activeContentTypeId).trim()
      : '';
  if (explicit) {
    return [explicit];
  }

  const list = Array.isArray(schema.contentTypes) ? schema.contentTypes : [];
  if (list.length === 0) {
    return [];
  }

  const useBrMerge =
    schemaHasRuleGatedContentTypes(schema) && autoSwitchContentTypeByBusinessRules !== false;

  if (!useBrMerge || !businessRulesReady) {
    const bid = getDefaultContentTypeId(list);
    return bid ? [bid] : [];
  }

  let ids = resolveMergedBusinessRuleSatisfiedContentTypeIds(schema, formValues, rulesById);
  if (ids.length === 0) {
    const fb = getDefaultContentTypeId(list);
    ids = fb ? [fb] : [];
  }
  return ids;
}

/**
 * True when the content type applies to the given CRM user-role ids:
 * `accessToAllOrganization`, or any linked `userRoles` id intersects `roleIds`.
 */
export function contentTypeAppliesToUserRoles(
  ct: Pick<SchemaContentType, 'userRoles' | 'accessToAllOrganization'>,
  roleIds: Iterable<string>,
): boolean {
  if (ct.accessToAllOrganization === true) return true;
  const roleSet = roleIds instanceof Set ? roleIds : new Set(
    [...roleIds].map((id) => String(id || '').trim()).filter(Boolean),
  );
  if (roleSet.size === 0) return false;
  const linked = Array.isArray(ct.userRoles) ? ct.userRoles : [];
  for (const role of linked) {
    const id = typeof role?.id === 'string' ? role.id.trim() : '';
    if (id && roleSet.has(id)) return true;
  }
  return false;
}

/**
 * Schema content-type ids whose role access matches the viewer role set (ordered for merge).
 * When `roleIds` is empty, still includes `accessToAllOrganization` profiles (caller must
 * omit role matching entirely when roles are not ready yet).
 */
export function resolveRoleMatchedContentTypeIds(
  schema: Pick<FormSchema, 'contentTypes'>,
  roleIds: Iterable<string>,
): string[] {
  const list = Array.isArray(schema.contentTypes) ? schema.contentTypes : [];
  if (list.length === 0) return [];

  const roleSet = roleIds instanceof Set ? roleIds : new Set(
    [...roleIds].map((id) => String(id || '').trim()).filter(Boolean),
  );
  const matched = new Set<string>();
  for (const ct of list) {
    const id = String(ct.id || '').trim();
    if (!id) continue;
    if (contentTypeAppliesToUserRoles(ct, roleSet)) matched.add(id);
  }
  return orderContentTypeIdsForBaselineMerge(schema, matched);
}

/**
 * Role-matched profiles for **flow activity** merge: only explicit `userRoles`
 * intersection. Org-wide (`accessToAllOrganization`) defaults must not override
 * the open-task content type (e.g. Requester RO beating QA Responsible editable).
 */
export function resolveExplicitRoleMatchedContentTypeIds(
  schema: Pick<FormSchema, 'contentTypes'>,
  roleIds: Iterable<string>,
): string[] {
  const list = Array.isArray(schema.contentTypes) ? schema.contentTypes : [];
  if (list.length === 0) return [];

  const roleSet = roleIds instanceof Set ? roleIds : new Set(
    [...roleIds].map((id) => String(id || '').trim()).filter(Boolean),
  );
  if (roleSet.size === 0) return [];

  const matched = new Set<string>();
  for (const ct of list) {
    const id = String(ct.id || '').trim();
    if (!id) continue;
    const linked = Array.isArray(ct.userRoles) ? ct.userRoles : [];
    for (const role of linked) {
      const roleId = typeof role?.id === 'string' ? role.id.trim() : '';
      if (roleId && roleSet.has(roleId)) {
        matched.add(id);
        break;
      }
    }
  }
  return orderContentTypeIdsForBaselineMerge(schema, matched);
}

/**
 * Record view / print (non-flow): merge role-matched content-type profiles.
 * Prefer **explicit** `userRoles` matches (same as flow) so org-wide defaults cannot
 * stricter-win and hide fields a role profile intentionally opens.
 * If no explicit role match, use all-org / role-matched profiles; otherwise default CT.
 * BR-gated profiles are included only when their business rules pass.
 */
export function buildRoleMatchedOrDefaultContentTypePreview(
  schema: FormSchema,
  formValues: Record<string, unknown>,
  rulesById: Map<string, BusinessRule>,
  viewerRoleIds: Iterable<string>,
): MergedBusinessRuleContentTypePreview {
  const list = Array.isArray(schema.contentTypes) ? schema.contentTypes : [];
  const explicitIds = resolveExplicitRoleMatchedContentTypeIds(schema, viewerRoleIds);
  const roleMatchedIds =
    explicitIds.length > 0
      ? explicitIds
      : resolveRoleMatchedContentTypeIds(schema, viewerRoleIds);
  const included = new Set<string>();

  for (const id of roleMatchedIds) {
    const ct = list.find((c) => String(c.id || '').trim() === id);
    if (!ct) continue;
    const brIds =
      ct.businessRuleIds
        ?.filter((x) => typeof x === 'string' && String(x).trim().length > 0)
        .map((x) => String(x).trim()) ?? [];
    if (brIds.length === 0 || isContentTypeSatisfiedByBusinessRules(ct, rulesById, formValues)) {
      included.add(id);
    }
  }

  let profileIds = orderContentTypeIdsForBaselineMerge(schema, included);
  if (profileIds.length === 0) {
    const fb = getDefaultContentTypeId(list);
    profileIds = fb ? [fb] : [];
  }

  const ruleLists = profileIds.map((id) => getRulesForContentType(schema, id));
  const mergedRules = mergeContentTypeRulesAcrossProfiles(ruleLists);
  const fieldUi = buildContentTypeFieldUiMapFromRules(schema, mergedRules);
  const sectionHidden = buildContentTypeSectionHiddenMapFromRules(schema, mergedRules);
  const wizardHints = buildWizardHintsNoExplicitChrome(schema, mergedRules);

  return {
    activeContentTypeIds: profileIds,
    mergedRules,
    fieldUi,
    sectionHidden,
    wizardHints,
  };
}

/**
 * Merges flow activity CT + business-rule-gated CTs + explicit role-matched CTs.
 * The open-task (live node) content type is authoritative: ungated schema-default /
 * `accessToAllOrganization` profiles are not merged in (they would stricter-win and
 * lock fields the activity CT intentionally opens).
 * Pass `viewerRoleIds: null` to skip role matching (e.g. roles still loading).
 */
export function buildFlowActivityWithUsersAndBusinessRulesMergedPreview(
  schema: FormSchema,
  formValues: Record<string, unknown>,
  rulesById: Map<string, BusinessRule>,
  flowActivityContentTypeId: string,
  viewerRoleIds: Iterable<string> | null = null,
): MergedBusinessRuleContentTypePreview {
  const flowCtId = String(flowActivityContentTypeId || '').trim();
  const brPreview = buildMergedBusinessRuleContentTypePreview(schema, formValues, rulesById);
  const baselineId = getDefaultContentTypeId(schema.contentTypes);
  // BR preview always includes the ungated default baseline — drop it unless it is the flow CT.
  const brIdsForFlow = brPreview.activeContentTypeIds.filter(
    (id) => id === flowCtId || !baselineId || id !== baselineId,
  );
  const roleMatchedIds =
    viewerRoleIds == null
      ? []
      : resolveExplicitRoleMatchedContentTypeIds(schema, viewerRoleIds);
  const profileIds = orderContentTypeIdsForBaselineMerge(
    schema,
    new Set([flowCtId, ...brIdsForFlow, ...roleMatchedIds].filter(Boolean)),
  );
  const ruleLists = profileIds.map((id) => getRulesForContentType(schema, id));
  const mergedRules = mergeContentTypeRulesAcrossProfiles(ruleLists);
  const fieldUi = buildContentTypeFieldUiMapFromRules(schema, mergedRules);
  const sectionHidden = buildContentTypeSectionHiddenMapFromRules(schema, mergedRules);
  const wizardHints = buildWizardHintsNoExplicitChrome(schema, mergedRules);

  return {
    activeContentTypeIds: profileIds,
    mergedRules,
    fieldUi,
    sectionHidden,
    wizardHints,
  };
}

/**
 * Merges a flow activity content-type profile with all business-rule-satisfied profiles.
 * Stricter field rules win: hidden > read-only > editable+required > editable.
 */
export function buildFlowActivityWithBusinessRulesMergedPreview(
  schema: FormSchema,
  formValues: Record<string, unknown>,
  rulesById: Map<string, BusinessRule>,
  flowActivityContentTypeId: string,
): MergedBusinessRuleContentTypePreview {
  return buildFlowActivityWithUsersAndBusinessRulesMergedPreview(
    schema,
    formValues,
    rulesById,
    flowActivityContentTypeId,
    null,
  );
}
