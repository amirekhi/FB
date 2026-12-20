import type { BusinessRule } from '@/domains/business-rule-engine/types';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import type { FieldContentTypeDisplayState } from '@/gradian-ui/form-builder/utils/content-type-rule-renderer';
import { getDefaultContentTypeId } from '@/gradian-ui/form-builder/utils/content-type-active-from-rules';
import {
  buildFlowActivityWithUsersAndBusinessRulesMergedPreview,
  buildRoleMatchedOrDefaultContentTypePreview,
  type MergedBusinessRuleContentTypePreview,
} from '@/gradian-ui/form-builder/utils/content-type-business-rule-merge-preview';
import {
  buildContentTypeFieldUiMap,
  buildContentTypeSectionHiddenMapFromRules,
  getRulesForContentType,
} from '@/gradian-ui/form-builder/utils/content-type-rule-renderer';

export type ResolveRecordContentTypeViewOverlaysParams = {
  schema: FormSchema | null | undefined;
  values?: Record<string, unknown> | null;
  flowDrivenContentType?: boolean;
  activeContentTypeId?: string | null;
  viewerRoleIds?: Iterable<string>;
  rulesById?: Map<string, BusinessRule>;
  /**
   * When false, returns default-CT overlays only (avoids flashing hidden fields
   * while roles / business rules are still loading).
   */
  ready?: boolean;
  enabled?: boolean;
};

export type ResolvedRecordContentTypeViewOverlays = {
  fieldUi: Record<string, FieldContentTypeDisplayState> | undefined;
  sectionHidden: Record<string, boolean> | undefined;
  activeContentTypeIds: string[];
  preview: MergedBusinessRuleContentTypePreview | null;
};

function buildDefaultPreview(schema: FormSchema): MergedBusinessRuleContentTypePreview | null {
  const defaultId = getDefaultContentTypeId(schema.contentTypes);
  if (!defaultId) return null;
  const rules = getRulesForContentType(schema, defaultId);
  return {
    activeContentTypeIds: [defaultId],
    mergedRules: rules,
    fieldUi: buildContentTypeFieldUiMap(schema, defaultId) ?? {},
    sectionHidden: buildContentTypeSectionHiddenMapFromRules(schema, rules),
  };
}

/**
 * Pure resolver for record view / print content-type visibility overlays.
 * Shared by the React hook so detail and print stay identical and unit-testable.
 */
export function resolveRecordContentTypeViewOverlays(
  params: ResolveRecordContentTypeViewOverlaysParams,
): ResolvedRecordContentTypeViewOverlays {
  const {
    schema,
    values = null,
    flowDrivenContentType = false,
    activeContentTypeId = null,
    viewerRoleIds = [],
    rulesById = new Map(),
    ready = true,
    enabled = true,
  } = params;

  const hasContentTypes = Boolean(
    schema && Array.isArray(schema.contentTypes) && schema.contentTypes.length > 0,
  );
  if (!enabled || !hasContentTypes || !schema) {
    return {
      fieldUi: undefined,
      sectionHidden: undefined,
      activeContentTypeIds: [],
      preview: null,
    };
  }

  const formValues =
    values && typeof values === 'object' ? (values as Record<string, unknown>) : {};

  let preview: MergedBusinessRuleContentTypePreview | null = null;

  if (!ready) {
    preview = buildDefaultPreview(schema);
  } else {
    const flowMerge =
      Boolean(flowDrivenContentType) && String(activeContentTypeId || '').trim().length > 0;
    if (flowMerge) {
      preview = buildFlowActivityWithUsersAndBusinessRulesMergedPreview(
        schema,
        formValues,
        rulesById,
        String(activeContentTypeId).trim(),
        viewerRoleIds,
      );
    } else {
      preview = buildRoleMatchedOrDefaultContentTypePreview(
        schema,
        formValues,
        rulesById,
        viewerRoleIds,
      );
    }
  }

  return {
    fieldUi: preview?.fieldUi,
    sectionHidden: preview?.sectionHidden,
    activeContentTypeIds: preview?.activeContentTypeIds ?? [],
    preview,
  };
}
