'use client';

import React, { useCallback, useMemo, useState } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ChevronDown, ChevronLeft, ChevronRight, GripVertical } from 'lucide-react';
import { cn } from '@/gradian-ui/shared/utils';
import { DND_POINTER_SENSOR_OPTIONS } from '@/gradian-ui/shared/utils/dnd-kit-sensors';
import { getValueByRole } from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import {
  FORM_SECTION_CONTAINER_CLASS,
  FORM_SECTION_REPEATING_ITEMS_GRID_CLASS,
} from '@/gradian-ui/form-builder/utils/form-section-layout';
import { HierarchyExpandCollapseControls } from '@/gradian-ui/data-display/components/HierarchyExpandCollapseControls';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { useLanguageStore } from '@/stores/language.store';
import {
  getT,
  getDefaultLanguage,
  isRTL,
} from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

export type AccordionReorderItem = {
  edgeId: string;
  entityId: string;
  title: string;
  entity: Record<string, unknown>;
};

type SortableReorderRowProps = {
  item: AccordionReorderItem;
  title: string;
  expanded: boolean;
  onToggleExpanded: () => void;
  isRtl: boolean;
  dragAriaLabel: string;
  idLabel: string;
  renderBody?: (entity: Record<string, unknown>) => React.ReactNode;
};

function SortableReorderRow({
  item,
  title,
  expanded,
  onToggleExpanded,
  isRtl,
  dragAriaLabel,
  idLabel,
  renderBody,
}: SortableReorderRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.edgeId });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const CollapsedChevron = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'flex min-h-0 min-w-0 flex-col rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-600 dark:bg-slate-800',
        isDragging && 'z-10 opacity-90 shadow-md',
      )}
    >
      <div className="flex items-center gap-2 px-3 py-2.5 sm:px-4">
        <button
          type="button"
          className="flex h-8 w-8 shrink-0 cursor-grab items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 active:cursor-grabbing dark:hover:bg-slate-700 dark:hover:text-slate-200 touch-none"
          aria-label={dragAriaLabel}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-2 text-start"
          onClick={onToggleExpanded}
          aria-expanded={expanded}
        >
          {expanded ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
          ) : (
            <CollapsedChevron className="h-4 w-4 shrink-0 text-slate-400" />
          )}
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900 dark:text-slate-100">
            {title}
          </span>
        </button>
      </div>
      {expanded && (
        <div className="min-w-0 flex-1 border-t border-slate-100 px-3 py-3 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300 sm:px-4">
          {renderBody ? (
            renderBody(item.entity)
          ) : (
            <div className="truncate text-xs text-slate-500 dark:text-slate-400">
              {idLabel}: {String(item.entity.id ?? '')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function buildAccordionReorderItems(params: {
  entities: Array<Record<string, unknown>>;
  targetSchemaData: FormSchema | null;
  targetSchema?: string;
}): AccordionReorderItem[] {
  const { entities, targetSchemaData, targetSchema } = params;
  return entities
    .map((entity, index) => {
      const entityId = entity?.id != null ? String(entity.id) : '';
      const edgeId =
        entity?.__relationId != null
          ? String(entity.__relationId)
          : entityId;
      if (!edgeId || !entityId) return null;
      const title = targetSchemaData
        ? String(
            getValueByRole(targetSchemaData, entity, 'title') ||
              entity.name ||
              entity.title ||
              `${targetSchemaData.singular_name || targetSchema || 'Item'} ${index + 1}`,
          )
        : String(entity.name || entity.title || entityId);
      return { edgeId, entityId, title, entity };
    })
    .filter((item): item is AccordionReorderItem => item != null);
}

function resolveReorderItemTitle(
  item: AccordionReorderItem,
  targetSchemaData: FormSchema | null | undefined,
  targetSchema: string | undefined,
  index: number,
): string {
  if (targetSchemaData) {
    const fromRole = getValueByRole(targetSchemaData, item.entity, 'title');
    if (fromRole) return fromRole;
  }
  const name = item.entity.name ?? item.entity.title;
  if (typeof name === 'string' && name.trim()) return name;
  if (item.title) return item.title;
  return `${targetSchemaData?.singular_name || targetSchema || 'Item'} ${index + 1}`;
}

export interface AccordionRelationReorderListProps {
  items: AccordionReorderItem[];
  onChangeOrder: (next: AccordionReorderItem[]) => void;
  saving?: boolean;
  targetSchemaData?: FormSchema | null;
  targetSchema?: string;
}

export const AccordionRelationReorderList: React.FC<
  AccordionRelationReorderListProps
> = ({
  items,
  onChangeOrder,
  saving = false,
  targetSchemaData = null,
  targetSchema,
}) => {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const isRtl = isRTL(language);
  const dragAriaLabel = getT(TRANSLATION_KEYS.ARIA_DRAG_TO_REORDER, language, defaultLang);
  const idLabel = getT(TRANSLATION_KEYS.LABEL_ID, language, defaultLang);

  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const sensors = useSensors(
    useSensor(PointerSensor, DND_POINTER_SENSOR_OPTIONS),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const ids = useMemo(() => items.map((item) => item.edgeId), [items]);

  const allExpanded =
    items.length > 0 && items.every((item) => Boolean(expandedIds[item.edgeId]));
  const allCollapsed =
    items.length === 0 || items.every((item) => !expandedIds[item.edgeId]);

  const expandAll = useCallback(() => {
    const next: Record<string, boolean> = {};
    for (const item of items) next[item.edgeId] = true;
    setExpandedIds(next);
  }, [items]);

  const collapseAll = useCallback(() => {
    setExpandedIds({});
  }, []);

  const handleDragEnd = (event: DragEndEvent) => {
    if (saving) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = items.findIndex((item) => item.edgeId === String(active.id));
    const newIndex = items.findIndex((item) => item.edgeId === String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;
    onChangeOrder(arrayMove(items, oldIndex, newIndex));
  };

  return (
    <div className="space-y-3" dir={isRtl ? 'rtl' : 'ltr'}>
      {items.length > 0 && (
        <div className="flex items-center justify-end">
          <div className="h-9 rounded-xl bg-slate-50 px-1 shadow-sm dark:bg-slate-700">
            <HierarchyExpandCollapseControls
              onExpandAll={expandAll}
              onCollapseAll={collapseAll}
              expandDisabled={allExpanded || saving}
              collapseDisabled={allCollapsed || saving}
              variant="nobackground"
              size="icon"
            />
          </div>
        </div>
      )}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={ids} strategy={rectSortingStrategy}>
          <div className={FORM_SECTION_CONTAINER_CLASS}>
            <div className={FORM_SECTION_REPEATING_ITEMS_GRID_CLASS}>
              {items.map((item, index) => (
                <SortableReorderRow
                  key={item.edgeId}
                  item={item}
                  title={resolveReorderItemTitle(item, targetSchemaData, targetSchema, index)}
                  expanded={Boolean(expandedIds[item.edgeId])}
                  isRtl={isRtl}
                  dragAriaLabel={dragAriaLabel}
                  idLabel={idLabel}
                  onToggleExpanded={() =>
                    setExpandedIds((prev) => ({
                      ...prev,
                      [item.edgeId]: !prev[item.edgeId],
                    }))
                  }
                />
              ))}
            </div>
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
};
