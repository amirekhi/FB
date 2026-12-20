/** Global rating checklist group (criteria load from parent schema ratingGroup). */
export const RATING_CHECKLIST_GROUP_ID = '01KRATINGCHECKLISTGRP000001';

/** Canonical checklistGroupType code (legacy / string stores). */
export const CHECKLIST_GROUP_TYPE_RATING = 'rating';

/**
 * Parameter-item id for Checklist Group Type → Rating
 * (`01KCHECKLISTTYPESGRP00001` / HAS_PARAMETER_ITEM).
 */
export const CHECKLIST_GROUP_TYPE_RATING_ITEM_ID = '01KMIG0Y6EWQEKGASCZGTZQJL5';

export const RATING_FORM_SCHEMA_ID = 'rating-form';

function collectCandidateTokens(raw: unknown): string[] {
  if (raw == null) return [];
  if (typeof raw === 'string' || typeof raw === 'number') {
    const token = String(raw).trim();
    return token ? [token] : [];
  }
  if (Array.isArray(raw)) {
    return raw.flatMap((entry) => collectCandidateTokens(entry));
  }
  if (typeof raw === 'object') {
    const record = raw as Record<string, unknown>;
    const tokens: string[] = [];
    for (const key of ['id', 'value', 'label', 'key', 'code'] as const) {
      const part = record[key];
      if (typeof part === 'string' || typeof part === 'number') {
        const token = String(part).trim();
        if (token) tokens.push(token);
      }
    }
    return tokens;
  }
  return [];
}

/** True when checklistGroupType refers to the Rating type (code or parameter-item id). */
export function isRatingChecklistGroupType(checklistGroupType: unknown): boolean {
  const tokens = collectCandidateTokens(checklistGroupType).map((t) => t.toLowerCase());
  if (tokens.length === 0) return false;
  const ratingTokens = new Set([
    CHECKLIST_GROUP_TYPE_RATING.toLowerCase(),
    CHECKLIST_GROUP_TYPE_RATING_ITEM_ID.toLowerCase(),
  ]);
  return tokens.some((token) => ratingTokens.has(token));
}

/** True when the referenced checklist group should load criteria from parent ratingGroup. */
export function isRatingChecklistGroup(params: {
  checklistGroupId?: unknown;
  checklistGroupType?: unknown;
}): boolean {
  const groupId = String(params.checklistGroupId ?? '').trim();
  if (groupId && groupId === RATING_CHECKLIST_GROUP_ID) return true;
  return isRatingChecklistGroupType(params.checklistGroupType);
}
