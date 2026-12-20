import type { FormSchema, SchemaContentType } from '@/gradian-ui/schema-manager/types/form-schema';
import type { BusinessRule } from '@/domains/business-rule-engine/types';
import { evaluateRule } from '@/domains/business-rule-engine/utils/rule-evaluator';

/** Resolved default profile id for fallback ordering / baseline merge. */
export function getDefaultContentTypeId(contentTypes: SchemaContentType[] | undefined): string | null {
  const list = Array.isArray(contentTypes) ? contentTypes : [];
  const def = list.find((c) => c.isDefault === true || (c as { isDefault?: unknown }).isDefault === 'true');
  if (def?.id) return String(def.id).trim() || null;
  const first = list[0]?.id;
  return first ? String(first).trim() || null : null;
}

/**
 * First content type in **schema declaration order** whose every linked business rule passes (AND).
 * If none match, returns the default content type id (or first).
 *
 * Note: the runtime entity form (`SchemaFormWrapper`) merges **all** satisfied profiles with
 * priority hidden > read-only > editable+required > editable via
 * `buildMergedBusinessRuleContentTypePreview` in `content-type-business-rule-merge-preview.ts`.
 * This helper remains for callers that need a single “primary” id in **schema declaration order**
 * (first satisfied gated profile), not the merged rule set.
 */
export function resolveActiveContentTypeIdFromBusinessRules(
  schema: Pick<FormSchema, 'contentTypes'>,
  formValues: Record<string, unknown>,
  rulesById: Map<string, BusinessRule>,
): string | null {
  const list = Array.isArray(schema.contentTypes) ? schema.contentTypes : [];
  if (list.length === 0) return null;

  for (const ct of list) {
    const ids = ct.businessRuleIds?.filter((x) => typeof x === 'string' && x.trim().length > 0) ?? [];
    if (ids.length === 0) continue;

    let allPass = true;
    for (const rid of ids) {
      const rule = rulesById.get(rid.trim());
      if (!rule) {
        allPass = false;
        break;
      }
      if (!evaluateRule(rule, formValues as Record<string, any>)) {
        allPass = false;
        break;
      }
    }
    if (allPass) {
      return ct.id;
    }
  }

  return getDefaultContentTypeId(list);
}

export function schemaHasRuleGatedContentTypes(schema: Pick<FormSchema, 'contentTypes'>): boolean {
  const list = schema.contentTypes;
  if (!Array.isArray(list)) return false;
  return list.some((ct) => (ct.businessRuleIds?.length ?? 0) > 0);
}
