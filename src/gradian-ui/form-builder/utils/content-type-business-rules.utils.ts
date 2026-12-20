/**
 * Helpers shared by `/api/data/business-rules?schemaId=…` and the schema builder UI.
 * Runtime resolution of active content types lives in `content-type-active-from-rules.ts`.
 */

/** Summary row returned by `GET /api/data/business-rules?schemaId=…`. */
export interface BusinessRuleSummaryDto {
  schemaId: string;
  label: string;
  description?: string;
  incomplete: boolean;
  id: string;
  createdAt?: string;
  updatedAt?: string;
}

function collectSchemaIdsFromGroup(group: unknown, into: Set<string>): void {
  if (!group || typeof group !== 'object') return;
  const g = group as Record<string, unknown>;
  const conditions = Array.isArray(g.conditions) ? g.conditions : [];
  for (const c of conditions) {
    if (!c || typeof c !== 'object') continue;
    const prop = (c as Record<string, unknown>).property as Record<string, unknown> | undefined;
    const sid = prop && typeof prop.schemaId === 'string' ? prop.schemaId.trim() : '';
    if (sid) into.add(sid);
  }
  const nested = Array.isArray(g.groups) ? g.groups : [];
  for (const child of nested) {
    collectSchemaIdsFromGroup(child, into);
  }
}

/**
 * Infer target form schema id from rule JSON when `schemaId` is missing on the entity.
 */
export function inferFormSchemaIdFromRuleJson(json: unknown): string | null {
  if (!json || typeof json !== 'object') return null;
  const root = (json as Record<string, unknown>).rootGroup;
  const ids = new Set<string>();
  collectSchemaIdsFromGroup(root, ids);
  if (ids.size === 1) return Array.from(ids)[0] ?? null;
  return null;
}

/**
 * Whether a persisted business-rule row applies to the given form schema.
 */
export function businessRuleEntityMatchesFormSchema(
  entity: Record<string, unknown>,
  formSchemaId: string,
): boolean {
  const want = formSchemaId.trim();
  if (!want) return false;
  const top = typeof entity.schemaId === 'string' ? entity.schemaId.trim() : '';
  if (top === want) return true;
  const json = entity.json;
  if (json && typeof json === 'object') {
    const inferred = inferFormSchemaIdFromRuleJson(json);
    if (inferred === want) return true;
  }
  return false;
}

export function toBusinessRuleSummaryDto(
  entity: Record<string, unknown>,
  fallbackSchemaId: string,
): BusinessRuleSummaryDto {
  const schemaId =
    (typeof entity.schemaId === 'string' && entity.schemaId.trim()) ||
    inferFormSchemaIdFromRuleJson(entity.json) ||
    fallbackSchemaId;
  return {
    schemaId,
    id: String(entity.id ?? ''),
    label: typeof entity.label === 'string' ? entity.label : '',
    description: typeof entity.description === 'string' ? entity.description : undefined,
    incomplete: Boolean(entity.incomplete),
    createdAt: typeof entity.createdAt === 'string' ? entity.createdAt : undefined,
    updatedAt: typeof entity.updatedAt === 'string' ? entity.updatedAt : undefined,
  };
}
