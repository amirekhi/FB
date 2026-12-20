'use client';

import { useMemo } from 'react';
import { Label } from '@/components/ui/label';
import { TextInput, NumberInput, Switch, Select, DateInput, ColorPicker } from '@/gradian-ui/form-builder/form-elements';
import { getComponentConfigSchema, mapComponentTypeToId, ComponentConfigField } from '@/gradian-ui/shared/components/component-registry';
import { SlidersHorizontal } from 'lucide-react';

interface ComponentConfigEditorProps {
  componentType: string;
  config: Record<string, any> | undefined;
  onChange: (config: Record<string, any>) => void;
}

export function ComponentConfigEditor({ componentType, config = {}, onChange }: ComponentConfigEditorProps) {
  const configSchema = useMemo(() => {
    const componentId = mapComponentTypeToId(componentType);
    return getComponentConfigSchema(componentId);
  }, [componentType]);

  const displayConfig = useMemo(() => {
    const next = { ...config };
    if (
      next.showThousandSeparator === undefined &&
      next.useThousandSeparator !== undefined
    ) {
      next.showThousandSeparator = next.useThousandSeparator;
    }
    return next;
  }, [config]);

  if (!configSchema || !configSchema.fields || configSchema.fields.length === 0) {
    return null;
  }

  const handleFieldChange = (fieldName: string, value: any, field?: ComponentConfigField) => {
    const newConfig = { ...displayConfig };
    if (value === '' || value === null || value === undefined) {
      delete newConfig[fieldName];
    } else if (field?.type === 'boolean' && field.defaultValue === value) {
      delete newConfig[fieldName];
    } else {
      newConfig[fieldName] = value;
    }
    if (fieldName === 'showThousandSeparator') {
      delete newConfig.useThousandSeparator;
    }
    onChange(newConfig);
  };

  const renderFieldHeader = (field: ComponentConfigField) => (
    <div className="mb-2">
      <Label className="block text-xs font-semibold text-slate-800 dark:text-slate-100">{field.label}</Label>
      {field.description ? <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">{field.description}</p> : null}
    </div>
  );

  const fieldCardClasses =
    'space-y-2 rounded-xl border border-white/70 bg-white/85 p-3 shadow-sm backdrop-blur-sm dark:border-slate-800/80 dark:bg-slate-950/75';

  const renderField = (field: ComponentConfigField) => {
    const currentValue = displayConfig[field.name] ?? field.defaultValue;

    switch (field.type) {
      case 'boolean':
        return (
          <div key={field.name} className={fieldCardClasses}>
            <Switch
              config={{ name: `config-${field.name}`, label: field.label }}
              checked={Boolean(currentValue)}
              onChange={(checked) => handleFieldChange(field.name, checked, field)}
            />
            {field.description ? <p className="text-xs text-slate-500 dark:text-slate-400">{field.description}</p> : null}
          </div>
        );

      case 'number':
        return (
          <div key={field.name} className={fieldCardClasses}>
            {renderFieldHeader(field)}
            <NumberInput
              config={{ name: `config-${field.name}`, label: '' }}
              value={currentValue ?? ''}
              onChange={(value) => handleFieldChange(field.name, value === '' ? undefined : value)}
              min={field.min}
              max={field.max}
              step={field.step}
              className="h-9"
            />
          </div>
        );

      case 'string':
        return (
          <div key={field.name} className={fieldCardClasses}>
            {renderFieldHeader(field)}
            <TextInput
              config={{ name: `config-${field.name}`, label: '', placeholder: field.description }}
              value={
                Array.isArray(currentValue)
                  ? currentValue.join(', ')
                  : (currentValue ?? '')
              }
              onChange={(value) => handleFieldChange(field.name, value || undefined)}
              className="h-9"
            />
          </div>
        );

      case 'date':
        return (
          <div key={field.name} className={fieldCardClasses}>
            {renderFieldHeader(field)}
            <DateInput
              config={{ name: `config-${field.name}`, label: '' }}
              value={currentValue ?? ''}
              onChange={(value) => handleFieldChange(field.name, value || undefined)}
              className="h-9"
            />
          </div>
        );

      case 'select':
        return (
          <div key={field.name} className={fieldCardClasses}>
            {renderFieldHeader(field)}
            <Select
              value={currentValue ?? field.defaultValue ?? ''}
              onValueChange={(value) => handleFieldChange(field.name, value || undefined)}
              options={field.options || []}
            />
          </div>
        );

      case 'color':
        return (
          <div key={field.name} className={fieldCardClasses}>
            {renderFieldHeader(field)}
            <ColorPicker
              config={{ name: `config-${field.name}`, label: '' }}
              value={currentValue ?? field.defaultValue ?? ''}
              onChange={(value: string) => handleFieldChange(field.name, value || undefined)}
            />
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="mt-2">
      <div className="space-y-4 rounded-2xl border border-violet-200/70 bg-linear-to-br from-violet-50/90 via-white to-cyan-50/40 p-3 shadow-sm dark:border-violet-900/45 dark:from-violet-950/30 dark:via-slate-950 dark:to-cyan-950/15">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-white/80 p-2 shadow-sm ring-1 ring-violet-100 dark:bg-slate-950/80 dark:ring-violet-900/50">
            <SlidersHorizontal className="h-4 w-4 text-violet-600 dark:text-violet-300" />
          </div>
          <div className="flex-1">
            <Label className="mb-1 block text-sm font-semibold text-slate-900 dark:text-slate-100">
              Component validation
            </Label>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Configure component-specific validation and behavior from the component registry.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 pt-1 md:grid-cols-2">
          {configSchema.fields.map(renderField)}
        </div>
      </div>
    </div>
  );
}

