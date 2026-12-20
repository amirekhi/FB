'use client';

import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { FieldThresholdBuilder } from '@/gradian-ui/schema-manager/components/FieldThresholdBuilder';
import type {
  FieldValidationThreshold,
  FormField,
  FormSchema,
} from '@/gradian-ui/schema-manager/types/form-schema';
import {
  readFieldThresholdRange,
  readFieldThresholds,
} from '@/gradian-ui/form-builder/form-elements/utils/field-threshold-utils';
import { prepareSchemaSyncPayloadAsync } from '@/gradian-ui/schema-manager/utils/builder-utils';
import { clearSchemaCacheEverywhere } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { useLanguageStore } from '@/stores/language.store';
import {
  getDefaultLanguage,
  getT,
} from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { toast } from '@/components/ui/sonner';
import { listQuadrantNumericFields, resolveFieldLabel } from './quadrant-schema.util';

type FieldThresholdDraft = {
  thresholds: FieldValidationThreshold[];
  thresholdRange: { min: number; max: number };
};

type NumericPair = {
  id: string;
  a: FormField;
  b: FormField;
};

function fieldKey(field: FormField): string {
  return field.id || field.name;
}

function pairId(a: FormField, b: FormField): string {
  return `${fieldKey(a)}__${fieldKey(b)}`;
}

function buildNumericPairs(fields: FormField[]): NumericPair[] {
  const pairs: NumericPair[] = [];
  for (let i = 0; i < fields.length; i++) {
    for (let j = i + 1; j < fields.length; j++) {
      const a = fields[i]!;
      const b = fields[j]!;
      pairs.push({ id: pairId(a, b), a, b });
    }
  }
  return pairs;
}

function buildDraftMap(fields: FormField[]): Record<string, FieldThresholdDraft> {
  const next: Record<string, FieldThresholdDraft> = {};
  for (const field of fields) {
    const key = fieldKey(field);
    const validation = field.validation as Record<string, unknown> | undefined;
    next[key] = {
      thresholds: readFieldThresholds(validation),
      thresholdRange: readFieldThresholdRange(validation),
    };
  }
  return next;
}

export type QuadrantConfigDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schema: FormSchema;
  canEdit: boolean;
  /** Prefer opening on the tab that includes these axis fields. */
  initialXFieldKey?: string | null;
  initialYFieldKey?: string | null;
  /**
   * When true (default), PUT the schema to Genora.
   * When false, only call `onSaved` so the schema builder can keep a local draft.
   */
  persist?: boolean;
  onSaved?: (schema: FormSchema) => void | Promise<void>;
};

export function QuadrantConfigDialog({
  open,
  onOpenChange,
  schema,
  canEdit,
  initialXFieldKey,
  initialYFieldKey,
  persist = true,
  onSaved,
}: QuadrantConfigDialogProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const numericFields = useMemo(() => listQuadrantNumericFields(schema), [schema]);
  const pairs = useMemo(() => buildNumericPairs(numericFields), [numericFields]);

  const [draftByField, setDraftByField] = useState<Record<string, FieldThresholdDraft>>({});
  const [activeTab, setActiveTab] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const map = buildDraftMap(numericFields);
    setDraftByField(map);

    const x = initialXFieldKey?.trim() || '';
    const y = initialYFieldKey?.trim() || '';
    const preferred =
      pairs.find(
        (p) =>
          (fieldKey(p.a) === x && fieldKey(p.b) === y) ||
          (fieldKey(p.a) === y && fieldKey(p.b) === x) ||
          (p.a.name === x && p.b.name === y) ||
          (p.a.name === y && p.b.name === x),
      )?.id ||
      pairs[0]?.id ||
      '';
    setActiveTab(preferred);
  }, [open, numericFields, pairs, initialXFieldKey, initialYFieldKey]);

  const title =
    getT(TRANSLATION_KEYS.QUADRANT_CONFIG_TITLE, language, defaultLang) || 'Quadrant config';
  const description =
    getT(TRANSLATION_KEYS.QUADRANT_CONFIG_DESC, language, defaultLang) ||
    'Set color and label bands for each numeric field combination used on the quadrant.';
  const saveLabel = getT(TRANSLATION_KEYS.BUTTON_SAVE, language, defaultLang) || 'Save';
  const cancelLabel = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang) || 'Cancel';

  const patchField = (key: string, patch: Partial<FieldThresholdDraft>) => {
    setDraftByField((prev) => ({
      ...prev,
      [key]: {
        thresholds: prev[key]?.thresholds ?? [],
        thresholdRange: prev[key]?.thresholdRange ?? { min: 0, max: 100 },
        ...patch,
      },
    }));
  };

  const handleSave = async () => {
    if (!canEdit) return;
    setSaving(true);
    try {
      const fields = (schema.fields ?? []).map((field) => {
        const key = fieldKey(field);
        const draft = draftByField[key];
        if (!draft) return field;
        return {
          ...field,
          validation: {
            ...field.validation,
            thresholds: draft.thresholds.length > 0 ? draft.thresholds : undefined,
            thresholdRange: draft.thresholdRange,
          },
        };
      });
      const nextSchema: FormSchema = { ...schema, fields };

      if (persist) {
        if (!schema.id) {
          throw new Error('Schema id is required to save quadrant config');
        }
        const schemaToSave = await prepareSchemaSyncPayloadAsync(nextSchema);
        const { id: _schemaId, ...payload } = schemaToSave;
        const result = await apiRequest(`/api/schemas/${encodeURIComponent(schema.id)}`, {
          method: 'PUT',
          body: payload,
          callerName: 'QuadrantConfigDialog',
        });
        if (!result.success) {
          throw new Error(result.error || 'Failed to save quadrant config');
        }
        await clearSchemaCacheEverywhere();
      }

      await onSaved?.(nextSchema);
      toast.success(
        getT(TRANSLATION_KEYS.QUADRANT_CONFIG_SAVED, language, defaultLang) ||
          'Quadrant config saved',
      );
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save quadrant config');
    } finally {
      setSaving(false);
    }
  };

  const renderFieldBuilder = (field: FormField) => {
    const key = fieldKey(field);
    const draft = draftByField[key] ?? {
      thresholds: [],
      thresholdRange: { min: 0, max: 100 },
    };
    return (
      <FieldThresholdBuilder
        title={resolveFieldLabel(field, language, defaultLang, schema)}
        thresholds={draft.thresholds}
        overallMin={draft.thresholdRange.min}
        overallMax={draft.thresholdRange.max}
        onOverallRangeChange={(range) =>
          patchField(key, { thresholdRange: range, thresholds: [] })
        }
        onChange={(next) => patchField(key, { thresholds: next })}
        readOnly={!canEdit}
      />
    );
  };

  return (
    <Modal
      isOpen={open}
      onClose={() => onOpenChange(false)}
      title={title}
      description={description}
      size="xl"
      enableMaximize
      fillBodyHeight
      closeOnOutsideClick={!saving}
      actions={
        canEdit ? (
          <>
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              {cancelLabel}
            </Button>
            <Button
              type="button"
              className="rounded-xl"
              disabled={saving || pairs.length === 0}
              onClick={() => void handleSave()}
            >
              {saving ? `${saveLabel}…` : saveLabel}
            </Button>
          </>
        ) : undefined
      }
    >
      {pairs.length === 0 ? (
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {getT(TRANSLATION_KEYS.QUADRANT_CONFIG_NO_FIELDS, language, defaultLang) ||
            'No numeric fields available.'}
        </p>
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex min-h-0 flex-1 flex-col">
          <TabsList className="mb-3 flex h-auto w-full flex-wrap justify-start gap-1 bg-slate-100 p-1 dark:bg-slate-800">
            {pairs.map((pair) => {
              const aKey = fieldKey(pair.a);
              const bKey = fieldKey(pair.b);
              const hasBands =
                (draftByField[aKey]?.thresholds.length ?? 0) > 0 ||
                (draftByField[bKey]?.thresholds.length ?? 0) > 0;
              return (
                <TabsTrigger
                  key={pair.id}
                  value={pair.id}
                  className="rounded-lg px-3 py-1.5 text-xs data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 dark:data-[state=active]:text-slate-100"
                >
                  {resolveFieldLabel(pair.a, language, defaultLang, schema)}
                  {' × '}
                  {resolveFieldLabel(pair.b, language, defaultLang, schema)}
                  {hasBands ? (
                    <span className="ms-1.5 inline-block size-1.5 rounded-full bg-pitch-violet-500" />
                  ) : null}
                </TabsTrigger>
              );
            })}
          </TabsList>
          {pairs.map((pair) => (
            <TabsContent
              key={pair.id}
              value={pair.id}
              className="mt-0 min-h-0 flex-1 space-y-6 overflow-y-auto focus-visible:outline-none"
            >
              {renderFieldBuilder(pair.a)}
              {renderFieldBuilder(pair.b)}
            </TabsContent>
          ))}
        </Tabs>
      )}
    </Modal>
  );
}

QuadrantConfigDialog.displayName = 'QuadrantConfigDialog';
