import { apiRequest } from '@/gradian-ui/shared/utils/api';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import type { ParameterItem } from '../types/notebook.types';
import { normalizeParameterItems } from './normalizeParameterItems';

export function resolveParameterGroupId(
  schema: FormSchema | null | undefined,
  key: 'entityTypeGroup' | 'entityCategoryGroup',
): string | null {
  if (!schema) return null;
  const arr = schema[key];
  if (!Array.isArray(arr) || arr.length === 0) return null;
  const id = arr[0]?.id;
  return id != null && String(id).trim() ? String(id).trim() : null;
}

function extractItemsPayload(payload: unknown): unknown[] {
  if (!payload || typeof payload !== 'object') return [];
  const root = payload as Record<string, unknown>;
  const data = root.data;
  if (Array.isArray(data)) {
    // Shape: [{ schema: 'parameter-items', data: [...] }, ...]
    const bucket =
      data.find(
        (g) =>
          g &&
          typeof g === 'object' &&
          (g as { schema?: string }).schema === 'parameter-items',
      ) ?? data[0];
    if (bucket && typeof bucket === 'object') {
      const inner = (bucket as { data?: unknown }).data;
      if (Array.isArray(inner)) return inner;
    }
    // Flat list of items
    if (data.every((x) => x && typeof x === 'object' && 'id' in (x as object))) {
      return data;
    }
  }
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const d = data as Record<string, unknown>;
    if (Array.isArray(d.nodes)) return d.nodes;
    if (Array.isArray(d.items)) return d.items;
    if (Array.isArray(d.data)) return d.data;
  }
  return [];
}

/** Load parameter-items for a parameter-group via HAS_PARAMETER_ITEM. */
export async function fetchParameterGroupItems(
  groupId: string,
  opts?: { parameterType?: string; signal?: AbortSignal },
): Promise<ParameterItem[]> {
  const qs = new URLSearchParams({
    direction: 'both',
    page: '1',
    limit: '200',
  });
  if (opts?.parameterType) qs.set('parameterType', opts.parameterType);

  const endpoint = `/api/all-relations/parameter-groups/${encodeURIComponent(
    groupId,
  )}/parameter-items/HAS_PARAMETER_ITEM?${qs.toString()}`;

  const response = await apiRequest<unknown>(endpoint, {
    method: 'GET',
    signal: opts?.signal,
  });

  return normalizeParameterItems(extractItemsPayload(response));
}
