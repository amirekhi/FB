'use client';

import React, { useMemo, useCallback, useRef, useEffect, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { DND_POINTER_SENSOR_OPTIONS } from '@/gradian-ui/shared/utils/dnd-kit-sensors';
import { GripVertical, ArrowUpNarrowWide, ArrowDownWideNarrow, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FieldPickerSearchInput } from '@/gradian-ui/data-display/components/FieldPickerSearchInput';
import { filterFieldPickerItems } from '@/gradian-ui/data-display/utils/field-picker-search.util';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { cn } from '@/lib/utils';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { SortConfig } from '@/gradian-ui/shared/utils/sort-utils';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getFieldLabel, getSystemFieldsList, humanizeFieldName } from '@/gradian-ui/shared/utils/field-label';
import { resolveDisplayedFieldLabel } from '@/gradian-ui/shared/utils/entity-system-field-label';

export type DraggableCheckboxDialogMode = 'sorting' | 'grouping' | 'selecting';

/** Single-schema: value is sort or group config. */
export interface DraggableCheckboxDialogPropsBase {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  componentType: DraggableCheckboxDialogMode;
  enableAccordion?: boolean;
  schema?: FormSchema | null;
  /** Multi-schema: list of schemas and which ids are in graph (for accordion by schema). */
  schemas?: FormSchema[];
  schemaIdsInGraph?: string[];
  title?: string;
  requireApply?: boolean;
  onApply?: () => void;
  excludedFieldIds?: Set<string>;
  excludeMetadataFields?: boolean;
  /** Related-total metrics as sort targets (`__rc:…` keys); shown in Sort dialog when sorting. */
  relationCalculationSortOptions?: Array<{ id: string; name: string; label: string }>;
}

export interface DraggableCheckboxDialogSortProps extends DraggableCheckboxDialogPropsBase {
  componentType: 'sorting';
  value: SortConfig[];
  onChange: (value: SortConfig[]) => void;
}

export interface DraggableCheckboxDialogGroupProps extends DraggableCheckboxDialogPropsBase {
  componentType: 'grouping';
  value: { column: string }[];
  onChange: (value: { column: string }[]) => void;
}

export type DraggableCheckboxDialogProps = DraggableCheckboxDialogSortProps | DraggableCheckboxDialogGroupProps;

function SortableSortRow({
  item,
  columnLabel,
  onRemove,
  onToggleDirection,
  isSortable,
}: {
  item: SortConfig;
  columnLabel: string;
  onRemove: () => void;
  onToggleDirection: () => void;
  isSortable: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.column,
    disabled: !isSortable,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition: isDragging ? undefined : transition,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn('relative w-full max-w-full min-w-0', isDragging && 'z-10 opacity-80')}
    >
      <div
        className={cn(
          'flex w-full max-w-full min-w-0 items-center gap-1 rounded-lg border px-2 py-1.5 min-h-[32px] text-xs transition-all text-slate-900 dark:text-slate-100',
          isDragging
            ? 'border-violet-400/80 bg-violet-50/55 shadow-md shadow-violet-200/25 ring-1 ring-violet-300/30 dark:border-violet-500/70 dark:bg-violet-950/30 dark:shadow-violet-950/25 dark:ring-violet-500/20'
            : 'border-slate-200 bg-slate-50/90 dark:border-slate-700 dark:bg-slate-800/50'
        )}
      >
        <button
          {...attributes}
          {...listeners}
          type="button"
          disabled={!isSortable}
          className={cn(
            'inline-flex h-5 w-5 items-center justify-center rounded border cursor-grab active:cursor-grabbing touch-none select-none shrink-0',
            isDragging
              ? 'border-violet-300/70 bg-violet-100/50 text-violet-700/90 dark:border-violet-600/60 dark:bg-violet-900/35 dark:text-violet-200/90'
              : 'border-slate-300/80 bg-slate-50/80 text-muted-foreground dark:border-slate-600/80 dark:bg-slate-800/70 dark:text-slate-300',
            !isSortable && 'cursor-default opacity-40'
          )}
          aria-label="Drag to reorder"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
        <div className="flex-1 min-w-0">
          <span className="block truncate font-medium">{columnLabel}</span>
        </div>
        <button
          type="button"
          onClick={onToggleDirection}
          className={cn(
            'p-0.5 rounded shrink-0 transition-colors',
            isDragging ? 'hover:bg-violet-200/45 dark:hover:bg-violet-900/35' : 'hover:bg-slate-200 dark:hover:bg-slate-700'
          )}
          aria-label={item.isAscending ? 'Change to descending' : 'Change to ascending'}
        >
          {item.isAscending ? (
            <ArrowUpNarrowWide
              className={cn('h-3.5 w-3.5', isDragging ? 'text-violet-700/85 dark:text-violet-200/85' : 'text-slate-600 dark:text-slate-400')}
            />
          ) : (
            <ArrowDownWideNarrow
              className={cn('h-3.5 w-3.5', isDragging ? 'text-violet-700/85 dark:text-violet-200/85' : 'text-slate-600 dark:text-slate-400')}
            />
          )}
        </button>
        <button
          type="button"
          className={cn(
            'inline-flex h-6 w-6 items-center justify-center rounded shrink-0 text-slate-600 hover:text-red-600 dark:text-slate-300',
            isDragging ? 'hover:bg-violet-200/45 dark:hover:bg-violet-900/35' : 'hover:bg-slate-200 dark:hover:bg-slate-700'
          )}
          onClick={onRemove}
          aria-label="Remove"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function SortableGroupRow({
  column,
  columnLabel,
  onRemove,
}: {
  column: string;
  columnLabel: string;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: column });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition: isDragging ? undefined : transition,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn('relative w-full max-w-full min-w-0', isDragging && 'z-10 opacity-80')}
    >
      <div
        className={cn(
          'flex w-full max-w-full min-w-0 items-center gap-1 rounded-lg border px-2 py-1.5 min-h-[32px] text-xs transition-all text-slate-900 dark:text-slate-100',
          isDragging
            ? 'border-violet-400/80 bg-violet-50/55 shadow-md shadow-violet-200/25 ring-1 ring-violet-300/30 dark:border-violet-500/70 dark:bg-violet-950/30 dark:shadow-violet-950/25 dark:ring-violet-500/20'
            : 'border-slate-200 bg-slate-50/90 dark:border-slate-700 dark:bg-slate-800/50'
        )}
      >
        <button
          {...attributes}
          {...listeners}
          type="button"
          className={cn(
            'inline-flex h-5 w-5 items-center justify-center rounded border cursor-grab active:cursor-grabbing touch-none select-none shrink-0',
            isDragging
              ? 'border-violet-300/70 bg-violet-100/50 text-violet-700/90 dark:border-violet-600/60 dark:bg-violet-900/35 dark:text-violet-200/90'
              : 'border-slate-300/80 bg-slate-50/80 text-muted-foreground dark:border-slate-600/80 dark:bg-slate-800/70 dark:text-slate-300'
          )}
          aria-label="Drag to reorder"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
        <div className="flex-1 min-w-0 truncate font-medium">{columnLabel}</div>
        <button
          type="button"
          className={cn(
            'inline-flex h-6 w-6 items-center justify-center rounded shrink-0 text-slate-600 hover:text-red-600 dark:text-slate-300',
            isDragging ? 'hover:bg-violet-200/45 dark:hover:bg-violet-900/35' : 'hover:bg-slate-200 dark:hover:bg-slate-700'
          )}
          onClick={onRemove}
          aria-label="Remove"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

// responsiveFullScreen DialogContent uses lg:grid by default — override with lg:flex so
// flex-1 + min-h-0 children can scroll (grid breaks the height chain).
const DIALOG_SHELL_CLASS =
  'flex h-full min-h-0 w-full max-w-full max-h-full flex-col overflow-hidden gap-0 p-3 sm:max-w-3xl sm:p-4 lg:h-auto lg:max-h-[96vh] lg:max-w-5xl lg:flex lg:flex-col lg:p-6 xl:max-w-6xl';
const FIELD_CHECKBOX_GRID_CLASS =
  'grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-3';
const DIALOG_BODY_CLASS =
  'flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-hidden lg:flex-row lg:gap-4';
const LEFT_PANEL_CLASS =
  'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700';
const RIGHT_PANEL_CLASS =
  'flex min-h-[120px] w-full max-h-[38vh] shrink-0 flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 lg:w-80 lg:max-h-none lg:min-h-0';

function FieldCheckboxList({
  fields,
  searchQuery,
  isChecked,
  onToggle,
  language,
  defaultLang,
}: {
  fields: Array<{ id: string; label: string }>;
  searchQuery: string;
  isChecked: (id: string) => boolean;
  onToggle: (id: string) => void;
  language: string;
  defaultLang: string;
}) {
  const filtered = filterFieldPickerItems(fields, searchQuery);
  if (filtered.length === 0) {
    const trimmed = searchQuery.trim();
    return (
      <p className="px-1 py-3 text-sm text-muted-foreground">
        {trimmed
          ? getT(TRANSLATION_KEYS.MESSAGE_NO_ITEMS_FOUND_MATCHING, language, defaultLang).replace(
              '{0}',
              trimmed,
            )
          : getT(TRANSLATION_KEYS.MESSAGE_NO_OPTIONS_FOUND, language, defaultLang)}
      </p>
    );
  }

  return (
    <div className={FIELD_CHECKBOX_GRID_CLASS}>
      {filtered.map((field) => (
        <label
          key={field.id}
          className="flex min-w-0 cursor-pointer items-start gap-2 rounded-lg px-2 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/80"
        >
          <Checkbox
            checked={isChecked(field.id)}
            onCheckedChange={() => onToggle(field.id)}
            className="mt-0.5 shrink-0"
          />
          <span
            className="min-w-0 flex-1 text-start text-sm leading-snug line-clamp-2 wrap-break-word"
            title={field.label}
          >
            {field.label}
          </span>
        </label>
      ))}
    </div>
  );
}

function DialogApplyFooter({
  language,
  defaultLang,
  onCancel,
  onApply,
}: {
  language: string;
  defaultLang: string;
  onCancel: () => void;
  onApply: () => void;
}) {
  return (
    <DialogFooter className="mt-3 shrink-0 gap-2 border-t border-slate-200 pt-3 dark:border-slate-700 sm:justify-end">
      <Button variant="outline" onClick={onCancel} className="w-full sm:w-auto">
        {getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang)}
      </Button>
      <Button onClick={onApply} className="w-full px-4 sm:w-auto">
        {getT(TRANSLATION_KEYS.BUTTON_APPLY, language, defaultLang)}
      </Button>
    </DialogFooter>
  );
}

export function DraggableCheckboxDialog(props: DraggableCheckboxDialogProps) {
  const {
    open,
    onOpenChange,
    componentType,
    enableAccordion = false,
    schema,
    schemas,
    schemaIdsInGraph,
    title,
    requireApply = false,
    onApply,
    excludedFieldIds,
    excludeMetadataFields = false,
    relationCalculationSortOptions,
  } = props;

  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const sensors = useSensors(
    useSensor(PointerSensor, DND_POINTER_SENSOR_OPTIONS),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const effectiveSchema = schema ?? null;
  const multiSchema = Boolean(schemas?.length && schemaIdsInGraph?.length);
  const schemaIdToSchema = useMemo(() => {
    if (!schemas?.length) return new Map<string, FormSchema>();
    const m = new Map<string, FormSchema>();
    for (const s of schemas) m.set(s.id, s);
    return m;
  }, [schemas]);

  // Per-schema field list including all system fields (id, status, entityType, createdBy, createdAt, updatedBy, updatedAt, and companyId when schema is company-based). Used for grouping and select-columns dialogs in multi-schema mode.
  const availableFieldsBySchema = useMemo(() => {
    if (!multiSchema || !schemaIdsInGraph?.length) return new Map<string, Array<{ id: string; name: string; label: string }>>();
    const out = new Map<string, Array<{ id: string; name: string; label: string }>>();
    for (const schemaId of schemaIdsInGraph) {
      const schema = schemaIdToSchema.get(schemaId);
      const systemList = getSystemFieldsList({ schema: schema ?? undefined, language, defaultLang });
      const list: Array<{ id: string; name: string; label: string }> = [];
      const seenFieldIds = new Set<string>();
      if (schema?.fields) {
        for (const f of schema.fields as Array<{
          id: string;
          name?: string;
          label?: string;
          hidden?: boolean;
          inactive?: boolean;
        }>) {
          if (f.hidden || f.inactive || excludedFieldIds?.has(f.id)) continue;
          if (excludeMetadataFields && (f.id === 'id' || f.id === 'createdAt' || f.id === 'updatedAt')) continue;
          if (seenFieldIds.has(f.id)) continue;
          const label = resolveDisplayedFieldLabel(f, schema, language, defaultLang) || humanizeFieldName(f.name ?? f.id);
          list.push({ id: f.id, name: f.name ?? f.id, label });
          seenFieldIds.add(f.id);
        }
      }
      for (const sf of systemList) {
        if (seenFieldIds.has(sf.id)) continue;
        list.push(sf);
        seenFieldIds.add(sf.id);
      }
      out.set(schemaId, list);
    }
    return out;
  }, [multiSchema, schemaIdsInGraph, schemaIdToSchema, excludedFieldIds, excludeMetadataFields, language, defaultLang]);

  // All system fields (SYSTEM_FIELDS_BASE) for sorting/grouping single-schema; companyId excluded when schema is not company-based.
  const systemFields = useMemo(
    () => getSystemFieldsList({ schema: effectiveSchema, language, defaultLang }),
    [effectiveSchema, language, defaultLang]
  );

  const availableColumns = useMemo(() => {
    if (!effectiveSchema?.fields?.length) return [];
    const visible = (
      effectiveSchema.fields as Array<{
        id: string;
        name?: string;
        label?: string;
        hidden?: boolean;
        inactive?: boolean;
      }>
    ).filter((f) => {
      if (f.hidden || f.inactive) return false;
      if (excludedFieldIds?.has(f.id)) return false;
      if (excludeMetadataFields && (f.id === 'id' || f.id === 'createdAt' || f.id === 'updatedAt')) return false;
      return true;
    });
    return visible.map((f) => ({
      id: f.id,
      name: f.name ?? f.id,
      label: resolveDisplayedFieldLabel(f, effectiveSchema, language, defaultLang) || humanizeFieldName(f.name ?? f.id),
    }));
  }, [effectiveSchema, excludedFieldIds, excludeMetadataFields, language, defaultLang]);

  const relationSortCols = relationCalculationSortOptions ?? [];

  const hasRelationSortOpts = componentType === 'sorting' && relationSortCols.length > 0;

  const hasColumns = multiSchema && componentType === 'grouping'
    ? Array.from(availableFieldsBySchema.values()).some((arr) => arr.length > 0)
    : availableColumns.length > 0 || systemFields.length > 0 || hasRelationSortOpts;

  const sortValue = componentType === 'sorting' ? (props as DraggableCheckboxDialogSortProps).value : [];
  const groupValue = componentType === 'grouping' ? (props as DraggableCheckboxDialogGroupProps).value : [];

  const [sortDraft, setSortDraft] = useState<SortConfig[]>(sortValue);
  const [groupDraft, setGroupDraft] = useState<{ column: string }[]>(groupValue);
  const [openAccordion, setOpenAccordion] = useState<string | undefined>(undefined);
  const [fieldSearch, setFieldSearch] = useState('');
  useEffect(() => {
    if (open) {
      setFieldSearch('');
      setSortDraft(componentType === 'sorting' ? (props as DraggableCheckboxDialogSortProps).value : []);
      setGroupDraft(componentType === 'grouping' ? (props as DraggableCheckboxDialogGroupProps).value : []);
    }
  }, [open, componentType, props.value]);

  const sortDisplayValue = requireApply && componentType === 'sorting' ? sortDraft : (componentType === 'sorting' ? sortValue : []);
  const groupDisplayValue = requireApply && componentType === 'grouping' ? groupDraft : (componentType === 'grouping' ? groupValue : []);

  const sortValueRef = useRef(sortDisplayValue);
  const groupValueRef = useRef(groupDisplayValue);
  useEffect(() => {
    sortValueRef.current = sortDisplayValue;
  }, [sortDisplayValue]);
  useEffect(() => {
    groupValueRef.current = groupDisplayValue;
  }, [groupDisplayValue]);

  const onSortChange = componentType === 'sorting' ? (props as DraggableCheckboxDialogSortProps).onChange : undefined;
  const onGroupChange = componentType === 'grouping' ? (props as DraggableCheckboxDialogGroupProps).onChange : undefined;

  const handleToggle = useCallback(
    (columnId: string) => {
      const col =
        availableColumns.find((c) => c.id === columnId) ||
        systemFields.find((f) => f.id === columnId) ||
        relationSortCols.find((r) => r.id === columnId);
      if (!col || componentType !== 'sorting' || !onSortChange) return;
      const name = col.name;
      const cur = sortValueRef.current;
      const isSelected = cur.some((item) => item.column === name);
      const next = isSelected ? cur.filter((item) => item.column !== name) : [...cur, { column: name, isAscending: true }];
      if (requireApply) setSortDraft(next);
      else onSortChange(next);
    },
    [availableColumns, systemFields, relationSortCols, onSortChange, requireApply, componentType]
  );

  const handleRemoveSort = useCallback(
    (column: string) => {
      if (componentType !== 'sorting' || !onSortChange) return;
      const next = sortValueRef.current.filter((item) => item.column !== column);
      if (requireApply) setSortDraft(next);
      else onSortChange(next);
    },
    [onSortChange, requireApply, componentType]
  );

  const handleToggleDirection = useCallback(
    (column: string) => {
      if (componentType !== 'sorting' || !onSortChange) return;
      const next = sortValueRef.current.map((item) => (item.column === column ? { ...item, isAscending: !item.isAscending } : item));
      if (requireApply) setSortDraft(next);
      else onSortChange(next);
    },
    [onSortChange, requireApply, componentType]
  );

  const handleDragEndSort = useCallback(
    (event: DragEndEvent) => {
      if (componentType !== 'sorting' || !onSortChange) return;
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const cur = sortValueRef.current;
      const oldIndex = cur.findIndex((item) => item.column === active.id);
      const newIndex = cur.findIndex((item) => item.column === over.id);
      if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return;
      const reordered = arrayMove(cur, oldIndex, newIndex);
      if (requireApply) setSortDraft(reordered);
      else onSortChange(reordered);
    },
    [onSortChange, requireApply, componentType]
  );

  const handleClearAllSort = useCallback(() => {
    if (componentType !== 'sorting' || !onSortChange) return;
    if (requireApply) setSortDraft([]);
    else onSortChange([]);
  }, [onSortChange, requireApply, componentType]);

  const handleApplySort = useCallback(() => {
    if (componentType !== 'sorting' || !onSortChange) return;
    onSortChange(sortDraft);
    onApply?.();
  }, [sortDraft, onSortChange, onApply, componentType]);

  const handleToggleGroup = useCallback(
    (columnId: string) => {
      if (componentType !== 'grouping' || !onGroupChange) return;
      const col = !multiSchema ? (availableColumns.find((c) => c.id === columnId) || systemFields.find((f) => f.id === columnId)) : null;
      const name = multiSchema ? columnId : (col?.name ?? columnId);
      if (!multiSchema && !col) return;
      const cur = groupValueRef.current;
      const isSelected = cur.some((item) => item.column === name);
      const next = isSelected ? cur.filter((item) => item.column !== name) : [...cur, { column: name }];
      if (requireApply) setGroupDraft(next);
      else onGroupChange(next);
    },
    [availableColumns, systemFields, onGroupChange, requireApply, componentType, multiSchema]
  );

  const handleRemoveGroup = useCallback(
    (column: string) => {
      if (componentType !== 'grouping' || !onGroupChange) return;
      const next = groupValueRef.current.filter((item) => item.column !== column);
      if (requireApply) setGroupDraft(next);
      else onGroupChange(next);
    },
    [onGroupChange, requireApply, componentType]
  );

  const handleDragEndGroup = useCallback(
    (event: DragEndEvent) => {
      if (componentType !== 'grouping' || !onGroupChange) return;
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const cur = groupValueRef.current;
      const oldIndex = cur.findIndex((item) => item.column === active.id);
      const newIndex = cur.findIndex((item) => item.column === over.id);
      if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return;
      const reordered = arrayMove(cur, oldIndex, newIndex);
      if (requireApply) setGroupDraft(reordered);
      else onGroupChange(reordered);
    },
    [onGroupChange, requireApply, componentType]
  );

  const handleClearAllGroup = useCallback(() => {
    if (componentType !== 'grouping' || !onGroupChange) return;
    if (requireApply) setGroupDraft([]);
    else onGroupChange([]);
  }, [onGroupChange, requireApply, componentType]);

  const handleApplyGroup = useCallback(() => {
    if (componentType !== 'grouping' || !onGroupChange) return;
    onGroupChange(groupDraft);
    onApply?.();
  }, [groupDraft, onGroupChange, onApply, componentType]);

  const getColumnLabel = (column: string) => {
    const rel = relationSortCols.find((r) => r.name === column);
    if (rel) return rel.label;
    const c = availableColumns.find((x) => x.name === column) || systemFields.find((x) => x.name === column);
    return c?.label ?? column;
  };

  const getGroupColumnLabel = (column: string) => {
    if (multiSchema && column.includes(':')) {
      const idx = column.indexOf(':');
      const schemaId = column.slice(0, idx);
      const fieldId = column.slice(idx + 1);
      const s = schemaIdToSchema.get(schemaId);
      return getFieldLabel(s, fieldId, language, defaultLang);
    }
    return getFieldLabel(effectiveSchema, column, language, defaultLang);
  };

  if (componentType === 'sorting') {
    const rightTitle = getT(TRANSLATION_KEYS.LABEL_SORT_ORDER, language, defaultLang);
    const emptyMessage = getT(TRANSLATION_KEYS.MESSAGE_SELECT_COLUMNS_FROM_LEFT, language, defaultLang);
    const filteredRelationSortCols = filterFieldPickerItems(relationSortCols, fieldSearch);
    const showRelationSection =
      hasRelationSortOpts && (!fieldSearch.trim() || filteredRelationSortCols.length > 0);

    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent responsiveFullScreen className={DIALOG_SHELL_CLASS}>
          <DialogHeader className="shrink-0 pb-2">
            <DialogTitle className="pe-8 text-base sm:text-lg">
              {title ?? getT(TRANSLATION_KEYS.TITLE_SORT_DATA, language, defaultLang)}
            </DialogTitle>
          </DialogHeader>
          <div className={DIALOG_BODY_CLASS}>
            <div className={LEFT_PANEL_CLASS}>
              <div className="shrink-0 space-y-2 border-b border-slate-200 p-3 dark:border-slate-700">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {getT(TRANSLATION_KEYS.LABEL_COLUMNS, language, defaultLang)}
                </p>
                <FieldPickerSearchInput value={fieldSearch} onChange={setFieldSearch} autoFocus />
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-3">
                {!hasColumns ? (
                  <p className="text-sm text-muted-foreground">
                    {getT(TRANSLATION_KEYS.MESSAGE_NO_COLUMNS_AVAILABLE_FOR_SORTING, language, defaultLang)}
                  </p>
                ) : (
                  <div className="space-y-4">
                    {availableColumns.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-400">
                          {getT(TRANSLATION_KEYS.LABEL_COLUMNS, language, defaultLang)}
                        </p>
                        <FieldCheckboxList
                          fields={availableColumns}
                          searchQuery={fieldSearch}
                          isChecked={(id) => {
                            const col = availableColumns.find((c) => c.id === id);
                            return col ? sortDisplayValue.some((item) => item.column === col.name) : false;
                          }}
                          onToggle={handleToggle}
                          language={language}
                          defaultLang={defaultLang}
                        />
                      </div>
                    )}
                    {systemFields.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-400">
                          {getT(TRANSLATION_KEYS.LABEL_SYSTEM, language, defaultLang)}
                        </p>
                        <FieldCheckboxList
                          fields={systemFields}
                          searchQuery={fieldSearch}
                          isChecked={(id) => {
                            const field = systemFields.find((f) => f.id === id);
                            return field ? sortDisplayValue.some((item) => item.column === field.name) : false;
                          }}
                          onToggle={handleToggle}
                          language={language}
                          defaultLang={defaultLang}
                        />
                      </div>
                    )}
                    {showRelationSection && (
                      <div className="space-y-2 rounded-xl border border-violet-200/70 bg-linear-to-br from-violet-50/90 via-white to-slate-50/80 p-3 shadow-sm dark:border-violet-800/50 dark:from-violet-950/35 dark:via-slate-950/40 dark:to-slate-950/30">
                        <p className="text-xs font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300">
                          {getT(TRANSLATION_KEYS.LABEL_RELATION_CALCULATIONS_SORT_SECTION, language, defaultLang)}
                        </p>
                        <p className="text-[11px] leading-snug text-muted-foreground">
                          {getT(TRANSLATION_KEYS.HINT_RELATION_CALCULATIONS_SORT_SECTION, language, defaultLang)}
                        </p>
                        <FieldCheckboxList
                          fields={filteredRelationSortCols}
                          searchQuery=""
                          isChecked={(id) => {
                            const col = relationSortCols.find((c) => c.id === id);
                            return col ? sortDisplayValue.some((item) => item.column === col.name) : false;
                          }}
                          onToggle={handleToggle}
                          language={language}
                          defaultLang={defaultLang}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className={RIGHT_PANEL_CLASS}>
              <div className="mb-2 flex min-w-0 items-center justify-between gap-2 border-b border-slate-200 p-3 pb-2 dark:border-slate-700">
                <p className="min-w-0 truncate text-sm font-medium text-slate-900 dark:text-slate-100">{rightTitle}</p>
                {sortDisplayValue.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 shrink-0 text-xs text-muted-foreground hover:text-red-600"
                    onClick={handleClearAllSort}
                  >
                    {getT(TRANSLATION_KEYS.BUTTON_CLEAR_ALL, language, defaultLang)}
                  </Button>
                )}
              </div>
              <div className="min-h-[120px] min-w-0 flex-1 overflow-y-auto overflow-x-hidden px-3 pb-3">
                {sortDisplayValue.length === 0 ? (
                  <p className="py-4 text-sm text-muted-foreground">{emptyMessage}</p>
                ) : (
                  <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEndSort}>
                    <SortableContext items={sortDisplayValue.map((i) => i.column)} strategy={verticalListSortingStrategy}>
                      <div className="flex min-w-0 flex-col gap-1">
                        {sortDisplayValue.map((item) => (
                          <SortableSortRow
                            key={item.column}
                            item={item}
                            columnLabel={getColumnLabel(item.column)}
                            onRemove={() => handleRemoveSort(item.column)}
                            onToggleDirection={() => handleToggleDirection(item.column)}
                            isSortable={sortDisplayValue.length > 1}
                          />
                        ))}
                      </div>
                    </SortableContext>
                  </DndContext>
                )}
              </div>
            </div>
          </div>
          {requireApply ? (
            <DialogApplyFooter
              language={language}
              defaultLang={defaultLang}
              onCancel={() => onOpenChange(false)}
              onApply={handleApplySort}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    );
  }

  // componentType === 'grouping'
  const rightTitleGroup = getT(TRANSLATION_KEYS.LABEL_GROUP_ORDER_DRAG, language ?? defaultLang, defaultLang);
  const emptyMessageGroup = getT(TRANSLATION_KEYS.MESSAGE_SELECT_COLUMNS_FROM_LEFT_GROUP, language ?? defaultLang, defaultLang);

  const leftPanelGrouping = multiSchema ? (
    schemaIdsInGraph?.length === 0 ? (
      <p className="text-sm text-muted-foreground">
        {getT(TRANSLATION_KEYS.MESSAGE_ADD_SCHEMAS_TO_GRAPH_FIRST, language ?? defaultLang, defaultLang)}
      </p>
    ) : (() => {
      const visibleSchemaIds =
        schemaIdsInGraph?.filter((schemaId) => {
          const fields = availableFieldsBySchema.get(schemaId) ?? [];
          return filterFieldPickerItems(fields, fieldSearch).length > 0;
        }) ?? [];
      if (visibleSchemaIds.length === 0) {
        const trimmed = fieldSearch.trim();
        return (
          <p className="text-sm text-muted-foreground">
            {trimmed
              ? getT(TRANSLATION_KEYS.MESSAGE_NO_ITEMS_FOUND_MATCHING, language, defaultLang).replace(
                  '{0}',
                  trimmed,
                )
              : getT(TRANSLATION_KEYS.MESSAGE_NO_OPTIONS_FOUND, language, defaultLang)}
          </p>
        );
      }
      return (
      <Accordion type="single" collapsible value={openAccordion} onValueChange={setOpenAccordion} className="w-full">
        {visibleSchemaIds.map((schemaId) => {
          const schemaItem = schemaIdToSchema.get(schemaId);
          const fields = availableFieldsBySchema.get(schemaId) ?? [];
          const visibleFields = filterFieldPickerItems(fields, fieldSearch);
          const name = schemaItem?.plural_name || schemaItem?.singular_name || schemaId;
          return (
            <AccordionItem key={schemaId} value={schemaId}>
              <AccordionTrigger className="py-3 text-sm">{name}</AccordionTrigger>
              <AccordionContent>
                <FieldCheckboxList
                  fields={visibleFields.map((field) => ({
                    id: `${schemaId}:${field.id}`,
                    label: field.label,
                  }))}
                  searchQuery=""
                  isChecked={(compositeId) => groupDisplayValue.some((item) => item.column === compositeId)}
                  onToggle={handleToggleGroup}
                  language={language}
                  defaultLang={defaultLang}
                />
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
      );
    })()
  ) : (
    <div className="space-y-4">
      {availableColumns.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-400">
            {getT(TRANSLATION_KEYS.LABEL_COLUMNS, language, defaultLang)}
          </p>
          <FieldCheckboxList
            fields={availableColumns}
            searchQuery={fieldSearch}
            isChecked={(id) => {
              const col = availableColumns.find((c) => c.id === id);
              return col ? groupDisplayValue.some((item) => item.column === col.name) : false;
            }}
            onToggle={handleToggleGroup}
            language={language}
            defaultLang={defaultLang}
          />
        </div>
      )}
      {systemFields.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-400">
            {getT(TRANSLATION_KEYS.LABEL_SYSTEM, language, defaultLang)}
          </p>
          <FieldCheckboxList
            fields={systemFields}
            searchQuery={fieldSearch}
            isChecked={(id) => {
              const field = systemFields.find((f) => f.id === id);
              return field ? groupDisplayValue.some((item) => item.column === field.name) : false;
            }}
            onToggle={handleToggleGroup}
            language={language}
            defaultLang={defaultLang}
          />
        </div>
      )}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent responsiveFullScreen className={DIALOG_SHELL_CLASS}>
        <DialogHeader className="shrink-0 pb-2">
          <DialogTitle className="pe-8 text-base sm:text-lg">
            {title ?? getT(TRANSLATION_KEYS.TITLE_GROUP_BY, language ?? defaultLang, defaultLang)}
          </DialogTitle>
        </DialogHeader>
        <div className={DIALOG_BODY_CLASS}>
          <div className={LEFT_PANEL_CLASS}>
            <div className="shrink-0 space-y-2 border-b border-slate-200 p-3 dark:border-slate-700">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {multiSchema
                  ? getT(TRANSLATION_KEYS.LABEL_SCHEMAS_IN_GRAPH, language ?? defaultLang, defaultLang)
                  : getT(TRANSLATION_KEYS.LABEL_COLUMNS, language ?? defaultLang, defaultLang)}
              </p>
              <FieldPickerSearchInput value={fieldSearch} onChange={setFieldSearch} autoFocus />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-3">
              {!hasColumns ? (
                <p className="text-sm text-muted-foreground">
                  {getT(TRANSLATION_KEYS.MESSAGE_NO_COLUMNS_AVAILABLE_FOR_SORTING, language, defaultLang)}
                </p>
              ) : (
                leftPanelGrouping
              )}
            </div>
          </div>
          <div className={RIGHT_PANEL_CLASS}>
            <div className="mb-2 flex min-w-0 items-center justify-between gap-2 border-b border-slate-200 p-3 pb-2 dark:border-slate-700">
              <p className="min-w-0 truncate text-sm font-medium text-slate-900 dark:text-slate-100">{rightTitleGroup}</p>
              {groupDisplayValue.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 shrink-0 text-xs text-muted-foreground hover:text-red-600"
                  onClick={handleClearAllGroup}
                >
                  {getT(TRANSLATION_KEYS.BUTTON_CLEAR_ALL, language, defaultLang)}
                </Button>
              )}
            </div>
            <div className="min-h-[120px] min-w-0 flex-1 overflow-y-auto overflow-x-hidden px-3 pb-3">
              {groupDisplayValue.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">{emptyMessageGroup}</p>
              ) : (
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEndGroup}>
                  <SortableContext items={groupDisplayValue.map((i) => i.column)} strategy={verticalListSortingStrategy}>
                    <div className="flex min-w-0 flex-col gap-1">
                      {groupDisplayValue.map((item) => (
                        <SortableGroupRow
                          key={item.column}
                          column={item.column}
                          columnLabel={getGroupColumnLabel(item.column)}
                          onRemove={() => handleRemoveGroup(item.column)}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              )}
            </div>
          </div>
        </div>
        {requireApply ? (
          <DialogApplyFooter
            language={language}
            defaultLang={defaultLang}
            onCancel={() => onOpenChange(false)}
            onApply={handleApplyGroup}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

DraggableCheckboxDialog.displayName = 'DraggableCheckboxDialog';
