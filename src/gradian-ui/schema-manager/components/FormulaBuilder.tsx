'use client';

import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Plus } from 'lucide-react';
import type { FormField, FormSchema } from '../types/form-schema';
import type { RelationCalculationSpec } from '@/gradian-ui/shared/types/relation-calculation-spec';
import type { OutgoingRelationKind } from '@/gradian-ui/shared/domain/utils/outgoing-relation-kinds.util';
import {
  type FormulaListItem,
  type FormulaSegment,
  compileFormulaSegments,
  createFormulaSegmentId,
  isFormulaSegmentComplete,
  parseFormulaString,
  FORMULA_OPERATOR_PALETTE,
  FORMULA_PAREN_PALETTE,
  FORMULA_CANVAS_DROP_ID,
} from '@/gradian-ui/formula-engine/utils/formula-segment-utils';
import { buildFormFieldPaletteItems, buildProductionParameterPaletteItems, type FormulaPaletteFieldItem } from '@/gradian-ui/formula-engine/utils/formula-context-palette';
import { FormulaTokenChip, FormulaTokenChipView, type FormulaChipVariant } from './FormulaTokenChip';
import { FormulaTokenConfigureSheet, type FormulaConfigureTarget } from './FormulaTokenConfigureSheet';
import { Button } from '@/components/ui/button';
import { TextInput } from '@/gradian-ui/form-builder/form-elements';
import { cn } from '@/gradian-ui/shared/utils';
import { DND_POINTER_SENSOR_OPTIONS } from '@/gradian-ui/shared/utils/dnd-kit-sensors';
import { useAggregationTypes } from '@/gradian-ui/shared/hooks/use-aggregation-types';
import { useChecklistGroupsByRefIds } from '@/gradian-ui/form-builder/form-elements/hooks/use-checklist-group-rows';
import { getSchemaWithClientCache } from '../utils/client-schema-cache';
import { formulaItemsToNaturalLanguage } from '@/gradian-ui/formula-engine/utils/formula-natural-language';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useFormulaEvaluation } from '@/gradian-ui/formula-engine/hooks/useFormulaEvaluation';
import { formatFormulaResult } from '@/gradian-ui/formula-engine/utils/format-formula-result';
import { resolveFormulaDisplayFormatOptions } from '@/gradian-ui/form-builder/form-elements/utils/field-decimal-utils';

function segmentVariant(segment: FormulaSegment): FormulaChipVariant {
  if (
    segment.type === 'operator' ||
    segment.type === 'paren' ||
    segment.type === 'function' ||
    segment.type === 'comma'
  ) {
    return 'operator';
  }
  if (segment.type === 'number') return 'number';
  if (segment.type !== 'variable') return 'context';
  if (segment.contextKey === 'relation') return 'relation';
  if (segment.contextKey === 'reference') return 'reference';
  if (segment.keyValueSubField || segment.aggregation) return 'keyValue';
  if (segment.contextKey === 'formData') return 'formData';
  return 'context';
}

function SortableCanvasItem({
  item,
  label,
  variant,
  incomplete,
  onRemove,
  onConfigure,
}: {
  item: FormulaListItem;
  label: string;
  variant: FormulaChipVariant;
  incomplete: boolean;
  onRemove: () => void;
  onConfigure?: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });
  const style = isDragging
    ? undefined
    : { transform: CSS.Transform.toString(transform), transition };

  return (
    <div ref={setNodeRef} style={style} className="inline-flex">
      <FormulaTokenChip
        id={item.id}
        label={label}
        variant={variant}
        sortable
        sortableAttributes={attributes}
        sortableListeners={listeners}
        isDragging={isDragging}
        incomplete={incomplete}
        onRemove={onRemove}
        onConfigure={onConfigure}
      />
    </div>
  );
}

function PaletteFieldCard({
  field,
  onAdd,
}: {
  field: FormulaPaletteFieldItem;
  onAdd: () => void;
}) {
  return (
    <div
      className={cn(
        'group flex w-full min-w-0 items-center gap-1 rounded-lg border px-1.5 py-1 text-left transition-all',
        'border-slate-200/90 bg-white shadow-sm',
        'hover:border-violet-300/80 hover:bg-violet-50/40',
        'dark:border-slate-700 dark:bg-slate-900/60',
        'dark:hover:border-violet-700/60 dark:hover:bg-violet-950/30',
      )}
      dir="ltr"
    >
      <button
        type="button"
        className={cn(
          'shrink-0 inline-flex h-6 w-6 items-center justify-center rounded-md border',
          'border-slate-200 bg-slate-50 text-slate-500',
          'hover:border-violet-300 hover:bg-violet-100 hover:text-violet-700',
          'dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300',
          'dark:hover:border-violet-700 dark:hover:bg-violet-950/50 dark:hover:text-violet-300',
        )}
        aria-label={`Insert ${field.label}`}
        title={`Insert ${field.label}`}
        onClick={onAdd}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        className="flex min-w-0 flex-1 items-center gap-1.5 py-0.5"
        onClick={onAdd}
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-medium leading-tight text-slate-800 dark:text-slate-100">
            {field.label}
          </span>
          <span className="mt-0.5 block truncate font-mono text-[10px] leading-tight text-slate-400 dark:text-slate-500">
            {field.name}
          </span>
        </span>
        <span className="shrink-0 rounded bg-slate-100 px-1 py-0.5 text-[9px] font-medium uppercase tracking-wide text-slate-500 group-hover:bg-violet-100 group-hover:text-violet-700 dark:bg-slate-800 dark:text-slate-400 dark:group-hover:bg-violet-950/50 dark:group-hover:text-violet-300">
          {field.component}
        </span>
      </button>
    </div>
  );
}

export interface FormulaBuilderProps {
  formula: string | undefined;
  allSchemaFields: FormField[];
  currentFieldId?: string;
  currentFieldName?: string;
  schemaId?: string;
  listRelationCalculations?: RelationCalculationSpec[];
  fieldLayoutSchema?: Pick<FormSchema, 'fields' | 'sections' | 'wizards'>;
  onFormulaChange: (formula: string) => void;
  previewFormData?: Record<string, unknown>;
  validation?: FormField['validation'];
}

export function FormulaBuilder(props: FormulaBuilderProps) {
  const {
    formula,
    allSchemaFields,
    currentFieldId,
    currentFieldName,
    schemaId,
    listRelationCalculations = [],
    fieldLayoutSchema,
    onFormulaChange,
    previewFormData = {},
    validation,
  } = props;

  const displayFormatOptions = useMemo(
    () => resolveFormulaDisplayFormatOptions({ validation }),
    [validation],
  );

  const dndId = useId();
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const { aggregationTypes } = useAggregationTypes();

  const [items, setItems] = useState<FormulaListItem[]>(() => parseFormulaString(formula ?? ''));
  const [search, setSearch] = useState('');
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [activeDragLabel, setActiveDragLabel] = useState('…');
  const [configureTarget, setConfigureTarget] = useState<FormulaConfigureTarget | null>(null);
  const [configureOpen, setConfigureOpen] = useState(false);
  const [relationOutgoingKinds, setRelationOutgoingKinds] = useState<OutgoingRelationKind[]>([]);
  const [targetFieldsBySchemaId, setTargetFieldsBySchemaId] = useState<Record<string, FormField[]>>({});

  useEffect(() => {
    setItems(parseFormulaString(formula ?? ''));
  }, [formula]);

  useEffect(() => {
    if (!schemaId) return;
    let cancelled = false;
    fetch(`/api/data/relation-outgoing-kinds?sourceSchema=${encodeURIComponent(schemaId)}`)
      .then((r) => r.json())
      .then((res) => {
        if (cancelled || !res.success || !Array.isArray(res.data)) return;
        setRelationOutgoingKinds(res.data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [schemaId]);

  const relationSchemaIds = useMemo(() => {
    const ids = new Set<string>();
    for (const k of relationOutgoingKinds) ids.add(k.targetSchema);
    for (const row of listRelationCalculations) {
      if (row.otherSchemaId) ids.add(row.otherSchemaId);
    }
    return [...ids];
  }, [relationOutgoingKinds, listRelationCalculations]);

  useEffect(() => {
    if (relationSchemaIds.length === 0) {
      setTargetFieldsBySchemaId({});
      return;
    }
    let cancelled = false;
    (async () => {
      const next: Record<string, FormField[]> = {};
      for (const id of relationSchemaIds) {
        try {
          const s = await getSchemaWithClientCache(id);
          next[id] = (s?.fields || []).filter((f) => Boolean(f.name) && !f.hidden);
        } catch {
          next[id] = [];
        }
      }
      if (!cancelled) setTargetFieldsBySchemaId(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [relationSchemaIds.join('|')]);

  const [productionParams, setProductionParams] = useState<FormulaPaletteFieldItem[]>([]);

  useEffect(() => {
    if (schemaId !== 'production-parameters') {
      setProductionParams([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('/api/data/production-parameters', { credentials: 'include' });
        const json = await res.json();
        const rows = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
        if (!cancelled) setProductionParams(buildProductionParameterPaletteItems(rows));
      } catch {
        if (!cancelled) setProductionParams([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [schemaId]);

  const paletteFields = useMemo(() => {
    const base = buildFormFieldPaletteItems(
      allSchemaFields,
      currentFieldId,
      currentFieldName,
      fieldLayoutSchema,
    );
    if (schemaId === 'production-parameters' && productionParams.length > 0) {
      return [...productionParams, ...base];
    }
    return base;
  }, [allSchemaFields, currentFieldId, currentFieldName, fieldLayoutSchema, schemaId, productionParams]);

  const checklistRefIds = useMemo(() => {
    const ids = new Set<string>();
    for (const f of paletteFields) {
      if (f.referenceEntityId) ids.add(f.referenceEntityId);
    }
    for (const fields of Object.values(targetFieldsBySchemaId)) {
      for (const f of fields) {
        const validation = f.validation as Record<string, unknown> | undefined;
        const refId =
          (validation?.referenceEntityId as string | undefined) ??
          (f as { referenceEntityId?: string }).referenceEntityId;
        if (refId) ids.add(refId);
      }
    }
    return [...ids];
  }, [paletteFields, targetFieldsBySchemaId]);

  const { checklistByRefId } = useChecklistGroupsByRefIds(checklistRefIds);

  const aggregationTitles = useMemo(() => {
    const m: Record<string, string> = {};
    for (const a of aggregationTypes) {
      if (a.name) m[a.name.toLowerCase()] = a.title || a.name;
    }
    return m;
  }, [aggregationTypes]);

  const emitItems = useCallback(
    (next: FormulaListItem[]) => {
      setItems(next);
      onFormulaChange(compileFormulaSegments(next));
    },
    [onFormulaChange],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, DND_POINTER_SENSOR_OPTIONS),
    useSensor(TouchSensor, DND_POINTER_SENSOR_OPTIONS),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const compiled = useMemo(() => compileFormulaSegments(items), [items]);
  const naturalPreview = useMemo(
    () => formulaItemsToNaturalLanguage(items, allSchemaFields, language, defaultLang, aggregationTitles),
    [items, allSchemaFields, language, defaultLang, aggregationTitles],
  );

  const evaluation = useFormulaEvaluation({
    formula: compiled,
    fieldName: currentFieldName ?? 'preview',
    formData: previewFormData,
  });

  const filteredFields = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return paletteFields;
    return paletteFields.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.label.toLowerCase().includes(q) ||
        f.component.includes(q),
    );
  }, [paletteFields, search]);

  const addSegment = (segment: FormulaSegment) => {
    emitItems([...items, { id: createFormulaSegmentId(), segment }]);
  };

  const addCoalesce = () => {
    emitItems([
      ...items,
      { id: createFormulaSegmentId(), segment: { type: 'function', name: 'COALESCE' } },
      { id: createFormulaSegmentId(), segment: { type: 'paren', side: 'open' } },
    ]);
  };

  const handlePaletteTap = (kind: string, id: string) => {
    if (kind === 'operator') {
      const op = FORMULA_OPERATOR_PALETTE.find((o) => o.id === id);
      if (op) addSegment({ type: 'operator', op: op.op });
      return;
    }
    if (kind === 'paren') {
      const p = FORMULA_PAREN_PALETTE.find((x) => x.id === id);
      if (p) addSegment({ type: 'paren', side: p.side });
      return;
    }
    if (kind === 'comma') {
      addSegment({ type: 'comma' });
      return;
    }
    if (kind === 'coalesce') {
      addCoalesce();
      return;
    }
    if (kind === 'field') {
      const field = paletteFields.find((f) => f.id === id);
      if (!field) return;
      const seg: Extract<FormulaSegment, { type: 'variable' }> = {
        type: 'variable',
        contextKey: 'formData',
        path: [field.name],
        fieldName: field.name,
      };
      if (field.isKeyValue) {
        const newId = createFormulaSegmentId();
        const withAgg = { ...seg, aggregation: 'sum' };
        emitItems([...items, { id: newId, segment: withAgg }]);
        setConfigureTarget({ itemId: newId, segment: withAgg });
        setConfigureOpen(true);
      } else {
        addSegment(seg);
      }
      return;
    }
    if (kind === 'relation') {
      const newId = createFormulaSegmentId();
      const first = relationOutgoingKinds[0];
      const seg: Extract<FormulaSegment, { type: 'variable' }> = {
        type: 'variable',
        contextKey: 'relation',
        path: [first?.targetSchema ?? '', first?.relationTypeId ?? '', ''],
        fieldName: '',
        aggregation: 'sum',
      };
      emitItems([...items, { id: newId, segment: seg }]);
      setConfigureTarget({ itemId: newId, segment: seg });
      setConfigureOpen(true);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragId(null);
    setActiveDragLabel('…');
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);

    const oldIndex = items.findIndex((i) => i.id === activeId);
    const newIndex = items.findIndex((i) => i.id === overId);
    if (oldIndex >= 0 && newIndex >= 0 && oldIndex !== newIndex) {
      emitItems(arrayMove(items, oldIndex, newIndex));
    }
  };

  const { setNodeRef: setCanvasRef, isOver } = useDroppable({ id: FORMULA_CANVAS_DROP_ID });

  const getItemLabel = (item: FormulaListItem) =>
    formulaItemsToNaturalLanguage([item], allSchemaFields, language, defaultLang, aggregationTitles) || '…';

  const getItemIncomplete = (item: FormulaListItem) => {
    const { segment } = item;
    if (segment.type !== 'variable') return false;
    const field = paletteFields.find((f) => f.name === segment.fieldName);
    return !isFormulaSegmentComplete(segment, { isKeyValueField: field?.isKeyValue });
  };

  return (
    <div className="space-y-4" dir="ltr">
      <div className="sticky top-0 z-10 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-sm dark:border-slate-700 dark:bg-slate-900/95 backdrop-blur-sm space-y-2">
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
          {getT(TRANSLATION_KEYS.SCHEMA_FORMULA_PREVIEW, language, defaultLang)}
        </p>
        <p className="text-sm font-medium text-slate-900 dark:text-slate-100" dir="ltr">
          {naturalPreview || '—'}
        </p>
        <p className="text-xs font-mono text-slate-500 break-all" dir="ltr">
          {compiled || '—'}
        </p>
        {compiled && (
          <p className={cn('text-sm', evaluation.error ? 'text-orange-600' : 'text-emerald-600')} dir="ltr">
            {evaluation.error
              ? evaluation.error
              : `= ${formatFormulaResult(evaluation.value, {
                  ...displayFormatOptions,
                  format: 'number',
                })}`}
          </p>
        )}
      </div>

      <DndContext
        id={dndId}
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={(e: DragStartEvent) => {
          const id = String(e.active.id);
          setActiveDragId(id);
          const item = items.find((i) => i.id === id);
          setActiveDragLabel(
            item
              ? formulaItemsToNaturalLanguage(
                  [item],
                  allSchemaFields,
                  language,
                  defaultLang,
                  aggregationTitles,
                ) || '…'
              : '…',
          );
        }}
        onDragEnd={handleDragEnd}
        onDragCancel={() => {
          setActiveDragId(null);
          setActiveDragLabel('…');
        }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-[280px]">
          <div className="flex flex-col gap-3 min-h-0">
            <div className="shrink-0 rounded-xl border border-slate-200/90 bg-slate-50/80 p-3 shadow-sm dark:border-slate-700 dark:bg-slate-900/50">
              <p className="text-sm font-medium mb-2">
                {getT(TRANSLATION_KEYS.SCHEMA_FORMULA_OPERATORS, language, defaultLang)}
              </p>
              <div className="flex flex-wrap gap-1.5" dir="ltr">
                {FORMULA_OPERATOR_PALETTE.map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => handlePaletteTap('operator', op.id)}
                    className={cn(
                      'inline-flex h-10 min-w-10 items-center justify-center rounded-lg border px-3',
                      'border-slate-200 bg-white text-sm font-semibold text-slate-800 shadow-sm',
                      'hover:border-violet-300 hover:bg-violet-50 hover:text-violet-900',
                      'active:scale-95 transition-all dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100',
                      'dark:hover:border-violet-700 dark:hover:bg-violet-950/40',
                    )}
                    aria-label={`Add ${op.label}`}
                  >
                    {op.label}
                  </button>
                ))}
                {FORMULA_PAREN_PALETTE.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handlePaletteTap('paren', p.id)}
                    className={cn(
                      'inline-flex h-10 min-w-10 items-center justify-center rounded-lg border px-3',
                      'border-slate-200 bg-white text-sm font-semibold text-slate-800 shadow-sm',
                      'hover:border-violet-300 hover:bg-violet-50 hover:text-violet-900',
                      'active:scale-95 transition-all dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100',
                      'dark:hover:border-violet-700 dark:hover:bg-violet-950/40',
                    )}
                    aria-label={`Add ${p.label}`}
                  >
                    {p.label}
                  </button>
                ))}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-10 rounded-lg"
                  onClick={() => addSegment({ type: 'number', value: 0 })}
                >
                  # 0
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-10 rounded-lg font-mono"
                  onClick={() => {
                    emitItems([
                      ...items,
                      { id: createFormulaSegmentId(), segment: { type: 'function', name: 'COALESCE' } },
                      { id: createFormulaSegmentId(), segment: { type: 'paren', side: 'open' } },
                    ]);
                  }}
                >
                  {getT(TRANSLATION_KEYS.SCHEMA_FORMULA_COALESCE, language, defaultLang)}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-10 min-w-10 rounded-lg"
                  onClick={() => addSegment({ type: 'comma' })}
                  aria-label={getT(TRANSLATION_KEYS.SCHEMA_FORMULA_COMMA, language, defaultLang)}
                >
                  ,
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-10 rounded-lg"
                  onClick={() => handlePaletteTap('relation', 'new')}
                >
                  {getT(TRANSLATION_KEYS.SCHEMA_FORMULA_RELATION_TOKEN, language, defaultLang)}
                </Button>
              </div>
            </div>

            <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-3 max-h-[min(40vh,320px)] overflow-hidden">
              <p className="text-sm font-medium shrink-0">
                {getT(TRANSLATION_KEYS.SCHEMA_FORMULA_PALETTE, language, defaultLang)}
              </p>
              <TextInput
                config={{ name: 'formula-palette-search', label: undefined }}
                value={search}
                onChange={setSearch}
                placeholder={getT(TRANSLATION_KEYS.SCHEMA_FORMULA_SEARCH, language, defaultLang)}
                className="h-9 shrink-0"
              />
              <div className="min-h-0 flex-1 overflow-y-auto">
                <div className="grid grid-cols-1 gap-1 min-[380px]:grid-cols-2 min-[560px]:grid-cols-3">
                  {filteredFields.map((f) => (
                    <PaletteFieldCard
                      key={f.id}
                      field={f}
                      onAdd={() => handlePaletteTap('field', f.id)}
                    />
                  ))}
                </div>
                {filteredFields.length === 0 && (
                  <p className="py-4 text-center text-xs text-slate-400">
                    {getT(TRANSLATION_KEYS.SCHEMA_FORMULA_SEARCH, language, defaultLang)}
                  </p>
                )}
              </div>
              {listRelationCalculations.length > 0 && (
                <div className="shrink-0 space-y-1 border-t border-slate-200 pt-2 dark:border-slate-700">
                  <p className="text-xs font-medium text-muted-foreground">
                    {getT(TRANSLATION_KEYS.SCHEMA_FORMULA_IMPORT_REL_CALC, language, defaultLang)}
                  </p>
                  {listRelationCalculations.map((spec, idx) => {
                    const aggLabel =
                      aggregationTitles[spec.aggregationType?.toLowerCase() ?? ''] ??
                      spec.aggregationType;
                    const fieldPart = spec.fieldName || 'count';
                    const base = `${spec.otherSchemaId} · ${fieldPart}`;
                    const label = aggLabel ? `${base} (${aggLabel})` : base;
                    return (
                      <button
                        key={`${spec.otherSchemaId}-${idx}`}
                        type="button"
                        className="w-full rounded-lg border border-emerald-100 bg-emerald-50/50 px-2 py-1.5 text-left text-xs hover:bg-emerald-100/80 dark:border-emerald-900/40 dark:bg-emerald-950/20 dark:hover:bg-emerald-950/40"
                        onClick={() => {
                          addSegment({
                            type: 'variable',
                            contextKey: 'relation',
                            path: [spec.otherSchemaId, spec.relationTypeId, spec.fieldName],
                            fieldName: spec.fieldName,
                            keyValueSubField: spec.keyValueSubField,
                            aggregation: spec.aggregationType,
                          });
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div
            ref={setCanvasRef}
            dir="ltr"
            className={cn(
              'border rounded-xl p-3 min-h-[120px] max-h-[min(40vh,320px)] overflow-y-auto',
              isOver ? 'border-violet-500 bg-violet-50/30' : 'border-slate-200 dark:border-slate-700',
            )}
          >
            <p className="text-sm font-medium mb-2">
              {getT(TRANSLATION_KEYS.SCHEMA_FORMULA_CANVAS, language, defaultLang)}
            </p>
            {items.length === 0 && (
              <p className="text-xs text-slate-400">
                {getT(TRANSLATION_KEYS.SCHEMA_FORMULA_CANVAS_HINT, language, defaultLang)}
              </p>
            )}
            <SortableContext items={items.map((i) => i.id)} strategy={rectSortingStrategy}>
              <div className="flex flex-wrap gap-2" dir="ltr">
                {items.map((item) => (
                  <SortableCanvasItem
                    key={item.id}
                    item={item}
                    label={getItemLabel(item)}
                    variant={segmentVariant(item.segment)}
                    incomplete={getItemIncomplete(item)}
                    onRemove={() => emitItems(items.filter((i) => i.id !== item.id))}
                    onConfigure={
                      item.segment.type === 'variable'
                        ? () => {
                            setConfigureTarget({
                              itemId: item.id,
                              segment: item.segment as Extract<FormulaSegment, { type: 'variable' }>,
                            });
                            setConfigureOpen(true);
                          }
                        : undefined
                    }
                  />
                ))}
              </div>
            </SortableContext>
          </div>
        </div>

        <DragOverlay zIndex={10060}>
          {activeDragId ? (
            <FormulaTokenChipView
              label={activeDragLabel}
              variant="palette"
              showGrip
              className="shadow-lg ring-2 ring-violet-400"
            />
          ) : null}
        </DragOverlay>
      </DndContext>

      {configureOpen && configureTarget && (
        <FormulaTokenConfigureSheet
          open={configureOpen}
          onOpenChange={setConfigureOpen}
          target={configureTarget}
          allSchemaFields={allSchemaFields}
          checklistByRefId={checklistByRefId}
          relationOutgoingKinds={relationOutgoingKinds}
          targetFieldsBySchemaId={targetFieldsBySchemaId}
          aggregationTypes={aggregationTypes}
          onApply={(itemId, segment) => {
            emitItems(items.map((i) => (i.id === itemId ? { ...i, segment } : i)));
          }}
        />
      )}
    </div>
  );
}
