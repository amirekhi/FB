import { apiRequest } from '@/gradian-ui/shared/utils/api';
import {
  encodeGenoraFilterForUrl,
  fromGenoraFilterPayload,
} from '@/gradian-ui/data-display/utils/filter-group.util';
import type {
  HierarchyResponse,
  NotebookDataProvider,
  RecordNode,
} from '../types/notebook.types';
import { buildNotebookFilter } from '../utils/buildNotebookFilter';
import { normalizeRelationField } from '../utils/normalizeParameterItems';

function normalizeNode(raw: Record<string, unknown>, schemaId: string): RecordNode {
  return {
    ...raw,
    id: String(raw.id ?? ''),
    schemaId: String(raw.schemaId ?? schemaId),
    title: (raw.title as RecordNode['title']) ?? (raw.label as RecordNode['title']) ?? '',
    businessId:
      typeof raw.businessId === 'string' || typeof raw.businessId === 'number'
        ? raw.businessId
        : undefined,
    status: normalizeRelationField(raw.status).map((s) => ({
      id: s.id,
      label: s.label,
      color: s.color,
      icon: s.icon,
    })),
    entityType: normalizeRelationField(raw.entityType),
    entityCategory: normalizeRelationField(raw.entityCategory),
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : undefined,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
    createdBy: raw.createdBy,
    updatedBy: raw.updatedBy,
    hasChildren: Boolean(raw.hasChildren),
  };
}

/**
 * Live adapter using the app's authenticated `/api/data/{schemaId}` list endpoint
 * with Genora filter + search encoding (same contract as entity list pages).
 */
export function createGenoraNotebookProvider(): NotebookDataProvider {
  return {
    async getRecords({
      schemaId,
      entityTypeId,
      entityCategoryIds,
      search,
      filterJson,
      page,
      limit,
      signal,
    }) {
      let additionalGroup = null;
      if (filterJson && String(filterJson).trim()) {
        try {
          additionalGroup = fromGenoraFilterPayload(JSON.parse(filterJson));
        } catch {
          additionalGroup = null;
        }
      }

      const filterGroup = buildNotebookFilter({
        entityTypeId,
        entityCategoryIds,
        additionalGroup,
      });
      const filterParam = encodeGenoraFilterForUrl(filterGroup);
      const qs = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (filterParam) qs.set('filter', filterParam);
      const q = String(search ?? '').trim();
      if (q) qs.set('search', q);

      const endpoint = `/api/data/${encodeURIComponent(schemaId)}?${qs.toString()}`;
      const response = await apiRequest<unknown>(endpoint, { method: 'GET', signal });

      const payload = response as {
        success?: boolean;
        statusCode?: number;
        message?: string;
        data?: unknown;
        meta?: HierarchyResponse['data']['meta'];
      };

      let nodesRaw: unknown[] = [];
      let meta = payload.meta;
      const data = payload.data;

      if (Array.isArray(data)) {
        nodesRaw = data;
      } else if (data && typeof data === 'object') {
        const d = data as Record<string, unknown>;
        if (Array.isArray(d.nodes)) nodesRaw = d.nodes;
        else if (Array.isArray(d.items)) nodesRaw = d.items;
        else if (Array.isArray(d.data)) nodesRaw = d.data;
        if (d.meta && typeof d.meta === 'object') {
          meta = d.meta as HierarchyResponse['data']['meta'];
        }
      }

      const nodes = nodesRaw.map((n) =>
        normalizeNode((n ?? {}) as Record<string, unknown>, schemaId),
      );

      const totalItems = meta?.totalItems ?? nodes.length;
      const totalPages =
        meta?.totalPages ?? Math.max(1, Math.ceil(totalItems / limit));

      return {
        success: payload.success ?? true,
        statusCode: payload.statusCode ?? 200,
        message: payload.message,
        data: {
          scope: 'list',
          parentId: null,
          nodes,
          meta: {
            page: meta?.page ?? page,
            limit: meta?.limit ?? limit,
            totalItems,
            totalPages,
            hasMore: meta?.hasMore ?? page < totalPages,
          },
        },
      };
    },

    async getRecord(schemaId, recordId, signal) {
      const response = await apiRequest<Record<string, unknown>>(
        `/api/data/${encodeURIComponent(schemaId)}/${encodeURIComponent(recordId)}`,
        { method: 'GET', signal },
      );
      let raw: Record<string, unknown> =
        response && typeof response === 'object' && 'data' in response
          ? ((response as { data: Record<string, unknown> }).data ??
            (response as unknown as Record<string, unknown>))
          : (response as unknown as Record<string, unknown>);
      if (raw && typeof raw === 'object' && 'data' in raw && raw.data && typeof raw.data === 'object') {
        raw = raw.data as Record<string, unknown>;
      }
      return normalizeNode(raw, schemaId);
    },
  };
}

export const GenoraNotebookProvider = createGenoraNotebookProvider();
