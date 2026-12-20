import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { getValueByRole } from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { getSchemaWithClientCache } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import { cacheSchemaClientSide } from '@/gradian-ui/schema-manager/utils/schema-client-cache';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value);
}

/** True when a picker cell is still an unresolved id stub (string / `{id}` / id-only array). */
export function isUnresolvedPickerValue(value: unknown): boolean {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return false;
    return value.every((item) => {
      if (typeof item === 'string' && item.trim()) return true;
      if (!isRecord(item) || item.id == null) return false;
      const label = item.label ?? item.title ?? item.name;
      return label == null || String(label).trim() === '' || String(label) === String(item.id);
    });
  }
  if (!isRecord(value) || value.id == null) return false;
  const label = value.label ?? value.title ?? value.name;
  return label == null || String(label).trim() === '' || String(label) === String(value.id);
}

function extractPickerIds(value: unknown): string[] {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? [trimmed] : [];
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === 'string') return item.trim();
        if (isRecord(item) && item.id != null) return String(item.id).trim();
        return '';
      })
      .filter(Boolean);
  }
  if (isRecord(value) && value.id != null) {
    return [String(value.id).trim()].filter(Boolean);
  }
  return [];
}

async function fetchSchemaClient(schemaId: string): Promise<FormSchema | null> {
  const schema = await getSchemaWithClientCache(schemaId);
  if (schema) {
    await cacheSchemaClientSide(schema);
    return schema;
  }
  return null;
}

async function resolvePickerTargetEntity(
  targetSchemaId: string,
  entityId: string,
  options?: { force?: boolean },
): Promise<Record<string, unknown> | null> {
  try {
    const response = await apiRequest<Record<string, unknown>>(
      `/api/data/${encodeURIComponent(targetSchemaId)}/${encodeURIComponent(entityId)}`,
      {
        disableCache: options?.force === true,
        suppressConnectionToast: true,
        callerName: 'enrichRelatedEntityPickerFields',
      },
    );
    if (response.success && response.data && typeof response.data === 'object') {
      return response.data as Record<string, unknown>;
    }
  } catch (error) {
    loggingCustom(
      LogType.CLIENT_LOG,
      'warn',
      `Failed resolving picker ${targetSchemaId}/${entityId}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
  return null;
}

async function buildResolvedPickerItem(
  targetSchemaId: string,
  entityId: string,
  options?: { force?: boolean },
): Promise<Record<string, unknown>> {
  const resolvedEntity = await resolvePickerTargetEntity(targetSchemaId, entityId, options);
  if (!resolvedEntity) {
    return { id: entityId, label: entityId };
  }

  let resolvedLabel =
    (typeof resolvedEntity.name === 'string' && resolvedEntity.name.trim()) ||
    (typeof resolvedEntity.title === 'string' && resolvedEntity.title.trim()) ||
    (typeof resolvedEntity.label === 'string' && resolvedEntity.label.trim()) ||
    entityId;

  const targetSchemaForPicker = await fetchSchemaClient(targetSchemaId);
  if (targetSchemaForPicker) {
    const titleByRole = getValueByRole(targetSchemaForPicker, resolvedEntity, 'title');
    if (titleByRole && titleByRole.trim() !== '') {
      resolvedLabel = titleByRole;
    }
  }

  return {
    ...resolvedEntity,
    id: resolvedEntity.id ?? entityId,
    label: resolvedLabel,
    _resolvedLabel: resolvedLabel,
  };
}

/**
 * Replace unresolved picker ids on related-table rows with full option objects
 * so BadgeViewer / formatters never fall back to raw ULIDs.
 */
export async function enrichRelatedEntityPickerFields(
  entities: Array<Record<string, unknown>>,
  targetSchema: FormSchema | null | undefined,
  options?: { force?: boolean },
): Promise<Array<Record<string, unknown>>> {
  if (!targetSchema?.fields?.length || entities.length === 0) {
    return entities;
  }

  const relationDisplayComponents = new Set([
    'picker',
    'select',
    'radio',
    'radio-group',
    'radiogroup',
    'checkbox-list',
    'checkboxlist',
    'checkbox_list',
  ]);
  const relationFields = targetSchema.fields.filter((field) => {
    const component = String(field?.component || '')
      .trim()
      .toLowerCase();
    return (
      relationDisplayComponents.has(component) &&
      typeof field.targetSchema === 'string' &&
      field.targetSchema.trim().length > 0
    );
  });
  if (relationFields.length === 0) {
    return entities;
  }

  return Promise.all(
    entities.map(async (entity) => {
      const next: Record<string, unknown> = { ...entity };

      await Promise.all(
        relationFields.map(async (field) => {
          const fieldName = field.name;
          if (!fieldName) return;
          const fieldValue = next[fieldName];
          if (!isUnresolvedPickerValue(fieldValue)) return;

          const targetSchemaId = String(field.targetSchema).trim();
          const ids = extractPickerIds(fieldValue);
          if (ids.length === 0) return;

          const resolvedItems = await Promise.all(
            ids.map((id) => buildResolvedPickerItem(targetSchemaId, id, options)),
          );

          next[fieldName] =
            Array.isArray(fieldValue) || ids.length > 1 ? resolvedItems : resolvedItems[0];
          next[`_${fieldName}_resolved`] =
            Array.isArray(fieldValue) || ids.length > 1 ? resolvedItems : resolvedItems[0];
        }),
      );

      return next;
    }),
  );
}
