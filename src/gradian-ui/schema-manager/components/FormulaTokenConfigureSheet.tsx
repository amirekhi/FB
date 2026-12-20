'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select } from '@/gradian-ui/form-builder/form-elements/components/Select';
import type { FormulaSegment } from '@/gradian-ui/formula-engine/utils/formula-segment-utils';
import type { FormField } from '../types/form-schema';
import type { KeyValueInputItem } from '@/gradian-ui/form-builder/form-elements/components/KeyValueInput';
import type { AggregationType } from '@/gradian-ui/shared/hooks/use-aggregation-types';
import {
  filterAggregationTypesForChecklistComponent,
  resolveChecklistRowComponentType,
} from '@/gradian-ui/form-builder/form-elements/utils/key-value-aggregation.utils';
import {
  buildOutgoingRelationKindSelectOptions,
  outgoingRelationKindSelectValue,
  parseOutgoingRelationKindSelectValue,
  type OutgoingRelationKind,
} from '@/gradian-ui/shared/domain/utils/outgoing-relation-kinds.util';
import { getT, getDefaultLanguage, resolveDisplayLabel, resolveFromTranslationsArray } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { cn } from '@/gradian-ui/shared/utils';

export type FormulaConfigureTarget = {
  itemId: string;
  segment: Extract<FormulaSegment, { type: 'variable' }>;
};

interface FormulaTokenConfigureSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: FormulaConfigureTarget | null;
  allSchemaFields: FormField[];
  checklistByRefId: Record<string, KeyValueInputItem[]>;
  relationOutgoingKinds: OutgoingRelationKind[];
  targetFieldsBySchemaId: Record<string, FormField[]>;
  aggregationTypes: AggregationType[];
  onApply: (itemId: string, segment: Extract<FormulaSegment, { type: 'variable' }>) => void;
}

function resolveChecklistRowOptionLabel(
  row: KeyValueInputItem,
  language: string,
  defaultLang: string,
): string {
  const key = String(row.key ?? '').trim();
  const label = resolveDisplayLabel(row.label, language, defaultLang) || key;
  const componentType = String(row.componentType ?? '').trim();
  return componentType ? `${label} (${componentType})` : label;
}

export function FormulaTokenConfigureSheet({
  open,
  onOpenChange,
  target,
  allSchemaFields,
  checklistByRefId,
  relationOutgoingKinds,
  targetFieldsBySchemaId,
  aggregationTypes,
  onApply,
}: FormulaTokenConfigureSheetProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const [draftSegment, setDraftSegment] = useState<Extract<FormulaSegment, { type: 'variable' }> | null>(
    null,
  );

  useEffect(() => {
    if (open && target) {
      setDraftSegment({ ...target.segment });
    } else if (!open) {
      setDraftSegment(null);
    }
  }, [open, target]);

  const draft = draftSegment;

  const fieldMeta = useMemo(() => {
    if (!draft?.fieldName) return null;
    return allSchemaFields.find((f) => f.name === draft.fieldName) ?? null;
  }, [allSchemaFields, draft]);

  const checklistRows = useMemo(() => {
    if (!fieldMeta) return [] as KeyValueInputItem[];
    const validation = fieldMeta.validation as Record<string, unknown> | undefined;
    const refId =
      (validation?.referenceEntityId as string | undefined) ??
      (fieldMeta as { referenceEntityId?: string }).referenceEntityId;
    return refId ? checklistByRefId[refId] ?? [] : [];
  }, [fieldMeta, checklistByRefId]);

  const checklistOptions = useMemo(
    () =>
      checklistRows
        .map((row) => {
          const value = String(row.key ?? '').trim();
          if (!value) return null;
          return {
            value,
            label: resolveChecklistRowOptionLabel(row, language, defaultLang),
          };
        })
        .filter((option): option is { value: string; label: string } => option != null),
    [checklistRows, language, defaultLang],
  );

  const relationPairValue = useMemo(() => {
    if (draft?.contextKey !== 'relation' || !draft.path[0] || !draft.path[1]) return '';
    const match = relationOutgoingKinds.find(
      (k) => k.targetSchema === draft.path[0] && k.relationTypeId === draft.path[1],
    );
    return outgoingRelationKindSelectValue({
      targetSchema: draft.path[0],
      relationTypeId: draft.path[1],
      fieldId: match?.fieldId,
    });
  }, [draft, relationOutgoingKinds]);

  const relationOptions = useMemo(
    () =>
      buildOutgoingRelationKindSelectOptions(relationOutgoingKinds, (kind) => {
        const base = `${kind.targetSchema} · ${kind.relationTypeId}`;
        const fieldId = String(kind.fieldId ?? '').trim();
        if (!fieldId) return base;
        const fieldLabel =
          resolveFromTranslationsArray(kind.field, language, defaultLang) || fieldId;
        return `${base} · ${fieldLabel}`;
      }),
    [relationOutgoingKinds, language, defaultLang],
  );

  if (!open || !target || !draft) return null;

  const update = (patch: Partial<Extract<FormulaSegment, { type: 'variable' }>>) => {
    setDraftSegment((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const targetFields =
    draft.contextKey === 'relation' && draft.path[0]
      ? targetFieldsBySchemaId[draft.path[0]] ?? []
      : [];

  const subFieldComponentType = resolveChecklistRowComponentType(
    checklistRows,
    draft.keyValueSubField ?? '',
  );

  const filteredAggs =
    draft.contextKey === 'formData' && draft.keyValueSubField
      ? filterAggregationTypesForChecklistComponent(aggregationTypes, subFieldComponentType)
      : aggregationTypes;

  const configureTitle = getT(TRANSLATION_KEYS.SCHEMA_FORMULA_CONFIGURE_TOKEN, language, defaultLang);
  const labelRelation = getT(TRANSLATION_KEYS.SCHEMA_FORMULA_RELATION, language, defaultLang);
  const labelField = getT(TRANSLATION_KEYS.SCHEMA_FORMULA_FIELD, language, defaultLang);
  const labelChecklistKey = getT(TRANSLATION_KEYS.SCHEMA_FORMULA_CHECKLIST_KEY, language, defaultLang);
  const labelAggregation = getT(TRANSLATION_KEYS.SCHEMA_FORMULA_AGGREGATION, language, defaultLang);
  const buttonSave = getT(TRANSLATION_KEYS.BUTTON_SAVE, language, defaultLang);
  const buttonCancel = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang);

  const handleSave = () => {
    onApply(target.itemId, draft);
    onOpenChange(false);
  };

  const handleCancel = () => {
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideCloseButton
        className={cn(
          'flex max-h-[min(85vh,520px)] w-[min(96vw,28rem)] flex-col gap-0 overflow-hidden rounded-2xl border border-slate-200/90 p-0 shadow-xl',
          'dark:border-slate-700',
        )}
      >
        <DialogHeader className="shrink-0 border-b border-slate-100 px-4 pb-3 pt-4 dark:border-slate-800">
          <DialogTitle className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            {configureTitle}
          </DialogTitle>
          <DialogDescription className="text-sm text-slate-600 dark:text-slate-400">
            {fieldMeta?.label
              ? resolveDisplayLabel(fieldMeta.label, language, defaultLang) || fieldMeta.name
              : draft.fieldName || configureTitle}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <div className="space-y-4">
            {draft.contextKey === 'relation' && (
              <>
                <Select
                  config={{ name: 'formula-relation', label: labelRelation }}
                  value={relationPairValue || undefined}
                  onValueChange={(combined) => {
                    const parsed = parseOutgoingRelationKindSelectValue(combined);
                    if (!parsed) return;
                    update({
                      path: [parsed.targetSchema, parsed.relationTypeId, draft.path[2] ?? ''],
                      fieldName: draft.path[2] ?? '',
                    });
                  }}
                  options={relationOptions}
                  enableSearch={relationOptions.length > 8}
                  contentClassName="z-10053"
                />
                <Select
                  config={{ name: 'formula-relation-field', label: labelField }}
                  value={draft.path[2] || undefined}
                  onValueChange={(fieldName) =>
                    update({ path: [draft.path[0], draft.path[1], fieldName], fieldName })
                  }
                  options={targetFields.map((f) => ({
                    value: f.name,
                    label: resolveDisplayLabel(f.label, language, defaultLang) || f.name,
                  }))}
                  enableSearch={targetFields.length > 8}
                  contentClassName="z-10053"
                />
              </>
            )}

            {(draft.contextKey === 'formData' || draft.contextKey === 'relation') &&
              (checklistOptions.length > 0 || draft.keyValueSubField) && (
                <Select
                  config={{ name: 'formula-checklist-key', label: labelChecklistKey }}
                  value={draft.keyValueSubField || undefined}
                  onValueChange={(keyValueSubField) => update({ keyValueSubField })}
                  options={checklistOptions}
                  enableSearch={checklistOptions.length > 8}
                  contentClassName="z-10053"
                />
              )}

            <Select
              config={{ name: 'formula-aggregation', label: labelAggregation }}
              value={draft.aggregation || undefined}
              onValueChange={(aggregation) => update({ aggregation })}
              options={filteredAggs.map((a) => ({
                value: a.name,
                label: a.title || a.name,
              }))}
              enableSearch={filteredAggs.length > 8}
              contentClassName="z-10053"
            />
          </div>
        </div>

        <DialogFooter className="shrink-0 gap-2 border-t border-slate-100 px-4 py-3 dark:border-slate-800 sm:justify-end">
          <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={handleCancel}>
            {buttonCancel}
          </Button>
          <Button type="button" className="w-full sm:w-auto" onClick={handleSave}>
            {buttonSave}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
