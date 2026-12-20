import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';

/**
 * Map business-rule watch tokens to form state keys (`field.name`).
 */
export function resolveBusinessRuleWatchTokensToFormFieldNames(
  schema: FormSchema,
  rawTokens: Iterable<string>,
): Set<string> {
  const fields = Array.isArray(schema.fields) ? schema.fields : [];
  const nameById = new Map<string, string>();
  const names = new Set<string>();
  for (const f of fields) {
    const id = String((f as { id?: string }).id ?? '').trim();
    const name = String((f as { name?: string }).name ?? '').trim();
    if (name) names.add(name);
    if (id && name) nameById.set(id, name);
  }
  const out = new Set<string>();
  for (const t0 of rawTokens) {
    const t = String(t0 ?? '').trim();
    if (!t) continue;
    if (names.has(t)) {
      out.add(t);
      continue;
    }
    const fromId = nameById.get(t);
    if (fromId) {
      out.add(fromId);
      continue;
    }
    if (t === 'system-entity-type') {
      out.add('entityType');
      continue;
    }
    if (t === 'system-entity-code') {
      out.add('entityCode');
      continue;
    }
    if (t === 'system-status') {
      out.add('status');
      continue;
    }
    const dot = t.lastIndexOf('.');
    if (dot >= 0) {
      const suffix = t.slice(dot + 1).trim();
      if (suffix && names.has(suffix)) {
        out.add(suffix);
        continue;
      }
    }
  }
  return out;
}

export type SerializeWatchedFormValuesOptions = {
  schemaHasGatedContentTypes: boolean;
  hasExplicitActiveContentType: boolean;
  businessRulesReady: boolean;
  /**
   * When true, still serialize watched fields even with an explicit active content type
   * (flow activity + BR merge must re-evaluate as watched values change).
   */
  forceWatchSerialization?: boolean;
};

/**
 * Collapse picker/select option objects to stable ids so label/icon hydration
 * does not invalidate flow+BR merge (task-inbox Send thrash → sibling clears).
 */
export function stabilizeWatchedFormValueForSerialization(value: unknown): unknown {
  if (value == null) return value;
  if (Array.isArray(value)) {
    return value.map((entry) => stabilizeWatchedFormValueForSerialization(entry));
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const id = record.id ?? record.value ?? record.businessId;
    if (id != null && String(id).trim() !== '') {
      return String(id);
    }
  }
  return value;
}

/**
 * Stable serialization key for watched form fields — never serializes the full form.
 */
export function serializeWatchedFormValues(
  watchedFieldSet: Set<string>,
  values: Record<string, unknown> | null | undefined,
  options: SerializeWatchedFormValuesOptions,
): string {
  if (!options.schemaHasGatedContentTypes) {
    return '';
  }
  // Explicit single-profile preview skips live BR watch — unless flow merge forces it.
  if (options.hasExplicitActiveContentType && !options.forceWatchSerialization) {
    return '';
  }
  if (watchedFieldSet.size === 0) {
    return '';
  }
  const sorted = [...watchedFieldSet].sort();
  return JSON.stringify(
    sorted.map((f) => [f, stabilizeWatchedFormValueForSerialization(values?.[f])]),
  );
}
