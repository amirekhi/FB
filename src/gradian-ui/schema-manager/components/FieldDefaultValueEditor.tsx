'use client';

import { useEffect, useMemo, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { FormElementFactory, Label, TextInput } from '@/gradian-ui/form-builder/form-elements';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import type { FormField } from '../types/form-schema';
import {
  componentSupportsDefaultValue,
  fieldHasDefaultValue,
} from '../utils/field-default-value-utils';
import { isDynamicDefaultTemplate } from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import { cn } from '@/gradian-ui/shared/utils';
import { DynamicContextTutorialDialog } from './DynamicContextTutorialDialog';

export interface FieldDefaultValueEditorProps {
  field: Partial<FormField>;
  onChange: (value: unknown) => void;
  className?: string;
}

function buildPreviewField(field: Partial<FormField>): FormField {
  return {
    id: field.id ?? 'default-value-preview',
    name: field.name ?? 'defaultValuePreview',
    label: field.label ?? 'Default value',
    sectionId: field.sectionId ?? 'preview',
    component: (field.component ?? 'text') as FormField['component'],
    ...field,
    disabled: false,
    readonly: false,
    validation: {
      ...field.validation,
      required: false,
    },
  };
}

export function FieldDefaultValueEditor({
  field,
  onChange,
  className,
}: FieldDefaultValueEditorProps) {
  const component = field.component;

  const previewField = useMemo(() => buildPreviewField(field), [field]);
  const isSlider = (component ?? '').toLowerCase().replace(/_/g, '-') === 'slider';
  const looksLikeTemplate = isDynamicDefaultTemplate(field.defaultValue);
  const [useTemplate, setUseTemplate] = useState(looksLikeTemplate);
  const [tutorialOpen, setTutorialOpen] = useState(false);

  useEffect(() => {
    setUseTemplate(looksLikeTemplate);
  }, [looksLikeTemplate, field.id, field.name]);

  if (!componentSupportsDefaultValue(component)) {
    return null;
  }

  const hasDefault = fieldHasDefaultValue(field);
  const templateText =
    typeof field.defaultValue === 'string'
      ? field.defaultValue
      : looksLikeTemplate
        ? String(field.defaultValue)
        : '';

  const applyTemplate = (template: string) => {
    setUseTemplate(true);
    onChange(template);
  };

  return (
    <section
      className={cn(
        'space-y-3 rounded-2xl border border-emerald-200/70 bg-emerald-50/35 p-3 shadow-sm',
        'dark:border-emerald-900/45 dark:bg-emerald-950/20',
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Label className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Default value
          </Label>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Initial value when a new record is created. Use a static control or a dynamic template.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => setTutorialOpen(true)}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Template tutorial
          </Button>
          {hasDefault ? (
            <Button type="button" variant="outline" size="sm" onClick={() => onChange(undefined)}>
              Clear default
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200/60 bg-white/70 px-3 py-2 dark:border-emerald-900/40 dark:bg-slate-950/40">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-800 dark:text-slate-100">Dynamic template</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {'{{now}}'}, {'{{appContext.currentUser}}'}, {'{{formData.*}}'} — open the tutorial for
            full samples by type.
          </p>
        </div>
        <Switch
          checked={useTemplate}
          onCheckedChange={(checked) => {
            setUseTemplate(checked);
            if (checked) {
              onChange(
                typeof field.defaultValue === 'string' && field.defaultValue.includes('{{')
                  ? field.defaultValue
                  : '',
              );
            } else if (typeof field.defaultValue === 'string' && field.defaultValue.includes('{{')) {
              onChange(undefined);
            }
          }}
          aria-label="Use dynamic template for default value"
        />
      </div>

      {useTemplate ? (
        <TextInput
          config={{
            name: 'default-value-template',
            label: 'Template',
            placeholder: '{{now}} or {{appContext.currentUser}}',
          }}
          value={templateText}
          onChange={(next) => {
            const text = typeof next === 'string' ? next : '';
            onChange(text.trim() === '' ? undefined : text);
          }}
        />
      ) : (
        <FormElementFactory
          field={previewField}
          value={isSlider ? (field.defaultValue ?? null) : field.defaultValue}
          onChange={(next) => {
            if (isSlider && (next === null || next === undefined)) {
              onChange(undefined);
              return;
            }
            onChange(next);
          }}
          disabled={false}
          required={false}
        />
      )}

      <DynamicContextTutorialDialog
        open={tutorialOpen}
        onOpenChange={setTutorialOpen}
        component={component}
        onInsertTemplate={applyTemplate}
      />
    </section>
  );
}
