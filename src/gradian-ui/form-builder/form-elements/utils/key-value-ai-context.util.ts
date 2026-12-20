/**
 * Build AI context for KeyValueInput (checklist group + related schema summary).
 */

import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { fetchKeyValueDesignComponents } from '@/gradian-ui/schema-manager/utils/component-registry-client';
import type { KeyValueAiContextPayload } from '../hooks/useKeyValueAi';
import type { KeyValueAiRow } from './key-value-ai-yaml.util';

function summarizeSchemaFields(schema: Record<string, unknown> | null | undefined): unknown {
  if (!schema) return null;
  const fields = Array.isArray(schema.fields) ? schema.fields : [];
  return {
    id: schema.id,
    singular_name: schema.singular_name,
    plural_name: schema.plural_name,
    fields: fields.slice(0, 80).map((field) => {
      if (!field || typeof field !== 'object') return field;
      const f = field as Record<string, unknown>;
      return {
        name: f.name,
        label: f.label,
        component: f.component,
        options: f.options,
        targetSchema: f.targetSchema,
        referenceSchema: f.referenceSchema,
        referenceRelationTypeId: f.referenceRelationTypeId,
        referenceEntityId: f.referenceEntityId,
        validation: f.validation
          ? { required: (f.validation as { required?: boolean }).required }
          : undefined,
      };
    }),
  };
}

export async function buildKeyValueAiContext(params: {
  referenceEntityId?: string;
  targetSchema?: string;
  checklistDefinitions: KeyValueAiRow[];
  currentRows: KeyValueAiRow[];
}): Promise<KeyValueAiContextPayload> {
  const { referenceEntityId, targetSchema, checklistDefinitions, currentRows } = params;

  let relatedSchemaSummary: unknown = null;
  if (targetSchema && targetSchema !== 'checklist-groups') {
    const schemaResult = await apiRequest<Record<string, unknown>>(
      `/api/schemas/${encodeURIComponent(targetSchema)}`,
      { disableCache: true, callerName: 'KeyValueAi.buildContext.schema' },
    );
    if (schemaResult.success) {
      relatedSchemaSummary = summarizeSchemaFields(
        (schemaResult.data as Record<string, unknown>) ?? null,
      );
    }
  }

  let availableComponents: Array<{ value: string; label: string }> = [];
  try {
    const components = await fetchKeyValueDesignComponents();
    availableComponents = components.map((c) => ({ value: c.value, label: c.label }));
  } catch {
    availableComponents = [];
  }

  return {
    referenceEntityId,
    targetSchema,
    checklistDefinitions: checklistDefinitions.map((row) => ({
      key: row.key,
      label: row.label,
      componentType: row.componentType,
      required: row.required,
      inactive: row.inactive,
      fieldConfig: row.fieldConfig,
      value: row.value,
    })),
    relatedSchemaSummary,
    currentRows: currentRows.map((row) => ({
      key: row.key,
      label: row.label,
      componentType: row.componentType,
      value: row.value,
      required: row.required,
      inactive: row.inactive,
      fieldConfig: row.fieldConfig,
    })),
    availableComponents,
  };
}
