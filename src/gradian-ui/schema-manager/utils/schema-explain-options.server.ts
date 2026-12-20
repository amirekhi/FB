/**
 * Server-only: resolve parameter-group → parameter-items options for schema explain.
 */

import { readAllData } from '@/gradian-ui/shared/domain/utils/data-storage.util';
import { readAllRelations } from '@/gradian-ui/shared/domain/utils/relations-storage.util';
import { getDefaultLanguage, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import type { SchemaExplainOption } from '@/gradian-ui/schema-manager/utils/schema-explain.util';

const RELATION_TYPE = 'HAS_PARAMETER_ITEM';

/**
 * Load parameter-items related to a parameter-group via HAS_PARAMETER_ITEM.
 */
export function resolveParameterGroupOptionsFromStorage(
  groupId: string,
  language?: string,
): SchemaExplainOption[] {
  const gid = String(groupId || '').trim();
  if (!gid) return [];

  const lang = language ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  let relations;
  let allData: Record<string, any[]>;
  try {
    relations = readAllRelations();
    allData = readAllData();
  } catch {
    return [];
  }

  const items = Array.isArray(allData['parameter-items']) ? allData['parameter-items'] : [];
  const byId = new Map<string, any>();
  for (const item of items) {
    if (item?.id != null) byId.set(String(item.id), item);
  }

  const out: SchemaExplainOption[] = [];
  const seen = new Set<string>();

  for (const rel of relations) {
    if (rel.inactive === true || rel.deletedAt) continue;
    if (rel.relationTypeId !== RELATION_TYPE) continue;

    let itemId: string | null = null;
    if (
      rel.sourceSchema === 'parameter-groups' &&
      String(rel.sourceId) === gid &&
      rel.targetSchema === 'parameter-items'
    ) {
      itemId = String(rel.targetId);
    } else if (
      rel.targetSchema === 'parameter-groups' &&
      String(rel.targetId) === gid &&
      rel.sourceSchema === 'parameter-items'
    ) {
      itemId = String(rel.sourceId);
    }
    if (!itemId || seen.has(itemId)) continue;

    const entity = byId.get(itemId);
    if (!entity || entity.inactive === true || entity.deletedAt) continue;

    seen.add(itemId);
    const label =
      resolveDisplayLabel(entity.label ?? entity.name ?? entity.title, lang, defaultLang).trim() ||
      itemId;
    const option: SchemaExplainOption = { id: itemId, label };
    if (entity.color != null && String(entity.color).trim() !== '') {
      option.color = String(entity.color);
    }
    if (entity.icon != null && String(entity.icon).trim() !== '') {
      option.icon = String(entity.icon);
    }
    out.push(option);
  }

  return out;
}
