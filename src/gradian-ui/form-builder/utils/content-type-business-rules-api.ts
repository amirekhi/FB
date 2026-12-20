import { apiRequest } from '@/gradian-ui/shared/utils/api';
import type { SchemaContentType } from '@/gradian-ui/schema-manager/types/form-schema';
import type { BusinessRule } from '@/domains/business-rule-engine/types';
import { entityToBusinessRule } from '@/domains/business-rule-engine/utils/business-rule-entity';

/** List row from GET /api/data/business-rules?schemaId=…&includeAllFields=true (full rule JSON on list). */
export interface BusinessRuleListItem {
  id: string;
  schemaId?: string;
  label?: string;
  description?: string;
  /** Rule body when present on list responses (required for evaluation). */
  json?: unknown;
  incomplete?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

function normalizeListPayload(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    const d = data as Record<string, unknown>;
    if (Array.isArray(d.data)) return d.data;
    if (Array.isArray(d.items)) return d.items;
    if (Array.isArray(d.results)) return d.results;
  }
  return [];
}

/**
 * Fetches business rule entities for a form schema (for pickers, simulation, runtime).
 */
export async function fetchBusinessRulesForSchema(schemaId: string): Promise<BusinessRuleListItem[]> {
  const trimmed = schemaId?.trim();
  if (!trimmed) return [];

  const params = new URLSearchParams();
  params.set('schemaId', trimmed);
  params.set('includeAllFields', 'true');

  const res = await apiRequest<unknown>(`/api/data/business-rules?${params.toString()}`, {
    method: 'GET',
  });

  if (!res.success || res.data == null) {
    return [];
  }

  const rows = normalizeListPayload(res.data);
  const out: BusinessRuleListItem[] = [];

  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const id = typeof r.id === 'string' ? r.id.trim() : '';
    if (!id) continue;
    out.push({
      id,
      schemaId: typeof r.schemaId === 'string' ? r.schemaId : undefined,
      label: typeof r.label === 'string' ? r.label : undefined,
      description: typeof r.description === 'string' ? r.description : undefined,
      json: r.json,
      incomplete: typeof r.incomplete === 'boolean' ? r.incomplete : undefined,
      createdAt: typeof r.createdAt === 'string' ? r.createdAt : undefined,
      updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : undefined,
    });
  }

  return out;
}

/**
 * Builds an in-memory rule map for evaluation (uses list payload + `entityToBusinessRule`).
 */
export async function loadBusinessRulesMapForSchema(schemaId: string): Promise<Map<string, BusinessRule>> {
  const list = await fetchBusinessRulesForSchema(schemaId);
  const m = new Map<string, BusinessRule>();
  for (const item of list) {
    m.set(item.id, businessRuleListItemToRule(item));
  }
  return m;
}

export function businessRuleListItemToRule(item: BusinessRuleListItem): BusinessRule {
  return entityToBusinessRule(item as unknown as Record<string, unknown>);
}

/**
 * Fetches content types for a schema via relation convenience route:
 * GET /api/all-relations/[schema-id]/[instance-id]/[other-schema-id]/[relation-type-id]
 */
export async function fetchContentTypesForSchema(schemaId: string): Promise<SchemaContentType[]> {
  const trimmed = schemaId?.trim();
  if (!trimmed) return [];

  const res = await apiRequest<any>(
    `/api/all-relations/schemas/${encodeURIComponent(trimmed)}/schema-content-types/HAS_CONTENT_TYPE?direction=source`,
    { method: 'GET' },
  );

  if (!res.success || !Array.isArray(res.data)) {
    return [];
  }

  const group = res.data.find(
    (g: any) => g?.schema === 'schema-content-types' && g?.relation_type === 'HAS_CONTENT_TYPE',
  );
  const rows = Array.isArray(group?.data) ? group.data : [];
  const out: SchemaContentType[] = [];
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const id = typeof row.id === 'string' ? row.id.trim() : '';
    if (!id) continue;
    const labelSource = Array.isArray(row.label)
      ? row.label
      : Array.isArray(row.name)
        ? row.name
        : [];
    out.push({
      id,
      label: labelSource,
      isDefault: row.isDefault === true || row.isDefault === 'true',
      activationPriority: typeof row.activationPriority === 'number' ? row.activationPriority : undefined,
      entityTypes: Array.isArray(row.entityTypes) ? row.entityTypes : [],
      userRoles: Array.isArray(row.userRoles) ? row.userRoles : [],
      accessToAllOrganization: Boolean(row.accessToAllOrganization),
      businessRuleIds: Array.isArray(row.businessRuleIds)
        ? row.businessRuleIds.map((x: any) => String(x || '').trim()).filter(Boolean)
        : undefined,
      rules: Array.isArray(row.rules) ? row.rules : [],
    });
  }
  return out;
}
