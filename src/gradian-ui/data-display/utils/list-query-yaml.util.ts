/**
 * Build / parse Ask Graph–style list query YAML (select, group, sort, filter, ACL).
 * Used by DataFilterDialog advanced editor alongside Genora filter JSON.
 */

import yaml from 'js-yaml';
import type { FilterGroup } from '@/gradian-ui/data-display/types';
import type { SortConfig } from '@/gradian-ui/shared/utils/sort-utils';
import {
  expandAskGraphResolveRefsInFilterGroup,
  type AskGraphResolveItem,
} from '@/gradian-ui/ai/ask-graph/ask-graph-result.util';
import {
  createRootFilterGroupWithBlankCondition,
  fromGenoraFilterPayload,
  isFilterGroupEmpty,
  toGenoraFilterPayload,
} from '@/gradian-ui/data-display/utils/filter-group.util';
import { resolveFetchLimit } from '@/gradian-ui/shared/utils/pagination-utils';

export type ListQueryYamlColumn = {
  schemaId: string;
  fieldId: string;
  selectOrder?: number;
  groupOrder?: number;
  sortOrder?: number;
  isAscending?: boolean;
  aggregationType?: string;
};

export type ListQueryYamlDocument = {
  mode: 'query';
  rootSchemaId: string;
  columns?: ListQueryYamlColumn[];
  filter?: Record<string, unknown>;
  pagination?: { limit?: number; offset?: number };
  applyRBAC: true;
  includeCompanyId: true;
  tokenBudget?: number;
  patterns?: Array<{ from: { schemaId: string; alias?: string } }>;
  companyIds?: string | string[];
};

export type ListQueryYamlContext = {
  rootSchemaId: string;
  filterGroup: FilterGroup;
  sortConfig?: SortConfig[];
  groupConfig?: { column: string }[];
  /** Page size; `'all'` → fetch with MAX_LIMIT (1000), not Genora's default 50. */
  pageSize?: number | 'all';
  /** ACL company scope currently applied on the list. */
  companyIds?: string[];
  tokenBudget?: number;
};

export type ParsedListQueryYaml = {
  filterGroup: FilterGroup;
  sortConfig: SortConfig[];
  groupConfig: { column: string }[];
  pageSize?: number;
  /** Intersected with caller ACL before use. */
  companyIds?: string[];
  columns: ListQueryYamlColumn[];
  doc: ListQueryYamlDocument;
};

export type ListQueryYamlValidation =
  | { ok: true; parsed: ParsedListQueryYaml }
  | { ok: false; reason: 'empty' | 'parse' | 'shape'; message?: string };

function normalizeCompanyIds(raw: unknown): string[] {
  if (raw == null) return [];
  if (typeof raw === 'string') {
    const t = raw.trim();
    return t ? [t] : [];
  }
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x ?? '').trim()).filter(Boolean);
  }
  return [];
}

/** Wire companyIds as a single string when one id (Ask Graph / user example shape). */
export function formatCompanyIdsForYaml(ids: string[] | undefined): string | string[] | undefined {
  if (!ids || ids.length === 0) return undefined;
  if (ids.length === 1) return ids[0];
  return [...ids];
}

export function buildListQueryColumns(
  rootSchemaId: string,
  sortConfig: SortConfig[] = [],
  groupConfig: { column: string }[] = [],
): ListQueryYamlColumn[] {
  const byField = new Map<string, ListQueryYamlColumn>();

  const ensure = (fieldId: string): ListQueryYamlColumn => {
    let col = byField.get(fieldId);
    if (!col) {
      col = { schemaId: rootSchemaId, fieldId };
      byField.set(fieldId, col);
    }
    return col;
  };

  ensure('id');

  groupConfig.forEach((g, i) => {
    const fieldId = String(g.column || '').trim();
    if (!fieldId) return;
    const col = ensure(fieldId);
    col.groupOrder = i + 1;
  });

  sortConfig.forEach((s, i) => {
    const fieldId = String(s.column || '').trim();
    if (!fieldId) return;
    const col = ensure(fieldId);
    col.sortOrder = i + 1;
    col.isAscending = s.isAscending !== false;
  });

  return Array.from(byField.values()).map((col, i) => ({
    ...col,
    selectOrder: col.selectOrder ?? i + 1,
  }));
}

export function buildListQueryYamlDocument(
  ctx: ListQueryYamlContext,
): ListQueryYamlDocument {
  const rootSchemaId = String(ctx.rootSchemaId || '').trim();
  const columns = buildListQueryColumns(
    rootSchemaId,
    ctx.sortConfig ?? [],
    ctx.groupConfig ?? [],
  );
  const filterPayload = toGenoraFilterPayload(ctx.filterGroup);
  const limit = resolveFetchLimit(ctx.pageSize);

  const doc: ListQueryYamlDocument = {
    mode: 'query',
    rootSchemaId,
    columns,
    pagination: { limit },
    applyRBAC: true,
    includeCompanyId: true,
    tokenBudget: ctx.tokenBudget ?? 8000,
    patterns: [{ from: { schemaId: rootSchemaId, alias: 'root' } }],
  };

  if (filterPayload) {
    doc.filter = filterPayload as unknown as Record<string, unknown>;
  }

  const companyIds = formatCompanyIdsForYaml(ctx.companyIds);
  if (companyIds != null) {
    doc.companyIds = companyIds;
  }

  return doc;
}

export function stringifyListQueryYaml(doc: ListQueryYamlDocument): string {
  return yaml.dump(doc, {
    indent: 2,
    lineWidth: 120,
    noRefs: true,
    sortKeys: false,
  }).trimEnd();
}

export function buildListQueryYamlString(ctx: ListQueryYamlContext): string {
  return stringifyListQueryYaml(buildListQueryYamlDocument(ctx));
}

function columnsToSortConfig(columns: ListQueryYamlColumn[]): SortConfig[] {
  return columns
    .filter((c) => c.sortOrder != null)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((c) => ({
      column: c.fieldId,
      isAscending: c.isAscending !== false,
    }));
}

function columnsToGroupConfig(columns: ListQueryYamlColumn[]): { column: string }[] {
  return columns
    .filter((c) => c.groupOrder != null)
    .sort((a, b) => (a.groupOrder ?? 0) - (b.groupOrder ?? 0))
    .map((c) => ({ column: c.fieldId }));
}

/**
 * Intersect YAML companyIds with the caller's ACL scope.
 * Empty YAML → keep current ACL scope. Empty intersection → fall back to ACL scope.
 */
export function resolveCompanyIdsWithAcl(
  yamlCompanyIds: string[] | undefined,
  aclCompanyIds: string[] | undefined,
): string[] {
  const acl = (aclCompanyIds ?? []).map((x) => String(x).trim()).filter(Boolean);
  const requested = (yamlCompanyIds ?? []).map((x) => String(x).trim()).filter(Boolean);
  if (requested.length === 0) return acl;
  if (acl.length === 0) return requested;
  const aclSet = new Set(acl);
  const allowed = requested.filter((id) => aclSet.has(id));
  return allowed.length > 0 ? allowed : acl;
}

export function parseListQueryYaml(
  raw: string,
  options?: { aclCompanyIds?: string[]; fallbackRootSchemaId?: string },
): ListQueryYamlValidation {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) {
    return { ok: false, reason: 'empty' };
  }

  let loaded: unknown;
  try {
    loaded = yaml.load(trimmed);
  } catch {
    return { ok: false, reason: 'parse' };
  }

  if (!loaded || typeof loaded !== 'object' || Array.isArray(loaded)) {
    return { ok: false, reason: 'shape' };
  }

  const rec = loaded as Record<string, unknown>;
  const rootSchemaId =
    String(rec.rootSchemaId ?? options?.fallbackRootSchemaId ?? '').trim();
  if (!rootSchemaId) {
    return { ok: false, reason: 'shape', message: 'rootSchemaId is required' };
  }

  const mode = String(rec.mode ?? 'query').trim().toLowerCase();
  if (mode && mode !== 'query') {
    return { ok: false, reason: 'shape', message: 'mode must be query' };
  }

  const rawColumns = Array.isArray(rec.columns) ? rec.columns : [];
  const columns: ListQueryYamlColumn[] = [];
  for (const item of rawColumns) {
    if (!item || typeof item !== 'object') continue;
    const c = item as Record<string, unknown>;
    const fieldId = String(c.fieldId ?? c.property ?? '').trim();
    if (!fieldId) continue;
    const col: ListQueryYamlColumn = {
      schemaId: String(c.schemaId ?? rootSchemaId).trim() || rootSchemaId,
      fieldId,
    };
    if (typeof c.selectOrder === 'number') col.selectOrder = c.selectOrder;
    if (typeof c.groupOrder === 'number') col.groupOrder = c.groupOrder;
    if (typeof c.sortOrder === 'number') col.sortOrder = c.sortOrder;
    if (typeof c.isAscending === 'boolean') col.isAscending = c.isAscending;
    if (typeof c.aggregationType === 'string' && c.aggregationType.trim()) {
      col.aggregationType = c.aggregationType.trim().toLowerCase();
    }
    columns.push(col);
  }

  let filterGroup: FilterGroup;
  if (rec.filter != null && typeof rec.filter === 'object') {
    filterGroup = fromGenoraFilterPayload(rec.filter as never);
    const resolveItems = Array.isArray(rec.resolve)
      ? (rec.resolve.filter(
          (item): item is AskGraphResolveItem =>
            !!item && typeof item === 'object',
        ) as AskGraphResolveItem[])
      : [];
    if (resolveItems.length > 0) {
      // Expand `$resolve[n]` → contains/text so list-page URL never stores tokens.
      filterGroup = expandAskGraphResolveRefsInFilterGroup(
        filterGroup,
        resolveItems,
      );
    }
    if (isFilterGroupEmpty(filterGroup)) {
      filterGroup = createRootFilterGroupWithBlankCondition();
    }
  } else {
    filterGroup = createRootFilterGroupWithBlankCondition();
  }

  const pagination =
    rec.pagination && typeof rec.pagination === 'object'
      ? (rec.pagination as Record<string, unknown>)
      : {};
  let pageSize: number | undefined;
  if (typeof pagination.limit === 'number' && Number.isFinite(pagination.limit)) {
    pageSize = Math.max(1, Math.min(Math.floor(pagination.limit), 500));
  }

  const yamlCompanyIds = normalizeCompanyIds(rec.companyIds);
  const companyIds = resolveCompanyIdsWithAcl(yamlCompanyIds, options?.aclCompanyIds);

  const doc: ListQueryYamlDocument = {
    mode: 'query',
    rootSchemaId,
    columns: columns.length ? columns : undefined,
    pagination: pageSize != null ? { limit: pageSize } : undefined,
    applyRBAC: true,
    includeCompanyId: true,
    tokenBudget:
      typeof rec.tokenBudget === 'number' && Number.isFinite(rec.tokenBudget)
        ? Math.min(Math.max(500, Math.floor(rec.tokenBudget)), 8000)
        : 8000,
    patterns: [{ from: { schemaId: rootSchemaId, alias: 'root' } }],
    companyIds: formatCompanyIdsForYaml(companyIds),
  };
  const expandedFilterPayload = toGenoraFilterPayload(filterGroup);
  if (expandedFilterPayload) {
    doc.filter = expandedFilterPayload as unknown as Record<string, unknown>;
  }

  return {
    ok: true,
    parsed: {
      filterGroup,
      sortConfig: columnsToSortConfig(columns),
      groupConfig: columnsToGroupConfig(columns),
      pageSize,
      companyIds,
      columns,
      doc,
    },
  };
}
