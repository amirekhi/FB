import { extractParentId } from '@/gradian-ui/form-builder/utils/nested-entity-type-options.util';
import type { ParameterItem } from '../types/notebook.types';

function asObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function normalizeOne(raw: unknown): ParameterItem | null {
  const obj = asObject(raw);
  if (!obj) return null;
  const id = String(obj.id ?? '').trim();
  if (!id) return null;

  const parentRaw = obj.parent;
  let parent: ParameterItem['parent'];
  if (typeof parentRaw === 'string' && parentRaw.trim()) {
    parent = parentRaw.trim();
  } else if (Array.isArray(parentRaw)) {
    parent = parentRaw
      .map((p) => {
        const pObj = asObject(p);
        if (!pObj?.id) return null;
        return {
          id: String(pObj.id),
          label: (pObj.label as ParameterItem['label']) ?? undefined,
          targetSchema:
            typeof pObj.targetSchema === 'string' ? pObj.targetSchema : undefined,
        };
      })
      .filter(Boolean) as NonNullable<ParameterItem['parent']>;
  } else if (asObject(parentRaw)?.id) {
    const pObj = asObject(parentRaw)!;
    parent = [
      {
        id: String(pObj.id),
        label: (pObj.label as ParameterItem['label']) ?? undefined,
      },
    ];
  }

  return {
    id,
    label: (obj.label as ParameterItem['label']) ?? id,
    description: obj.description as ParameterItem['description'],
    metadata: obj.metadata as ParameterItem['metadata'],
    icon: typeof obj.icon === 'string' ? obj.icon : undefined,
    color: typeof obj.color === 'string' ? obj.color : undefined,
    parent,
    order: typeof obj.order === 'number' ? obj.order : undefined,
    businessId:
      typeof obj.businessId === 'string' || typeof obj.businessId === 'number'
        ? obj.businessId
        : undefined,
  };
}

/**
 * Normalize relation wrappers (`{ data: [...] }`), arrays, or single objects
 * into ParameterItem[].
 */
export function normalizeParameterItems(source: unknown): ParameterItem[] {
  if (source == null) return [];

  let list: unknown[] = [];
  if (Array.isArray(source)) {
    list = source;
  } else {
    const obj = asObject(source);
    if (obj) {
      if (Array.isArray(obj.data)) list = obj.data;
      else if (Array.isArray(obj.items)) list = obj.items;
      else if (obj.id) list = [obj];
    }
  }

  const seen = new Set<string>();
  const out: ParameterItem[] = [];
  for (const raw of list) {
    const item = normalizeOne(raw);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

/** Coerce entityType/status/entityCategory fields that may be object or array. */
export function normalizeRelationField(value: unknown): ParameterItem[] {
  if (value == null) return [];
  if (Array.isArray(value)) return normalizeParameterItems(value);
  return normalizeParameterItems([value]);
}

export function parameterParentId(item: ParameterItem): string {
  return extractParentId(item.parent);
}
