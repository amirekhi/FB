import type { BadgeOption } from '@/gradian-ui/form-builder/form-elements/utils/badge-utils';
import { getDefaultLanguage, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';

const badgeOptionsCache = new Map<string, Promise<BadgeOption[]>>();

async function loadParameterGroupBadgeOptions(
  groupId: string,
  language: string,
): Promise<BadgeOption[]> {
  const res = await fetch(
    `/api/all-relations/parameter-groups/${encodeURIComponent(groupId)}/parameter-items/HAS_PARAMETER_ITEM`,
    { method: 'GET', cache: 'no-store', credentials: 'same-origin', headers: { Accept: 'application/json' } },
  );
  if (!res.ok) {
    throw new Error(`Failed to load parameter group items (${res.status})`);
  }

  const payload = (await res.json()) as { data?: unknown[] };
  const groups: unknown[] = Array.isArray(payload?.data) ? payload.data : [];
  const bucket = (groups.find((g) => (g as { schema?: string })?.schema === 'parameter-items') ??
    groups[0]) as { data?: unknown[] } | undefined;
  const rows: unknown[] = Array.isArray(bucket?.data) ? bucket.data : [];
  const defaultLang = getDefaultLanguage();

  return rows
    .map((row) => {
      const item = row as Record<string, unknown>;
      const optionId = String(item?.id ?? item?.value ?? '').trim();
      const labelRaw = item?.label ?? item?.name ?? item?.title ?? item?.id ?? '';
      const label =
        resolveDisplayLabel(labelRaw, language, defaultLang).trim() || String(labelRaw ?? '').trim();
      return {
        id: optionId,
        label,
        color: item?.color != null ? String(item.color).trim() : undefined,
        icon: item?.icon != null ? String(item.icon).trim() : undefined,
      } satisfies BadgeOption;
    })
    .filter((opt) => opt.id && opt.label);
}

/** Cached fetch of parameter-group items for system badge label/icon/color resolution. */
export async function fetchParameterGroupBadgeOptions(
  groupId: string,
  language: string,
): Promise<BadgeOption[]> {
  const id = String(groupId ?? '').trim();
  if (!id) return [];
  const lang = String(language ?? '').trim() || getDefaultLanguage();
  const cacheKey = `${id}::${lang}`;
  const existing = badgeOptionsCache.get(cacheKey);
  if (existing) return existing;

  const pending = loadParameterGroupBadgeOptions(id, lang).catch((error) => {
    badgeOptionsCache.delete(cacheKey);
    throw error;
  });
  badgeOptionsCache.set(cacheKey, pending);
  return pending;
}

const targetSchemaBadgeOptionsCache = new Map<string, Promise<BadgeOption[]>>();

async function loadTargetSchemaBadgeOptions(
  schemaId: string,
  language: string,
): Promise<BadgeOption[]> {
  const res = await fetch(
    `/api/data/${encodeURIComponent(schemaId)}?limit=500&page=1`,
    { method: 'GET', cache: 'no-store', credentials: 'same-origin', headers: { Accept: 'application/json' } },
  );
  if (!res.ok) {
    throw new Error(`Failed to load target schema items (${res.status})`);
  }

  const payload = (await res.json()) as { data?: unknown };
  const raw = payload?.data;
  const rows: unknown[] = Array.isArray(raw)
    ? raw
    : Array.isArray((raw as { data?: unknown[] } | null | undefined)?.data)
      ? ((raw as { data: unknown[] }).data)
      : [];
  const defaultLang = getDefaultLanguage();

  return rows
    .map((row) => {
      const item = row as Record<string, unknown>;
      const optionId = String(item?.id ?? item?.value ?? '').trim();
      const labelRaw =
        item?.label ?? item?.title ?? item?.name ?? item?.code ?? item?.id ?? '';
      const label =
        resolveDisplayLabel(labelRaw, language, defaultLang).trim() ||
        String(labelRaw ?? '').trim();
      return {
        id: optionId,
        label,
        color: item?.color != null ? String(item.color).trim() : undefined,
        icon: item?.icon != null ? String(item.icon).trim() : undefined,
      } satisfies BadgeOption;
    })
    .filter((opt) => opt.id && opt.label);
}

/** Cached fetch of target-schema rows for system badge label/icon/color resolution. */
export async function fetchTargetSchemaBadgeOptions(
  schemaId: string,
  language: string,
): Promise<BadgeOption[]> {
  const id = String(schemaId ?? '').trim();
  if (!id) return [];
  const lang = String(language ?? '').trim() || getDefaultLanguage();
  const cacheKey = `target::${id}::${lang}`;
  const existing = targetSchemaBadgeOptionsCache.get(cacheKey);
  if (existing) return existing;

  const pending = loadTargetSchemaBadgeOptions(id, lang).catch((error) => {
    targetSchemaBadgeOptionsCache.delete(cacheKey);
    throw error;
  });
  targetSchemaBadgeOptionsCache.set(cacheKey, pending);
  return pending;
}
