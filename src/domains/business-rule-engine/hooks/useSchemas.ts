// Hook to read schemas from the shared schemas-summary catalog cache

import { useMemo } from 'react';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { useSchemas as useSchemasCatalog } from '@/gradian-ui/schema-manager/hooks/use-schemas';
import { getSystemSectionFields } from '@/gradian-ui/form-builder/configs/system-section-fields';

export interface Schema {
  id: string;
  singular_name: string;
  plural_name: string;
  description?: string;
  fieldsCount?: number;
  hasRawSchemaFields?: boolean;
  fields?: Array<{
    id: string;
    name: string;
    label: string;
    type?: string;
    component?: string;
    description?: string;
    placeholder?: string | Array<Record<string, string>>;
    options?: Array<{ id?: string; label: string; value?: string; disabled?: boolean; icon?: string; color?: string }>;
    targetSchema?: string;
    sourceUrl?: string;
    queryParams?: Record<string, string | number | boolean | null | undefined>;
    sourceColumnRoles?: Array<{ column: string; role?: string }>;
    columnMap?: Record<string, unknown>;
    pageSize?: number;
    sortType?: 'ASC' | 'DESC' | null;
    referenceSchema?: string;
    referenceRelationTypeId?: string;
    referenceEntityId?: string;
    metadata?: Record<string, unknown>;
    [key: string]: unknown;
  }>;
}

function normalizeSchemaField(field: Record<string, any>) {
  return {
    ...field,
    id: String(field.id ?? field.name ?? ''),
    name: String(field.name ?? field.id ?? ''),
    label: String(field.label ?? field.name ?? field.id ?? ''),
    type: field.type,
    component: field.component,
    description: field.description,
    placeholder: field.placeholder,
    options: Array.isArray(field.options)
      ? field.options.map((option: any) => ({
          ...option,
          id: option?.id,
          label: option?.label ?? option?.value ?? option?.id ?? '',
          value: option?.value,
          disabled: option?.disabled,
          icon: option?.icon,
          color: option?.color,
        }))
      : undefined,
    targetSchema: typeof field.targetSchema === 'string' ? field.targetSchema : undefined,
    sourceUrl: typeof field.sourceUrl === 'string' ? field.sourceUrl : undefined,
    queryParams:
      field.queryParams && typeof field.queryParams === 'object' ? field.queryParams : undefined,
    sourceColumnRoles: Array.isArray(field.sourceColumnRoles) ? field.sourceColumnRoles : undefined,
    columnMap: field.columnMap && typeof field.columnMap === 'object' ? field.columnMap : undefined,
    pageSize: typeof field.pageSize === 'number' ? field.pageSize : undefined,
    sortType: field.sortType ?? undefined,
    referenceSchema: typeof field.referenceSchema === 'string' ? field.referenceSchema : undefined,
    referenceRelationTypeId:
      typeof field.referenceRelationTypeId === 'string' ? field.referenceRelationTypeId : undefined,
    referenceEntityId: typeof field.referenceEntityId === 'string' ? field.referenceEntityId : undefined,
    metadata: field.metadata && typeof field.metadata === 'object' ? field.metadata : undefined,
  };
}

function normalizeSchema(raw: FormSchema): Schema {
  const schemaName =
    raw.singular_name ??
    raw.name ??
    raw.title ??
    raw.plural_name ??
    raw.id;

  const baseFields = Array.isArray(raw.fields)
    ? raw.fields.map((field) => normalizeSchemaField(field as unknown as Record<string, any>))
    : [];

  const systemFields = getSystemSectionFields(raw, { isForce: true })
    .map((entry) => entry.field)
    .filter((field) => typeof field?.name === 'string' && field.name.length > 0)
    .map((field) => normalizeSchemaField(field as unknown as Record<string, any>));

  const mergedFields = [...baseFields];
  const seenFieldKeys = new Set(baseFields.map((field) => `${field.id}::${field.name}`));
  systemFields.forEach((field) => {
    const key = `${field.id}::${field.name}`;
    if (seenFieldKeys.has(key)) return;
    seenFieldKeys.add(key);
    mergedFields.push(field);
  });

  return {
    id: raw.id,
    singular_name: schemaName,
    plural_name: raw.plural_name ?? raw.title ?? schemaName,
    description: raw.description,
    fieldsCount: typeof raw.fieldsCount === 'number' ? raw.fieldsCount : undefined,
    hasRawSchemaFields: Array.isArray(raw.fields) && raw.fields.length > 0,
    fields: mergedFields,
  };
}

/**
 * Business-rule schema list backed by the shared `/api/schemas?summary=true`
 * React Query + IndexedDB failover cache (same as sidebar / apps).
 */
export function useSchemas() {
  const {
    schemas: catalogSchemas,
    isLoading,
    error,
    refetch,
  } = useSchemasCatalog({
    summary: true,
    callerName: 'business-rule-engine.useSchemas',
  });

  const schemas = useMemo(
    () => (Array.isArray(catalogSchemas) ? catalogSchemas.map(normalizeSchema) : []),
    [catalogSchemas],
  );

  return {
    schemas,
    isLoading,
    error: error
      ? error instanceof Error
        ? error.message
        : 'Failed to load schemas'
      : null,
    refetch: () => {
      void refetch();
    },
  };
}
