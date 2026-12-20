import type { DataRelation, FormSchema as FormBuilderSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';

type RelationTargetData = {
  id: string;
  businessId?: string;
  label?: string;
  icon?: string;
  color?: string;
  metadata?: Record<string, any>;
};

type MappedFieldValue = {
  id: string;
  label?: string;
  icon?: string;
  color?: string;
  businessId?: string;
  metadata?: Record<string, any>;
};

function getStaticOptionIds(field: FormBuilderSchema['fields'][number]): Set<string> {
  const options = (field as { options?: Array<{ id?: string; value?: string }> }).options;
  if (!Array.isArray(options)) return new Set();
  return new Set(
    options
      .map((opt) => String(opt?.id ?? opt?.value ?? '').trim())
      .filter(Boolean),
  );
}

function fieldUsesStaticOptions(field: FormBuilderSchema['fields'][number]): boolean {
  const targetSchema =
    (field as { targetSchema?: string; target_schema?: string; 'target-schema'?: string }).targetSchema ||
    (field as { target_schema?: string }).target_schema ||
    (field as { 'target-schema'?: string })['target-schema'];
  return getStaticOptionIds(field).size > 0 && !targetSchema;
}

function resolveRelationValueForField(
  field: FormBuilderSchema['fields'][number],
  rel: DataRelation & { targetData?: RelationTargetData },
): MappedFieldValue {
  const base: MappedFieldValue = rel.targetData
    ? {
        id: rel.targetData.id,
        label: rel.targetData.label || rel.targetData.id,
        icon: rel.targetData.icon,
        color: rel.targetData.color,
        ...(rel.targetData.businessId != null ? { businessId: rel.targetData.businessId } : {}),
        ...(rel.targetData.metadata ? { metadata: rel.targetData.metadata } : {}),
      }
    : {
        id: rel.targetId,
        label: rel.targetId,
      };

  // External/lookup nodes: expose source businessId as picker `id` for queryParams.
  if (
    rel.targetSchema === 'external_nodes' &&
    base.businessId &&
    base.businessId !== base.id &&
    base.businessId !== rel.targetId
  ) {
    return { ...base, id: base.businessId, businessId: base.businessId };
  }

  if (!fieldUsesStaticOptions(field)) {
    return base;
  }

  const staticIds = getStaticOptionIds(field);
  const businessId = base.businessId ?? (staticIds.has(base.id) ? base.id : undefined);
  if (businessId && staticIds.has(businessId)) {
    return { ...base, id: businessId, businessId };
  }

  return base;
}

/** System pickers live on the instance even when HAS_FIELD_VALUE edges are absent. */
const SYSTEM_PICKER_FIELD_NAMES = new Set([
  'assignedTo',
  'approvalToPostLevel',
  'status',
  'entityType',
  'entityCategory',
  'referenceEntity',
  'parent',
  'relatedCompanies',
  'relatedTenants',
  'forceGroup',
  'terminationGroup',
]);

function hasStoredPickerValue(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0;
  return value != null && value !== '';
}

function isArrayValueField(component: string): boolean {
  return (
    component === 'picker' ||
    component === 'checkbox-list' ||
    component === 'checkboxlist' ||
    component === 'checkbox_list' ||
    component === 'toggle-group' ||
    component === 'togglegroup'
  );
}

/**
 * Apply HAS_FIELD_VALUE relations to an entity so that picker fields
 * are populated from relations instead of only direct stored values.
 */
export async function applyHasFieldValueRelationsToEntity(params: {
  schemaId: string;
  formBuilderSchema: FormBuilderSchema;
  entity: any;
}): Promise<any> {
  const { schemaId, formBuilderSchema, entity } = params;

  if (!entity || !entity.id) {
    return entity;
  }

  try {
    const query = new URLSearchParams();
    query.append('sourceSchema', schemaId);
    query.append('sourceId', String(entity.id));
    query.append('relationTypeId', 'HAS_FIELD_VALUE');
    query.append('resolveTargets', 'true');

    const response = await apiRequest<
      Array<
        DataRelation & {
          targetData?: RelationTargetData;
        }
      >
    >(`/api/relations?${query.toString()}`);

    if (!response.success || !Array.isArray(response.data) || response.data.length === 0) {
      // No edges: keep stored picker values. Wiping them hid system assignedTo
      // (and other node-stored pickers) even when GET already returned them.
      const updatedEntity = { ...entity };
      for (const field of formBuilderSchema.fields ?? []) {
        if (field.component !== 'picker' || !field.name) continue;
        if (SYSTEM_PICKER_FIELD_NAMES.has(field.name)) continue;
        if (hasStoredPickerValue(updatedEntity[field.name])) continue;
        delete updatedEntity[field.name];
      }
      return updatedEntity;
    }

    const relations = response.data;

    const relationsByFieldId = relations.reduce<Record<string, typeof relations>>((acc, rel) => {
      if (!rel.fieldId) return acc;
      if (!acc[rel.fieldId]) {
        acc[rel.fieldId] = [];
      }
      acc[rel.fieldId].push(rel);
      return acc;
    }, {});

    const relationsByFieldName = relations.reduce<Record<string, typeof relations>>((acc, rel) => {
      if (!rel.fieldId) return acc;
      const field = formBuilderSchema.fields?.find((f) => (f.id || f.name) === rel.fieldId);
      if (field && field.name) {
        if (!acc[field.name]) {
          acc[field.name] = [];
        }
        acc[field.name].push(rel);
      }
      return acc;
    }, {});

    const updatedEntity = { ...entity };

    const supportedComponents = [
      'picker',
      'select',
      'checkbox-list',
      'checkboxlist',
      'checkbox_list',
      'radio',
      'toggle-group',
      'togglegroup',
    ];

    for (const field of formBuilderSchema.fields ?? []) {
      if (!supportedComponents.includes(field.component) || !field.name) {
        continue;
      }

      const fieldId = field.id || field.name;
      let fieldRelations = relationsByFieldId[fieldId];
      if (!fieldRelations || fieldRelations.length === 0) {
        fieldRelations = relationsByFieldName[field.name];
      }

      if (!fieldRelations || fieldRelations.length === 0) {
        const existingValue = updatedEntity[field.name];
        if (
          SYSTEM_PICKER_FIELD_NAMES.has(field.name) ||
          hasStoredPickerValue(existingValue)
        ) {
          updatedEntity[field.name] = existingValue;
        } else {
          updatedEntity[field.name] = isArrayValueField(field.component) ? [] : null;
        }
        continue;
      }

      const mappedRelations = fieldRelations.map((rel) => resolveRelationValueForField(field, rel));

      updatedEntity[field.name] = isArrayValueField(field.component)
        ? mappedRelations
        : mappedRelations[0] || null;
    }

    return updatedEntity;
  } catch (error) {
    loggingCustom(
      LogType.CLIENT_LOG,
      'warn',
      `[applyHasFieldValueRelationsToEntity] Failed: ${error instanceof Error ? error.message : String(error)}`
    );
    return entity;
  }
}
