'use client';

import { useEffect, useMemo, useState, useCallback } from 'react';
import type { CSSProperties } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { SortableSelectorItem } from '@/gradian-ui/form-builder/form-elements';
import { FormSchema, CardSection, FormField } from '../types/form-schema';
import { Pencil, Trash2, GripVertical } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { motion, AnimatePresence } from 'framer-motion';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { CardSectionEditor } from './CardSectionEditor';
import { AddButtonFull } from '@/gradian-ui/form-builder/form-elements/components/AddButtonFull';
import { ConfirmationMessage } from '@/gradian-ui/form-builder';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  getT,
  getDefaultLanguage,
  resolveFromTranslationsArray,
  isTranslationArray,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { cn } from '@/gradian-ui/shared/utils';
import { ensureKebabCase } from '@/gradian-ui/shared/utils/text-utils';
import { getSectionTranslatedTitle, getSchemaTranslatedPluralName } from '../utils/schema-utils';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { getSchemaWithClientCache } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import { useAggregationTypes, type AggregationType } from '@/gradian-ui/shared/hooks/use-aggregation-types';
import {
  METRIC_CARD_GRADIENT_CLASSES,
  METRIC_CARD_ICON_COLOR_CLASSES,
  normalizeMetricCardColor,
  getMetricCardTextColorParts,
} from '@/gradian-ui/shared/utils/metric-card-style-maps';
import { AggregationSymbolIcon } from '@/gradian-ui/data-display/utils/aggregation-symbol-icon';
import type { RelationCalculationSpec } from '@/gradian-ui/shared/types/relation-calculation-spec';
import { MAX_RELATION_CALCULATION_SPECS } from '@/gradian-ui/shared/types/relation-calculation-spec';
import { isRelationRowCountAggregation } from '@/gradian-ui/shared/utils/relation-calculation-merge.util';
import {
  isKeyValueFieldComponent,
  filterAggregationTypesForChecklistComponent,
  resolveChecklistRowComponentType,
} from '@/gradian-ui/form-builder/form-elements/utils/key-value-aggregation.utils';
import { resolveKeyValueInputFieldProps } from '@/gradian-ui/form-builder/form-elements/utils/key-value-field-config';
import { useChecklistGroupsByRefIds } from '@/gradian-ui/form-builder/form-elements/hooks/use-checklist-group-rows';
import { resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import type { KeyValueInputItem } from '@/gradian-ui/form-builder/form-elements/components/KeyValueInput';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { DND_POINTER_SENSOR_OPTIONS } from '@/gradian-ui/shared/utils/dnd-kit-sensors';

/** Select value when counting related rows with no target field (`count` / `countdistinct`). */
const RELATION_ROW_COUNT_FIELD_SELECT_VALUE = '__relation_row_count__';

function relationCalcRowReactKey(row: RelationCalculationSpec, index: number): string {
  return `${row.otherSchemaId}|${row.relationTypeId}|${row.fieldName}|${row.keyValueSubField ?? ''}|${row.aggregationType}|i${index}`;
}

function resolveChecklistSubFieldLabel(
  rows: KeyValueInputItem[],
  subKey: string,
  language: string,
  defaultLang: string,
): string {
  const row = rows.find((r) => String(r.key ?? '').trim() === subKey);
  if (!row) return subKey;
  return resolveDisplayLabel(row.label, language, defaultLang) || row.key || subKey;
}

type SortableRelationCalcRowProps = {
  sortableId: string;
  index: number;
  row: RelationCalculationSpec;
  relationOutgoingKinds: Array<{ targetSchema: string; relationTypeId: string }>;
  targetFieldsBySchemaId: Record<string, FormField[]>;
  targetSchemaById: Record<string, FormSchema | null>;
  aggregationTypesByName: Map<string, AggregationType>;
  aggregationTypes: AggregationType[];
  checklistByRefId: Record<string, KeyValueInputItem[]>;
  language: string;
  defaultLang: string;
  onPatch: (index: number, patch: Partial<RelationCalculationSpec>) => void;
  onRequestRemove: (index: number) => void;
  relationPairValue: (row: RelationCalculationSpec) => string;
};

function SortableRelationCalcRow({
  sortableId,
  index,
  row,
  relationOutgoingKinds,
  targetFieldsBySchemaId,
  targetSchemaById,
  aggregationTypesByName,
  aggregationTypes,
  checklistByRefId,
  language,
  defaultLang,
  onPatch,
  onRequestRemove,
  relationPairValue,
}: SortableRelationCalcRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: sortableId });
  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const fields = targetFieldsBySchemaId[row.otherSchemaId] ?? [];
  const pairVal = relationPairValue(row);
  const aggType = aggregationTypesByName.get(String(row.aggregationType || '').toLowerCase());
  const colorKey = normalizeMetricCardColor(aggType?.color);
  const rowGradient = METRIC_CARD_GRADIENT_CLASSES[colorKey] ?? METRIC_CARD_GRADIENT_CLASSES.violet;
  const iconBgClass = METRIC_CARD_ICON_COLOR_CLASSES[colorKey] ?? METRIC_CARD_ICON_COLOR_CLASSES.violet;
  const { label: headLabelColor, value: headValueColor } = getMetricCardTextColorParts(colorKey);
  const selectedField = fields.find((f) => String(f.name) === row.fieldName);
  const isKeyValueField = selectedField ? isKeyValueFieldComponent(selectedField) : false;
  const keyValueProps = selectedField ? resolveKeyValueInputFieldProps(selectedField) : null;
  const checklistRefId = keyValueProps?.referenceEntityId;
  const checklistRows = checklistRefId ? checklistByRefId[checklistRefId] ?? [] : [];
  const subFieldKey = String(row.keyValueSubField ?? '').trim();
  const targetSchema = targetSchemaById[row.otherSchemaId];
  const rowCountNoField =
    (!row.fieldName || String(row.fieldName).trim() === '') &&
    isRelationRowCountAggregation(row.aggregationType);
  const parentFieldDisplay = rowCountNoField
    ? getSchemaTranslatedPluralName(
        targetSchema,
        language,
        targetSchema?.title || targetSchema?.name || row.otherSchemaId || '—',
      )
    : selectedField
      ? resolveDisplayLabel(selectedField.label, language, defaultLang) ||
        selectedField.name ||
        row.fieldName
      : row.fieldName || '—';
  const fieldDisplay =
    isKeyValueField && subFieldKey
      ? `${parentFieldDisplay} · ${resolveChecklistSubFieldLabel(checklistRows, subFieldKey, language, defaultLang)}`
      : parentFieldDisplay;
  const fieldSelectValue =
    rowCountNoField ? RELATION_ROW_COUNT_FIELD_SELECT_VALUE : row.fieldName || undefined;
  const subFieldComponentType = resolveChecklistRowComponentType(checklistRows, subFieldKey);
  const filteredAggregationTypes =
    isKeyValueField && subFieldKey
      ? filterAggregationTypesForChecklistComponent(aggregationTypes, subFieldComponentType)
      : aggregationTypes;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group relative flex flex-col gap-3 overflow-hidden rounded-xl border bg-linear-to-br p-3 shadow-sm',
        rowGradient,
        isDragging && 'z-10 shadow-lg ring-1 ring-violet-400/50 dark:ring-violet-500/40',
      )}
    >
      <div
        className="pointer-events-none absolute inset-0 text-slate-500 opacity-[0.08] dark:text-slate-400 dark:opacity-[0.11]"
        aria-hidden
      >
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: 'radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)',
            backgroundSize: '20px 20px',
          }}
        />
      </div>
      <div className="relative flex flex-wrap items-start gap-2 md:items-center md:gap-3">
        <button
          type="button"
          className="touch-none shrink-0 cursor-grab rounded-md p-1.5 text-muted-foreground hover:bg-black/5 hover:text-foreground active:cursor-grabbing dark:hover:bg-white/10"
          {...attributes}
          {...listeners}
          aria-label="Drag to reorder"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <div className={cn('shrink-0 rounded-lg p-2 transition-colors', iconBgClass)}>
          <AggregationSymbolIcon symbol={aggType?.symbol} className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className={cn('text-[11px] font-semibold uppercase tracking-wide', headLabelColor)}>
            {aggType?.title || row.aggregationType || 'Aggregation'}
          </div>
          <div className={cn('truncate text-xs font-medium', headValueColor)} title={fieldDisplay}>
            {fieldDisplay}
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-red-600 hover:text-red-700 shrink-0 md:ms-auto"
          onClick={() => onRequestRemove(index)}
          aria-label="Remove row"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
      <div className="relative flex flex-col gap-2 rounded-lg bg-white/75 p-2 dark:bg-slate-950/35 md:flex-row md:flex-wrap md:items-end">
        <div className="min-w-[200px] flex-1 space-y-1">
          <div className="text-xs font-medium text-muted-foreground">Relation</div>
          <Select
            value={pairVal || undefined}
            onValueChange={(combined) => {
              const sep = '__';
              const i = combined.indexOf(sep);
              if (i === -1) return;
              const otherSchemaId = combined.slice(0, i);
              const relationTypeId = combined.slice(i + sep.length);
              onPatch(index, { otherSchemaId, relationTypeId, fieldName: '' });
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select relation" />
            </SelectTrigger>
            <SelectContent>
              {relationOutgoingKinds.map((k) => {
                const v = `${k.targetSchema}__${k.relationTypeId}`;
                return (
                  <SelectItem key={v} value={v}>
                    {k.targetSchema} · {k.relationTypeId}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>
        <div className="min-w-[160px] flex-1 space-y-1">
          <div className="text-xs font-medium text-muted-foreground">Field</div>
          <Select
            value={fieldSelectValue}
            onValueChange={(v) => {
              if (v === RELATION_ROW_COUNT_FIELD_SELECT_VALUE) {
                onPatch(index, { fieldName: '', keyValueSubField: undefined });
              } else {
                const nextField = fields.find((f) => String(f.name) === v);
                const patch: Partial<RelationCalculationSpec> = {
                  fieldName: v,
                  keyValueSubField: undefined,
                };
                if (nextField && isKeyValueFieldComponent(nextField)) {
                  const refId = resolveKeyValueInputFieldProps(nextField).referenceEntityId;
                  const defs = refId ? checklistByRefId[refId] ?? [] : [];
                  const firstKey = defs[0]?.key ? String(defs[0].key).trim() : '';
                  if (firstKey) patch.keyValueSubField = firstKey;
                }
                onPatch(index, patch);
              }
            }}
            disabled={!row.otherSchemaId}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder={row.otherSchemaId ? 'Select field' : 'Pick relation first'} />
            </SelectTrigger>
            <SelectContent>
              {isRelationRowCountAggregation(row.aggregationType) ? (
                <SelectItem value={RELATION_ROW_COUNT_FIELD_SELECT_VALUE}>
                  Count related rows (no field)
                </SelectItem>
              ) : null}
              {fields.map((f) => (
                <SelectItem key={f.id || f.name} value={String(f.name)}>
                  {resolveDisplayLabel(f.label, language, defaultLang) || f.name}
                  {isKeyValueFieldComponent(f) ? ' (key-value)' : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {isKeyValueField && !rowCountNoField ? (
          <div className="min-w-[160px] flex-1 space-y-1">
            <div className="text-xs font-medium text-muted-foreground">Checklist field</div>
            <Select
              value={subFieldKey || undefined}
              onValueChange={(keyValueSubField) => onPatch(index, { keyValueSubField })}
              disabled={!checklistRefId || checklistRows.length === 0}
            >
              <SelectTrigger className="w-full">
                <SelectValue
                  placeholder={
                    !checklistRefId
                      ? 'No checklist linked'
                      : checklistRows.length === 0
                        ? 'Loading checklist…'
                        : 'Select checklist field'
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {checklistRows.map((r) => {
                  const k = String(r.key ?? '').trim();
                  if (!k) return null;
                  return (
                    <SelectItem key={k} value={k}>
                      {resolveChecklistSubFieldLabel(checklistRows, k, language, defaultLang)}
                      {r.componentType ? ` (${r.componentType})` : ''}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
        ) : null}
        <div className="min-w-[140px] flex-1 space-y-1">
          <div className="text-xs font-medium text-muted-foreground">Aggregation</div>
          <Select
            value={row.aggregationType || undefined}
            onValueChange={(aggregationType) => {
              const patch: Partial<RelationCalculationSpec> = { aggregationType };
              if (
                !isRelationRowCountAggregation(aggregationType) &&
                (!row.fieldName || String(row.fieldName).trim() === '')
              ) {
                const first = fields[0]?.name;
                if (first) patch.fieldName = String(first);
              }
              if (isRelationRowCountAggregation(aggregationType)) {
                patch.keyValueSubField = undefined;
              }
              onPatch(index, patch);
            }}
            disabled={isKeyValueField && !rowCountNoField && !subFieldKey}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Aggregation" />
            </SelectTrigger>
            <SelectContent>
              {filteredAggregationTypes.map((t) => (
                <SelectItem key={t.name} value={t.name}>
                  {t.title || t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}

interface CardMetadataTabProps {
  schema: FormSchema;
  onUpdate: (updates: Partial<FormSchema>) => void;
}

export function CardMetadataTab({ schema, onUpdate }: CardMetadataTabProps) {
  const [customSectionIds, setCustomSectionIds] = useState<Record<string, boolean>>({});
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [deleteConfirmSectionId, setDeleteConfirmSectionId] = useState<string | null>(null);
  const [deleteConfirmRelationCalcIndex, setDeleteConfirmRelationCalcIndex] = useState<number | null>(null);
  const [editingSectionDraft, setEditingSectionDraft] = useState<CardSection | null>(null);
  const [editingCustomId, setEditingCustomId] = useState(false);
  const cardMetadata = schema.cardMetadata || [];
  const language = useLanguageStore((s) => s.language) ?? 'en';
  const defaultLang = getDefaultLanguage();
  const labelAddCardSection = getT(TRANSLATION_KEYS.SCHEMA_LABEL_ADD_CARD_SECTION, language, defaultLang);
  const labelNewCardSection = getT(TRANSLATION_KEYS.CARD_LABEL_NEW_SECTION, language, defaultLang);
  const labelEditSection = getT(TRANSLATION_KEYS.SECTION_EDIT_TITLE, language, defaultLang);

  const allFields = schema.fields || [];
  const availableFields = allFields.filter(f => !f.inactive);

  const addCardSection = () => {
    const defaultTitle = labelNewCardSection;
    const autoGeneratedId = ensureKebabCase(defaultTitle, 'card-section');
    const newSection: CardSection = {
      id: autoGeneratedId,
      title: defaultTitle,
      colSpan: 1,
      fieldIds: [],
    };
    onUpdate({ cardMetadata: [...cardMetadata, newSection] });
    setEditingSectionId(newSection.id);
  };

  const updateCardSection = (sectionId: string, updates: Partial<CardSection>) => {
    const updated = cardMetadata.map(section =>
      section.id === sectionId ? { ...section, ...updates } : section
    );
    onUpdate({ cardMetadata: updated });

    if (updates.id && updates.id !== sectionId) {
      setEditingSectionId(prev => (prev === sectionId ? updates.id || prev : prev));
      setCustomSectionIds(prev => {
        if (!(sectionId in prev)) {
          return prev;
        }
        const { [sectionId]: value, ...rest } = prev;
        return { ...rest, [updates.id!]: value };
      });
    }
  };

  useEffect(() => {
    if (!editingSectionId) {
      setEditingSectionDraft(null);
      return;
    }
    const section = cardMetadata.find((s) => s.id === editingSectionId);
    if (section) {
      setEditingSectionDraft({ ...section });
      setEditingCustomId(customSectionIds[section.id] || false);
    } else {
      setEditingSectionDraft(null);
    }
  }, [editingSectionId, cardMetadata, customSectionIds]);

  const updateDraftSection = (updates: Partial<CardSection>) => {
    setEditingSectionDraft((prev) => (prev ? { ...prev, ...updates } : prev));
  };

  const handleDraftTitleChange = (value: string | Array<Record<string, string>>) => {
    if (!editingSectionDraft) return;
    if (isTranslationArray(value)) {
      const resolvedTitle = resolveFromTranslationsArray(value, defaultLang, defaultLang);
      const update: Partial<CardSection> = { titleTranslations: value, title: resolvedTitle };
      if (!editingCustomId) update.id = ensureKebabCase(resolvedTitle, 'card-section');
      updateDraftSection(update);
    } else {
      const update: Partial<CardSection> = { title: value, titleTranslations: undefined };
      if (!editingCustomId) update.id = ensureKebabCase(value, 'card-section');
      updateDraftSection(update);
    }
  };

  const handleDraftIdChange = (newId: string) => {
    setEditingCustomId(true);
    updateDraftSection({ id: newId });
  };

  const handleDraftCustomModeChange = (isCustom: boolean) => {
    setEditingCustomId(isCustom);
    if (!isCustom) {
      const autoGeneratedId = ensureKebabCase(editingSectionDraft?.title || '', 'card-section');
      updateDraftSection({ id: autoGeneratedId });
    }
  };

  const deleteCardSection = (sectionId: string) => {
    const updated = cardMetadata.filter(section => section.id !== sectionId);
    onUpdate({ cardMetadata: updated });
    setEditingSectionId(prev => (prev === sectionId ? null : prev));
    setDeleteConfirmSectionId(null);
  };


  const convertFieldsToSelectorItems = (fields: FormField[]): SortableSelectorItem[] => {
    return fields.map(field => {
      const isInactive = Boolean(field?.inactive);
      // Check if field has badge-related properties
      const badgeVariant = (field as any).badgeVariant;
      const fieldColor = (field as any).color;
      const optionColor = field.options?.find(opt => opt.color)?.color;
      const displayLabel = `${field.label || field.name}${isInactive ? ' (inactive)' : ''}`;
      const inactiveColor = 'bg-slate-100 text-slate-500 border border-slate-300';
      
      return {
        id: field.id || field.name || Math.random().toString(36).slice(2),
        label: displayLabel,
        icon: field.icon ? <IconRenderer iconName={field.icon} className="h-3 w-3" /> : undefined,
        color: isInactive ? inactiveColor : (badgeVariant || fieldColor || optionColor),
      };
    });
  };

  const getSelectedFields = (section?: CardSection | null): SortableSelectorItem[] => {
    if (!section) return [];
    const fieldIds = section.fieldIds || [];
    const selectedFields = fieldIds
      .map(id => availableFields.find(f => f.id === id))
      .filter((f): f is FormField => f !== undefined);
    return convertFieldsToSelectorItems(selectedFields);
  };

  const getAvailableFields = (section?: CardSection | null): SortableSelectorItem[] => {
    if (!section) return [];
    const fieldIds = section.fieldIds || [];
    const unselectedFields = availableFields.filter(f => !fieldIds.includes(f.id));
    return convertFieldsToSelectorItems(unselectedFields);
  };

  const handleDraftFieldSelectionChange = (selectedItems: SortableSelectorItem[]) => {
    updateDraftSection({ fieldIds: selectedItems.map((item) => item.id) });
  };

  const handleSaveSection = () => {
    if (!editingSectionId || !editingSectionDraft) return;
    updateCardSection(editingSectionId, editingSectionDraft);
    setCustomSectionIds((prev) => {
      const next = { ...prev };
      const originalId = editingSectionId;
      const finalId = editingSectionDraft.id;
      if (editingCustomId) {
        delete next[originalId];
        if (finalId && finalId !== originalId) {
          delete next[finalId];
        }
        if (finalId) {
          next[finalId] = true;
        }
      } else {
        delete next[originalId];
        if (finalId && finalId !== originalId) {
          delete next[finalId];
        }
      }
      return next;
    });
    setEditingSectionId(null);
  };

  const canSaveDraft = useMemo(() => {
    if (!editingSectionDraft) return false;
    return Boolean(editingSectionDraft.title?.trim() && editingSectionDraft.id?.trim());
  }, [editingSectionDraft]);

  const titleCardMetadata = getT(TRANSLATION_KEYS.SCHEMA_TAB_CARD_METADATA, language, defaultLang);
  const msgNoCardSections = getT(TRANSLATION_KEYS.SCHEMA_MSG_NO_CARD_SECTIONS, language, defaultLang);
  const labelUntitledSection = getT(TRANSLATION_KEYS.SCHEMA_LABEL_UNTITLED_SECTION, language, defaultLang);
  const labelSectionSingular = getT(TRANSLATION_KEYS.SCHEMA_LABEL_SECTION_COUNT, language, defaultLang);
  const labelSectionsPlural = getT(TRANSLATION_KEYS.SCHEMA_LABEL_SECTIONS_COUNT, language, defaultLang);
  const labelFieldSingular = getT(TRANSLATION_KEYS.SCHEMA_LABEL_FIELD_COUNT, language, defaultLang);
  const labelFieldsPlural = getT(TRANSLATION_KEYS.SCHEMA_LABEL_FIELDS_COUNT, language, defaultLang);
  const titleListRelationCalc = getT(TRANSLATION_KEYS.LABEL_LIST_RELATION_CALCULATIONS, language, defaultLang);
  const labelAddRelationCalc = getT(TRANSLATION_KEYS.SCHEMA_LABEL_ADD_RELATION_CALCULATION, language, defaultLang);
  const { aggregationTypes } = useAggregationTypes();
  const aggregationTypesByName = useMemo(() => {
    const m = new Map<string, AggregationType>();
    for (const t of aggregationTypes) {
      if (t?.name) m.set(String(t.name).toLowerCase(), t);
    }
    return m;
  }, [aggregationTypes]);
  const listRelationCalcRows: RelationCalculationSpec[] = schema.listRelationCalculations ?? [];
  const [relationOutgoingKinds, setRelationOutgoingKinds] = useState<
    Array<{ targetSchema: string; relationTypeId: string }>
  >([]);
  const [targetFieldsBySchemaId, setTargetFieldsBySchemaId] = useState<Record<string, FormField[]>>({});
  const [targetSchemaById, setTargetSchemaById] = useState<Record<string, FormSchema | null>>({});

  const checklistReferenceEntityIds = useMemo(() => {
    const ids = new Set<string>();
    for (const fields of Object.values(targetFieldsBySchemaId)) {
      for (const f of fields) {
        if (!isKeyValueFieldComponent(f)) continue;
        const refId = resolveKeyValueInputFieldProps(f).referenceEntityId;
        if (refId) ids.add(refId);
      }
    }
    return [...ids];
  }, [targetFieldsBySchemaId]);

  const { checklistByRefId } = useChecklistGroupsByRefIds(checklistReferenceEntityIds);

  useEffect(() => {
    if (!schema.id) return;
    let cancelled = false;
    apiRequest<Array<{ targetSchema: string; relationTypeId: string }>>(
      `/api/data/relation-outgoing-kinds?sourceSchema=${encodeURIComponent(schema.id)}`,
    ).then((res) => {
      if (cancelled || !res.success || !Array.isArray(res.data)) return;
      setRelationOutgoingKinds(res.data);
    });
    return () => {
      cancelled = true;
    };
  }, [schema.id]);

  const relationCalcTargetKey = useMemo(
    () =>
      [...new Set((schema.listRelationCalculations ?? []).map((r) => r.otherSchemaId).filter(Boolean) as string[])]
        .sort()
        .join('|'),
    [schema.listRelationCalculations],
  );

  useEffect(() => {
    const rows = schema.listRelationCalculations ?? [];
    const ids = [...new Set(rows.map((r) => r.otherSchemaId).filter(Boolean) as string[])];
    if (ids.length === 0) {
      setTargetFieldsBySchemaId({});
      setTargetSchemaById({});
      return;
    }
    let cancelled = false;
    (async () => {
      const next: Record<string, FormField[]> = {};
      const nextSchema: Record<string, FormSchema | null> = {};
      for (const id of ids) {
        try {
          const s = await getSchemaWithClientCache(id);
          nextSchema[id] = s;
          next[id] = (s?.fields || []).filter((f) => Boolean(f.name) && !f.hidden);
        } catch {
          nextSchema[id] = null;
          next[id] = [];
        }
      }
      if (!cancelled) {
        setTargetFieldsBySchemaId((prev) => {
          const merged: Record<string, FormField[]> = { ...prev };
          for (const k of Object.keys(merged)) {
            if (!ids.includes(k)) delete merged[k];
          }
          for (const id of ids) {
            merged[id] = next[id] ?? [];
          }
          return merged;
        });
        setTargetSchemaById((prev) => {
          const merged: Record<string, FormSchema | null> = { ...prev };
          for (const k of Object.keys(merged)) {
            if (!ids.includes(k)) delete merged[k];
          }
          for (const id of ids) {
            merged[id] = nextSchema[id] ?? null;
          }
          return merged;
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [schema.id, schema.listRelationCalculations, relationCalcTargetKey]);

  const updateListRelationCalculations = useCallback(
    (next: RelationCalculationSpec[]) => {
      onUpdate({ listRelationCalculations: next.length > 0 ? next : undefined });
    },
    [onUpdate],
  );

  const addRelationCalcRow = () => {
    if (listRelationCalcRows.length >= MAX_RELATION_CALCULATION_SPECS) return;
    const first = relationOutgoingKinds[0];
    const sumType = aggregationTypes.find((t) => String(t.name).toLowerCase() === 'sum');
    const defaultAgg = sumType?.name ?? 'sum';
    updateListRelationCalculations([
      ...listRelationCalcRows,
      {
        otherSchemaId: first?.targetSchema ?? '',
        relationTypeId: first?.relationTypeId ?? '',
        fieldName: '',
        aggregationType: defaultAgg,
      },
    ]);
  };

  const patchRelationCalcRow = (index: number, patch: Partial<RelationCalculationSpec>) => {
    const next = listRelationCalcRows.map((row, i) => (i === index ? { ...row, ...patch } : row));
    updateListRelationCalculations(next);
  };

  const removeRelationCalcRowAt = (index: number) => {
    updateListRelationCalculations(listRelationCalcRows.filter((_, i) => i !== index));
  };

  const relationCalcDragSensors = useSensors(useSensor(PointerSensor, DND_POINTER_SENSOR_OPTIONS));

  const handleRelationCalcDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const oldIndex = listRelationCalcRows.findIndex((_, i) => String(i) === String(active.id));
      const newIndex = listRelationCalcRows.findIndex((_, i) => String(i) === String(over.id));
      if (oldIndex < 0 || newIndex < 0) return;
      updateListRelationCalculations(arrayMove(listRelationCalcRows, oldIndex, newIndex));
    },
    [listRelationCalcRows, updateListRelationCalculations],
  );

  const relationPairValue = (row: RelationCalculationSpec) =>
    row.otherSchemaId && row.relationTypeId ? `${row.otherSchemaId}__${row.relationTypeId}` : '';

  return (
    <div className="space-y-4">
      <Card className="border border-slate-200 dark:border-slate-700 rounded-2xl bg-slate-50 dark:bg-slate-800/30 overflow-visible">
        <CardHeader>
          <div className="flex items-center gap-2">
            <CardTitle>{titleCardMetadata}</CardTitle>
            <Badge variant="secondary" className="text-xs px-2 py-0.5">
              {cardMetadata.length} {cardMetadata.length === 1 ? labelSectionSingular : labelSectionsPlural}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {cardMetadata.length === 0 ? (
            <div className="space-y-4 py-6">
              <p className="text-center text-slate-500 dark:text-slate-400">
                {msgNoCardSections}
              </p>
              <AddButtonFull
                label={labelAddCardSection}
                onClick={addCardSection}
                className="border-dashed"
              />
            </div>
          ) : (
            <AnimatePresence mode="popLayout">
              {cardMetadata.map((section, index) => (
                <motion.div
                  key={section.id}
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10, height: 0 }}
                  transition={{
                    duration: 0.3,
                    delay: index * 0.05,
                    ease: [0.4, 0, 0.2, 1],
                  }}
                  layout
                >
                  <Card className="border-slate-200">
                    <CardHeader className="pb-4">
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div>
                          <CardTitle className="text-base">
                            {getSectionTranslatedTitle(section, language, labelUntitledSection)}
                          </CardTitle>
                          <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                            <Badge variant="secondary" className="text-xs px-2 py-0.5">
                              {section.fieldIds?.length || 0}{' '}
                              {section.fieldIds?.length === 1 ? labelFieldSingular : labelFieldsPlural}
                            </Badge>
                            <span>• Column span: {section.colSpan || 1}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setEditingSectionId(section.id)}
                          >
                            <Pencil className="h-3 w-3 me-2" />
                            {labelEditSection}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteConfirmSectionId(section.id)}
                            className="text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>
          )}
          {cardMetadata.length > 0 && (
            <AddButtonFull
              label={labelAddCardSection}
              onClick={addCardSection}
              className="border-dashed"
            />
          )}
        </CardContent>
      </Card>

      <Card className="border border-slate-200 dark:border-slate-700 rounded-2xl bg-slate-50 dark:bg-slate-800/30 overflow-visible">
        <CardHeader>
          <CardTitle className="text-base">{titleListRelationCalc}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3">
            <div className="min-w-0 space-y-3">
          {listRelationCalcRows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {relationOutgoingKinds.length === 0
                ? 'No outgoing relations found for this schema. Add relations in the data model first.'
                : 'No list calculations yet. Add a row to sum or aggregate fields on related records.'}
            </p>
          ) : (
            <DndContext
              sensors={relationCalcDragSensors}
              collisionDetection={closestCenter}
              onDragEnd={handleRelationCalcDragEnd}
            >
              <SortableContext
                items={listRelationCalcRows.map((_, i) => String(i))}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-3">
                  {listRelationCalcRows.map((row, index) => (
                    <SortableRelationCalcRow
                      key={relationCalcRowReactKey(row, index)}
                      sortableId={String(index)}
                      index={index}
                      row={row}
                      relationOutgoingKinds={relationOutgoingKinds}
                      targetFieldsBySchemaId={targetFieldsBySchemaId}
                      targetSchemaById={targetSchemaById}
                      aggregationTypesByName={aggregationTypesByName}
                      aggregationTypes={aggregationTypes}
                      checklistByRefId={checklistByRefId}
                      language={language}
                      defaultLang={defaultLang}
                      onPatch={patchRelationCalcRow}
                      onRequestRemove={setDeleteConfirmRelationCalcIndex}
                      relationPairValue={relationPairValue}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
            </div>
            <AddButtonFull
              label={labelAddRelationCalc}
              onClick={addRelationCalcRow}
              disabled={
                listRelationCalcRows.length >= MAX_RELATION_CALCULATION_SPECS ||
                relationOutgoingKinds.length === 0
              }
              className="border-dashed"
              fullWidth
            />
          </div>
        </CardContent>
      </Card>

      {editingSectionId && editingSectionDraft && (
        <CardSectionEditor
          section={editingSectionDraft}
          availableFields={getAvailableFields(editingSectionDraft)}
          selectedFields={getSelectedFields(editingSectionDraft)}
          onTitleChange={handleDraftTitleChange}
          onIdChange={handleDraftIdChange}
          isCustomId={editingCustomId}
          onCustomModeChange={handleDraftCustomModeChange}
          onUpdate={updateDraftSection}
          onFieldSelectionChange={handleDraftFieldSelectionChange}
          onDelete={() => {
            if (editingSectionDraft) {
              deleteCardSection(editingSectionDraft.id);
              setEditingSectionId(null);
            }
          }}
          onSave={handleSaveSection}
          saveDisabled={!canSaveDraft}
          onClose={() => setEditingSectionId(null)}
        />
      )}
      <ConfirmationMessage
        isOpen={deleteConfirmSectionId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteConfirmSectionId(null);
          }
        }}
        title={[{ en: 'Delete Card Section' }, { fa: 'حذف بخش کارت' }, { ar: 'حذف قسم البطاقة' }, { es: 'Eliminar sección de tarjeta' }, { fr: 'Supprimer la section de carte' }, { de: 'Kartenbereich löschen' }, { it: 'Elimina sezione scheda' }, { ru: 'Удалить раздел карточки' }]}
        message={[{ en: 'Are you sure you want to delete this card section? This action cannot be undone, but you can add a new section later.' }, { fa: 'آیا مطمئن هستید که می‌خواهید این بخش کارت را حذف کنید؟ این عمل قابل بازگشت نیست، اما می‌توانید بعداً بخش جدید اضافه کنید.' }, { ar: 'هل أنت متأكد أنك تريد حذف قسم البطاقة هذا؟ لا يمكن التراجع عن هذا الإجراء، لكن يمكنك إضافة قسم جديد لاحقًا.' }, { es: '¿Está seguro de que desea eliminar esta sección de tarjeta? Esta acción no se puede deshacer, pero puede agregar una nueva sección más tarde.' }, { fr: 'Voulez-vous vraiment supprimer cette section de carte ? Cette action est irréversible, mais vous pourrez ajouter une nouvelle section plus tard.' }, { de: 'Möchten Sie diesen Kartenbereich wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden, aber Sie können später einen neuen Bereich hinzufügen.' }, { it: 'Sei sicuro di voler eliminare questa sezione scheda? Questa azione non può essere annullata, ma puoi aggiungere una nuova sezione in seguito.' }, { ru: 'Вы уверены, что хотите удалить этот раздел карточки? Это действие нельзя отменить, но позже можно добавить новый раздел.' }]}
        variant="destructive"
        buttons={[
          {
            label: getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang),
            variant: 'outline',
            action: () => setDeleteConfirmSectionId(null),
          },
          {
            label: getT(TRANSLATION_KEYS.BUTTON_DELETE, language, defaultLang),
            variant: 'destructive',
            icon: 'Trash2',
            action: () => {
              if (deleteConfirmSectionId) {
                deleteCardSection(deleteConfirmSectionId);
              }
            },
          },
        ]}
      />
      <ConfirmationMessage
        isOpen={deleteConfirmRelationCalcIndex !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteConfirmRelationCalcIndex(null);
          }
        }}
        title={[
          { en: 'Remove related total' },
          { fa: 'حذف جمع مرتبط' },
          { ar: 'إزالة الإجمالي المرتبط' },
          { es: 'Quitar total relacionado' },
          { fr: 'Supprimer le total lié' },
          { de: 'Verknüpfte Summe entfernen' },
          { it: 'Rimuovi totale correlato' },
          { ru: 'Удалить связанный итог' },
        ]}
        message={[
          {
            en: 'Are you sure you want to remove this list relation calculation? Card and list views will stop showing this aggregate until you add it again.',
          },
          {
            fa: 'آیا مطمئن هستید که این محاسبه لیست رابطه را حذف می‌کنید؟ تا زمانی که دوباره اضافه نشود، کارت و نمای لیست این تجمیع را نشان نمی‌دهند.',
          },
          {
            ar: 'هل أنت متأكد أنك تريد إزالة حساب العلاقة في القائمة؟ لن تعرض البطاقة وعرض القائمة هذا التجميع حتى تضيفه مرة أخرى.',
          },
          {
            es: '¿Seguro que desea quitar este cálculo de relación en lista? Las vistas de tarjeta y lista dejarán de mostrar este agregado hasta que lo vuelva a añadir.',
          },
          {
            fr: 'Voulez-vous vraiment supprimer ce calcul de relation en liste ? Les vues carte et liste n’afficheront plus cet agrégat tant que vous ne l’aurez pas rajouté.',
          },
          {
            de: 'Möchten Sie diese Listen-Relationsberechnung wirklich entfernen? Karten- und Listenansicht zeigen diese Aggregation erst wieder, wenn Sie sie erneut hinzufügen.',
          },
          {
            it: 'Rimuovere questo calcolo di relazione in elenco? Le viste scheda e elenco non mostreranno più questo aggregato finché non lo aggiungerai di nuovo.',
          },
          {
            ru: 'Удалить этот расчёт по связи в списке? Карточка и таблица перестанут показывать эту агрегацию, пока вы снова её не добавите.',
          },
        ]}
        variant="destructive"
        buttons={[
          {
            label: getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang),
            variant: 'outline',
            action: () => setDeleteConfirmRelationCalcIndex(null),
          },
          {
            label: getT(TRANSLATION_KEYS.BUTTON_DELETE, language, defaultLang),
            variant: 'destructive',
            icon: 'Trash2',
            action: () => {
              if (deleteConfirmRelationCalcIndex != null) {
                removeRelationCalcRowAt(deleteConfirmRelationCalcIndex);
                setDeleteConfirmRelationCalcIndex(null);
              }
            },
          },
        ]}
      />
    </div>
  );
}

