import { normalizeOptionArray } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import type { NormalizedOption } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';

export function relationItemsFromPayload(payload: unknown): unknown[] {
  if (Array.isArray(payload)) {
    return Array.isArray((payload[0] as { data?: unknown })?.data)
      ? ((payload[0] as { data: unknown[] }).data)
      : payload;
  }
  if (payload && typeof payload === 'object') {
    const data = (payload as { data?: unknown }).data;
    if (Array.isArray(data)) {
      const nested = (data[0] as { data?: unknown } | undefined)?.data;
      if (Array.isArray(nested)) return nested;
      return data;
    }
  }
  return [];
}

export function normalizeStatusGroupOptions(items: unknown[]): NormalizedOption[] {
  return normalizeOptionArray(
    items.map((item) => {
      const row = (item ?? {}) as Record<string, unknown>;
      const id = row.id ?? row.otherEntityId ?? row.value ?? '';
      const label = row.label ?? row.name ?? row.title ?? row.otherEntityLabel ?? id;
      return {
        id: String(id),
        label: typeof label === 'string' ? label : label ?? id,
        color: row.color,
        icon: row.icon,
        value: row.value ?? id,
      };
    }),
  );
}

export function statusGroupOptionsUrl(statusGroupId: string): string {
  return `/api/all-relations/parameter-groups/${encodeURIComponent(
    statusGroupId,
  )}/parameter-items/HAS_PARAMETER_ITEM?direction=both&parameterType=status&page=1&limit=200`;
}
