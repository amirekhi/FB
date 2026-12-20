'use client';

import { useState, useMemo, useEffect } from 'react';
import { Property } from '../types';
import { useSchemas, Schema } from '../hooks/useSchemas';
import { Badge } from '@/components/ui/badge';
import { getPropertyTypeDisplay } from '../utils/property-utils';
import { cn } from '@/gradian-ui/shared/utils';
import { Select } from '@/gradian-ui/form-builder/form-elements/components/Select';
import { getSchemaWithClientCache } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import { getSystemSectionFields } from '@/gradian-ui/form-builder/configs/system-section-fields';

interface SchemaFieldSelectorProps {
  value: Property | null;
  onChange: (property: Property | null) => void;
  defaultSchemaId?: string;
  lockedSchemaId?: string;
  excludePropertyId?: string;
  error?: string;
  required?: boolean;
  compact?: boolean;
  stackFieldBelowSchema?: boolean;
}

/**
 * Map schema field component/types to Property type
 */
function mapFieldTypeToPropertyType(
  component?: string,
  type?: string
): 'string' | 'number' | 'boolean' | 'array' | 'date' | 'object' {
  if (component) {
    switch (component) {
      case 'number':
        return 'number';
      case 'checkbox':
        return 'boolean';
      case 'checkbox-list':
      case 'multi-select':
        return 'array';
      case 'date':
      case 'datetime':
      case 'datetime-local':
        return 'date';
      default:
        return 'string';
    }
  }
  if (type) {
    switch (type.toLowerCase()) {
      case 'number':
      case 'numeric':
        return 'number';
      case 'boolean':
      case 'bool':
        return 'boolean';
      case 'date':
      case 'datetime':
        return 'date';
      case 'array':
        return 'array';
      default:
        return 'string';
    }
  }
  return 'string';
}

export function SchemaFieldSelector({
  value,
  onChange,
  defaultSchemaId,
  lockedSchemaId,
  excludePropertyId,
  error,
  required = false,
  compact = false,
  stackFieldBelowSchema = false,
}: SchemaFieldSelectorProps) {
  const { schemas, isLoading } = useSchemas();
  const [selectedSchema, setSelectedSchema] = useState<Schema | null>(
    value?.schemaId ? schemas.find((s) => s.id === value.schemaId) || null : null
  );
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(
    value?.fieldId || null
  );
  const [detailedSchemaFieldsById, setDetailedSchemaFieldsById] = useState<
    Record<string, NonNullable<Schema['fields']>>
  >({});
  const toSelectorFields = (rawFields: any[] | undefined) =>
    Array.isArray(rawFields)
      ? rawFields.map((field) => ({
          ...field,
          id: field.id,
          name: field.name ?? field.id,
          label: field.label ?? field.name ?? field.id,
          type: field.type,
          component: field.component,
          description: field.description,
          placeholder: typeof field.placeholder === 'string' ? field.placeholder : undefined,
          options: Array.isArray(field.options)
            ? field.options.map((option: any) => ({
                id: option.id,
                label: option.label ?? option.value ?? option.id ?? '',
                value: option.value,
                disabled: option.disabled,
                icon: option.icon,
                color: option.color,
              }))
            : undefined,
        }))
      : [];

  const appendSystemFields = (schema: any, fields: NonNullable<Schema['fields']>) => {
    const systemFields = getSystemSectionFields(schema, { isForce: true })
      .map((entry) => entry.field)
      .filter((field) => typeof field?.name === 'string' && field.name.length > 0)
      .map((field: any) => ({
        ...field,
        id: String(field.id || field.name),
        name: String(field.name),
        label: String(field.label || field.name),
        type: field.type,
        component: field.component,
        description: field.description,
        placeholder: typeof field.placeholder === 'string' ? field.placeholder : undefined,
        options: Array.isArray(field.options)
          ? field.options.map((option: any) => ({
              id: option?.id,
              label: option?.label ?? option?.value ?? option?.id ?? '',
              value: option?.value,
              disabled: option?.disabled,
              icon: option?.icon,
              color: option?.color,
            }))
          : undefined,
      }));

    const merged = [...fields];
    const seen = new Set(merged.map((field) => `${field.id}::${field.name}`));
    systemFields.forEach((field) => {
      const key = `${field.id}::${field.name}`;
      if (seen.has(key)) return;
      seen.add(key);
      merged.push(field);
    });
    return merged;
  };

  const ensureSchemaFieldsLoaded = async (schemaId: string) => {
    const detailed = await getSchemaWithClientCache(schemaId);
    const fields = appendSystemFields(detailed, toSelectorFields(detailed?.fields as any[] | undefined));
    if (fields.length > 0) {
      setDetailedSchemaFieldsById((prev) => ({ ...prev, [schemaId]: fields }));
    }
  };

  const shouldLoadDetailedSchemaFields = (schema: Schema): boolean => {
    return schema.hasRawSchemaFields !== true;
  };

  // Update selected schema and field when value changes externally
  useEffect(() => {
    if (value?.schemaId) {
      const schema = schemas.find((s) => s.id === value.schemaId);
      if (schema) {
        setSelectedSchema(schema);
        const detailedFields = detailedSchemaFieldsById[schema.id] ?? schema.fields ?? [];
        const matchedField =
          detailedFields.find((f) => f.id === value.fieldId) ??
          detailedFields.find((f) => f.name === value.name);
        setSelectedFieldId(matchedField?.id ?? null);
        if (shouldLoadDetailedSchemaFields(schema)) {
          void ensureSchemaFieldsLoaded(schema.id);
        }
      }
    } else {
      setSelectedFieldId(null);
    }
  }, [value?.schemaId, value?.name, value?.fieldId, schemas, detailedSchemaFieldsById]);

  useEffect(() => {
    if (lockedSchemaId) return;
    if (value?.schemaId) return;
    if (!defaultSchemaId) return;
    if (selectedSchema?.id === defaultSchemaId) return;
    const schema = schemas.find((s) => s.id === defaultSchemaId);
    if (!schema) return;
    setSelectedSchema(schema);
    setSelectedFieldId(null);
    if (shouldLoadDetailedSchemaFields(schema)) {
      void ensureSchemaFieldsLoaded(schema.id);
    }
  }, [defaultSchemaId, value?.schemaId, schemas, selectedSchema?.id]);

  useEffect(() => {
    if (!lockedSchemaId) return;
    const schema = schemas.find((s) => s.id === lockedSchemaId);
    if (!schema) return;
    if (selectedSchema?.id !== schema.id) {
      setSelectedSchema(schema);
    }
    if (shouldLoadDetailedSchemaFields(schema)) {
      void ensureSchemaFieldsLoaded(schema.id);
    }
    if (value?.schemaId && value.schemaId !== lockedSchemaId) {
      setSelectedFieldId(null);
      onChange(null);
    }
  }, [lockedSchemaId, schemas, selectedSchema?.id, value?.schemaId]);

  // Convert schemas to static items for picker
  const schemaStaticItems = useMemo(() => {
    return schemas
      .filter((schema) => {
        if (Array.isArray(schema.fields) && schema.fields.length > 0) return true;
        // summary cache payloads often include `fieldsCount` but omit full `fields`.
        if (typeof schema.fieldsCount === 'number') return schema.fieldsCount > 0;
        return true;
      })
      .map((schema) => ({
        id: schema.id,
        name: schema.singular_name || schema.id,
        title: schema.singular_name || schema.id,
        description: schema.description,
        plural_name: schema.plural_name,
      }));
  }, [schemas]);

  // Convert fields to static items for picker
  const fieldStaticItems = useMemo(() => {
    if (!selectedSchema) return [];
    const activeFields = detailedSchemaFieldsById[selectedSchema.id] ?? selectedSchema.fields;
    if (!activeFields) return [];

    return activeFields
      .filter((field) => {
        const propertyId = `${selectedSchema.id}.${field.name}`;
        return !excludePropertyId || propertyId !== excludePropertyId;
      })
      .map((field) => {
        const propertyType = mapFieldTypeToPropertyType(field.component, field.type);
        return {
          id: field.id,
          name: field.label || field.name,
          title: field.label || field.name,
          description: field.description,
          fieldName: field.name,
          fieldId: field.id,
          component: field.component,
          type: propertyType,
        };
      });
  }, [selectedSchema, excludePropertyId, detailedSchemaFieldsById]);

  const handleSchemaSelect = async (schemaId: string) => {
    const schema = schemas.find((s) => s.id === schemaId);
    
    if (schema) {
      setSelectedSchema(schema);
      setSelectedFieldId(null); // Clear field when schema changes
      onChange(null); // Clear property when schema changes

      if (shouldLoadDetailedSchemaFields(schema)) {
        await ensureSchemaFieldsLoaded(schema.id);
      }
    }
  };

  const handleFieldSelect = (fieldId: string) => {
    if (!selectedSchema) return;

    const activeFields = detailedSchemaFieldsById[selectedSchema.id] ?? selectedSchema.fields ?? [];
    const field =
      activeFields.find((f) => f.id === fieldId) ??
      activeFields.find((f) => f.name === fieldId);
    
    if (field) {
      const propertyType = mapFieldTypeToPropertyType(field.component, field.type);
      const property: Property = {
        id: `${selectedSchema.id}.${field.name}`,
        name: field.label || field.name,
        schemaName: selectedSchema.singular_name || selectedSchema.id,
        schemaId: selectedSchema.id,
        type: propertyType,
        path: `${selectedSchema.singular_name || selectedSchema.id}.${field.name}`,
        description: field.description || field.label,
        fieldId: field.id,
      };

      setSelectedFieldId(field.id);
      onChange(property);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-2">
        {!compact && (
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Property {required && <span className="text-red-500">*</span>}
          </label>
        )}
        <div className="text-xs text-slate-500">Loading schemas...</div>
      </div>
    );
  }

  const schemaSelectValue = lockedSchemaId || selectedSchema?.id || '';
  const fieldSelectValue = selectedFieldId || '';
  const selectedSchemaFields = selectedSchema
    ? detailedSchemaFieldsById[selectedSchema.id] ?? selectedSchema.fields
    : undefined;
  const hasSelectedSchemaFields =
    Array.isArray(selectedSchemaFields) && selectedSchemaFields.length > 0;

  return (
    <div className="space-y-2">
      {!compact && (
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
          Property {required && <span className="text-red-500">*</span>}
        </label>
      )}
      <div className={cn('gap-2', stackFieldBelowSchema ? 'flex flex-col' : 'flex')}>
        {/* Schema Select */}
        <Select
          options={schemaStaticItems.map((schema) => ({
            id: schema.id,
            value: schema.id,
            label: schema.name,
          }))}
          value={schemaSelectValue}
          onValueChange={handleSchemaSelect}
          disabled={Boolean(lockedSchemaId)}
          placeholder="Select schema..."
          allowClear={false}
          config={{ name: `schema-select-${value?.id || 'new'}`, label: '' }}
          size={compact ? 'sm' : 'md'}
          className={cn(error ? 'border-red-500' : '')}
        />

        {/* Field Select */}
        <Select
          options={fieldStaticItems.map((field) => ({
            id: field.id,
            value: field.id,
            label: field.name,
          }))}
          value={fieldSelectValue}
          onValueChange={handleFieldSelect}
          disabled={!selectedSchema || !hasSelectedSchemaFields}
          placeholder={
            !selectedSchema
              ? 'Select schema first'
              : hasSelectedSchemaFields
                ? 'Select field...'
                : 'No cached fields for this schema'
          }
          allowClear={false}
          config={{ name: `field-select-${selectedSchema?.id || 'none'}`, label: '' }}
          size={compact ? 'sm' : 'md'}
          className={cn(error ? 'border-red-500' : '', !selectedSchema ? 'opacity-50' : '')}
        />
      </div>
      {value && !compact && (
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Badge variant="outline" className="text-xs py-0">
            {getPropertyTypeDisplay(value.type)}
          </Badge>
          {value.description && <span className="truncate">{value.description}</span>}
        </div>
      )}
      {error && <div className="text-xs text-red-500">{error}</div>}
    </div>
  );
}
