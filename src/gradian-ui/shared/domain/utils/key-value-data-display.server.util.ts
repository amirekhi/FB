import 'server-only';

import type { KeyValueInputItem } from '@/gradian-ui/form-builder/form-elements/components/KeyValueInput';
import { KEY_VALUE_DATA_SCHEMA_ID } from '@/gradian-ui/shared/constants/key-value-relations.constants';
import { readSchemaData } from '@/gradian-ui/shared/domain/utils/data-storage.util';
import {
  attachKeyValueDataDisplayTitle,
  buildKeyValueDataDisplayTitle,
  type KeyValuePickerEntityResolver,
} from '@/gradian-ui/shared/utils/key-value-data-display.util';

function loadChecklistDefinitions(referenceEntityId: string): KeyValueInputItem[] {
  const rows = readSchemaData<Record<string, unknown>>('checklist-groups');
  const doc = rows.find((row) => String(row?.id ?? '') === referenceEntityId);
  const checklist = doc?.checklist;
  return Array.isArray(checklist) ? (checklist as KeyValueInputItem[]) : [];
}

function createSyncKeyValuePickerEntityResolver(): KeyValuePickerEntityResolver {
  const cache = new Map<string, Map<string, Record<string, unknown>>>();

  return (targetSchema, entityId) => {
    const schemaKey = targetSchema.trim();
    const id = entityId.trim();
    if (!schemaKey || !id) return null;

    let schemaMap = cache.get(schemaKey);
    if (!schemaMap) {
      const rows = readSchemaData<Record<string, unknown>>(schemaKey);
      schemaMap = new Map(
        rows
          .map((row) => {
            const rowId = String(row.id ?? '').trim();
            return rowId ? ([rowId, row] as const) : null;
          })
          .filter((entry): entry is readonly [string, Record<string, unknown>] => entry !== null),
      );
      cache.set(schemaKey, schemaMap);
    }

    return schemaMap.get(id) ?? null;
  };
}

/** Attach `__kvDisplayTitle` for graph/detail consumers (demo / file-backed mode). */
export function enrichKeyValueDataNodeForDisplay(
  entity: Record<string, unknown>,
): Record<string, unknown> {
  const groupId = String(entity.checklistGroupId ?? '').trim();
  const definitions = groupId ? loadChecklistDefinitions(groupId) : [];
  const resolvePickerEntity = createSyncKeyValuePickerEntityResolver();
  return attachKeyValueDataDisplayTitle(entity, definitions, undefined, undefined, {
    resolvePickerEntity,
  });
}

export function enrichKeyValueDataEntitiesForDisplay(
  entities: Record<string, unknown>[],
): Record<string, unknown>[] {
  const checklistCache = new Map<string, KeyValueInputItem[]>();
  const resolvePickerEntity = createSyncKeyValuePickerEntityResolver();

  return entities.map((entity) => {
    const groupId = String(entity.checklistGroupId ?? '').trim();
    if (!groupId) {
      const title = buildKeyValueDataDisplayTitle(entity, [], undefined, undefined, {
        resolvePickerEntity,
      });
      return title ? { ...entity, __kvDisplayTitle: title } : entity;
    }

    let definitions = checklistCache.get(groupId);
    if (!definitions) {
      definitions = loadChecklistDefinitions(groupId);
      checklistCache.set(groupId, definitions);
    }
    return attachKeyValueDataDisplayTitle(entity, definitions, undefined, undefined, {
      resolvePickerEntity,
    });
  });
}

export function isKeyValueDataSchema(schemaId: string): boolean {
  return schemaId === KEY_VALUE_DATA_SCHEMA_ID;
}
