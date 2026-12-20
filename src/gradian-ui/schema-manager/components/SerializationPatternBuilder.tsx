'use client';

import { Fragment, useCallback, useId, useMemo, useRef, useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragOverEvent,
  DragStartEvent,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  rectIntersection,
  useDroppable,
  useSensor,
  useSensors,
  type Collision,
  type CollisionDetection,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Plus } from 'lucide-react';
import type {
  SerializationPatternSegment,
  SerializationPatternTokenId,
  SerializationResetTokenId,
} from '../types/form-schema';
import {
  SERIALIZATION_PALETTE_ITEMS,
  SERIALIZATION_PATTERN_TOKENS,
  SERIALIZATION_RESET_TOKENS,
  compilePatternSegments,
  createSegmentId,
  paletteItemDragId,
  parsePaletteDragId,
} from '../utils/serialization-strategy-utils';
import { SerializationTokenChip, SerializationTokenChipView } from './SerializationTokenChip';
import { Button } from '@/components/ui/button';
import { TextInput } from '@/gradian-ui/form-builder/form-elements';
import { cn } from '@/gradian-ui/shared/utils';
import { DND_POINTER_SENSOR_OPTIONS } from '@/gradian-ui/shared/utils/dnd-kit-sensors';

export type PatternListItem = { id: string; segment: SerializationPatternSegment };
export type ResetListItem = { id: string; token: SerializationResetTokenId };

const PATTERN_DROP_ID = 'serialization-pattern-drop';
const RESET_DROP_ID = 'serialization-reset-drop';

function findSortableReorder<T extends { id: string }>(
  items: T[],
  activeId: string,
  overId: string,
  containerId: string,
): { oldIndex: number; newIndex: number } | null {
  const oldIndex = items.findIndex((item) => item.id === activeId);
  if (oldIndex === -1) return null;

  let newIndex = items.findIndex((item) => item.id === overId);
  if (newIndex === -1) {
    if (overId !== containerId) return null;
    newIndex = items.length - 1;
  }
  if (newIndex === oldIndex) return null;
  return { oldIndex, newIndex };
}

function preferItemCollisions(
  collisions: ReturnType<typeof pointerWithin>,
  containerIds: string[],
) {
  const itemHit = collisions.find((collision) => !containerIds.includes(String(collision.id)));
  return itemHit ? [itemHit] : collisions;
}

function prioritizePaletteCollisions(
  collisions: Collision[],
  patternItemIds: string[],
  resetItemIds: string[],
): Collision[] {
  if (collisions.length === 0) return collisions;

  const patternIdSet = new Set(patternItemIds);
  const resetIdSet = new Set(resetItemIds);
  const pick = (predicate: (id: string) => boolean) =>
    collisions.find((collision) => predicate(String(collision.id)));

  const resetItem = pick((id) => resetIdSet.has(id));
  if (resetItem) return [resetItem];

  const resetZone = pick((id) => id === RESET_DROP_ID);
  if (resetZone) return [resetZone];

  const patternItem = pick((id) => patternIdSet.has(id));
  if (patternItem) return [patternItem];

  const patternZone = pick((id) => id === PATTERN_DROP_ID);
  if (patternZone) return [patternZone];

  return collisions;
}

function resolvePaletteDropTarget(
  collisions: Collision[] | null,
  fallbackOverId: string,
  patternItemIds: string[],
  resetItemIds: string[],
): string {
  if (!collisions?.length) return fallbackOverId;
  return String(
    prioritizePaletteCollisions(collisions, patternItemIds, resetItemIds)[0]?.id ?? fallbackOverId,
  );
}

function createSerializationCollisionDetection(
  patternItemIds: string[],
  resetItemIds: string[],
): CollisionDetection {
  const containerIds = [PATTERN_DROP_ID, RESET_DROP_ID];
  const patternIdSet = new Set(patternItemIds);
  const resetIdSet = new Set(resetItemIds);

  return (args) => {
    const activeId = String(args.active.id);
    const isPaletteDrag = activeId.startsWith('palette:');
    const isPatternSortable = patternIdSet.has(activeId);
    const isResetSortable = resetIdSet.has(activeId);

    const pointerCollisions = pointerWithin(args);
    if (pointerCollisions.length > 0) {
      if (isPaletteDrag) {
        return prioritizePaletteCollisions(pointerCollisions, patternItemIds, resetItemIds);
      }
      if (isPatternSortable) {
        const patternHits = pointerCollisions.filter(
          (c) => patternIdSet.has(String(c.id)) || String(c.id) === PATTERN_DROP_ID,
        );
        if (patternHits.length > 0) {
          return preferItemCollisions(patternHits, containerIds);
        }
      }
      if (isResetSortable) {
        const resetHits = pointerCollisions.filter(
          (c) => resetIdSet.has(String(c.id)) || String(c.id) === RESET_DROP_ID,
        );
        if (resetHits.length > 0) {
          return preferItemCollisions(resetHits, containerIds);
        }
      }
      return pointerCollisions;
    }

    const intersectionCollisions = rectIntersection(args);
    if (intersectionCollisions.length > 0) {
      if (isPaletteDrag) {
        return prioritizePaletteCollisions(intersectionCollisions, patternItemIds, resetItemIds);
      }
      if (isPatternSortable || isResetSortable) {
        return preferItemCollisions(intersectionCollisions, containerIds);
      }
      return intersectionCollisions;
    }

    if (isPaletteDrag) {
      return prioritizePaletteCollisions(closestCenter(args), patternItemIds, resetItemIds);
    }

    return closestCenter(args);
  };
}

type DropPlaceholderVariant = 'pattern' | 'reset' | 'palette';

function DropPlaceholder({
  width,
  variant = 'pattern',
}: {
  width?: number | null;
  variant?: DropPlaceholderVariant;
}) {
  return (
    <div
      className={cn(
        'inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg border-2 border-dashed px-2.5',
        variant === 'pattern' &&
          'border-sky-300 bg-sky-50/60 dark:border-sky-700 dark:bg-sky-950/25',
        variant === 'reset' &&
          'border-amber-300 bg-amber-50/60 dark:border-amber-700 dark:bg-amber-950/25',
        variant === 'palette' &&
          'border-violet-300 bg-violet-50/60 dark:border-violet-700 dark:bg-violet-950/25',
      )}
      style={{ width: width ?? 96, minWidth: 64 }}
      aria-hidden
    />
  );
}

function SortablePatternItem({
  item,
  onTextChange,
  onRemove,
  placeholderWidth,
}: {
  item: PatternListItem;
  onTextChange: (id: string, value: string) => void;
  onRemove: (id: string) => void;
  placeholderWidth?: number | null;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });
  const style = isDragging
    ? undefined
    : {
        transform: CSS.Transform.toString(transform),
        transition,
      };

  const segment = item.segment;
  if (segment.type === 'text') {
    return (
      <div ref={setNodeRef} style={style} className="inline-flex">
        {isDragging ? (
          <DropPlaceholder width={placeholderWidth} variant="pattern" />
        ) : (
          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-1 py-0.5 min-h-10 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 shrink-0 touch-none p-1"
              {...attributes}
              {...listeners}
              aria-label="Drag text segment"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </button>
            <input
              type="text"
              value={segment.value}
              onChange={(e) => onTextChange(item.id, e.target.value)}
              onPointerDown={(e) => e.stopPropagation()}
              className="h-8 min-w-8 max-w-[120px] rounded-md border-0 bg-transparent px-1 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-violet-300"
              placeholder="-"
              aria-label="Pattern text"
            />
            <Button type="button" variant="ghost" size="sm" className="h-7 px-1 text-red-500" onClick={() => onRemove(item.id)}>
              ×
            </Button>
          </div>
        )}
      </div>
    );
  }

  const meta = SERIALIZATION_PATTERN_TOKENS.find((t) => t.id === segment.token);

  return (
    <div ref={setNodeRef} style={style} className="inline-flex">
      {isDragging ? (
        <DropPlaceholder width={placeholderWidth} variant="pattern" />
      ) : (
        <SerializationTokenChip
          id={item.id}
          label={meta?.label ?? segment.token}
          variant="pattern"
          sortable
          sortableAttributes={attributes}
          sortableListeners={listeners}
          isDragging={isDragging}
          onRemove={() => onRemove(item.id)}
        />
      )}
    </div>
  );
}

function SortableResetItem({
  item,
  onRemove,
  placeholderWidth,
}: {
  item: ResetListItem;
  onRemove: (id: string) => void;
  placeholderWidth?: number | null;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });
  const meta = SERIALIZATION_RESET_TOKENS.find((t) => t.id === item.token);
  const style = isDragging
    ? undefined
    : {
        transform: CSS.Transform.toString(transform),
        transition,
      };

  return (
    <div ref={setNodeRef} style={style} className="inline-flex">
      {isDragging ? (
        <DropPlaceholder width={placeholderWidth} variant="reset" />
      ) : (
        <SerializationTokenChip
          id={item.id}
          label={meta?.label ?? item.token}
          variant="reset"
          sortable
          sortableAttributes={attributes}
          sortableListeners={listeners}
          isDragging={isDragging}
          onRemove={() => onRemove(item.id)}
        />
      )}
    </div>
  );
}

function DropZone({
  id,
  label,
  children,
  dropContent,
  emptyHint,
  isEmpty,
}: {
  id: string;
  label: string;
  children?: React.ReactNode;
  dropContent: React.ReactNode;
  emptyHint: string;
  isEmpty?: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-slate-700 dark:text-slate-200">{label}</p>
      <div
        ref={setNodeRef}
        className={cn(
          'min-h-[88px] rounded-xl border p-2 transition-colors',
          isOver
            ? 'border-violet-500 bg-linear-to-br from-violet-50/70 to-violet-50/20 dark:border-violet-500 dark:bg-linear-to-br dark:from-violet-950/25 dark:to-violet-950/10'
            : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/60',
        )}
      >
        {dropContent}
        {isEmpty && (
          <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">{emptyHint}</p>
        )}
      </div>
      {children}
    </div>
  );
}

interface SerializationPatternBuilderProps {
  patternItems: PatternListItem[];
  resetItems: ResetListItem[];
  seqLengthDefault: number;
  onPatternItemsChange: (items: PatternListItem[]) => void;
  onResetItemsChange: (items: ResetListItem[]) => void;
  labels: {
    patternTokens: string;
    patternArea: string;
    patternHint: string;
    resetArea: string;
    resetHint: string;
    addText: string;
    preview: string;
  };
}

export function SerializationPatternBuilder({
  patternItems,
  resetItems,
  seqLengthDefault,
  onPatternItemsChange,
  onResetItemsChange,
  labels,
}: SerializationPatternBuilderProps) {
  const dndId = useId();
  const [textDraft, setTextDraft] = useState('');
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [activeDragWidth, setActiveDragWidth] = useState<number | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const lastOverRef = useRef<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, DND_POINTER_SENSOR_OPTIONS),
    useSensor(TouchSensor, DND_POINTER_SENSOR_OPTIONS),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const compiledPreview = useMemo(
    () => compilePatternSegments(patternItems.map((p) => p.segment), seqLengthDefault),
    [patternItems, seqLengthDefault],
  );

  const collisionDetection = useMemo(
    () =>
      createSerializationCollisionDetection(
        patternItems.map((p) => p.id),
        resetItems.map((r) => r.id),
      ),
    [patternItems, resetItems],
  );

  const isPatternDropTarget = (overId: string) =>
    overId === PATTERN_DROP_ID || patternItems.some((p) => p.id === overId);

  const isResetDropTarget = (overId: string) =>
    overId === RESET_DROP_ID || resetItems.some((r) => r.id === overId);

  const addPatternToken = (token: SerializationPatternTokenId, insertBeforeId?: string | null) => {
    const segment: SerializationPatternSegment =
      token === 'seq' ? { type: 'token', token: 'seq' } : { type: 'token', token };
    const newItem = { id: createSegmentId(), segment };
    if (insertBeforeId && patternItems.some((p) => p.id === insertBeforeId)) {
      const insertIndex = patternItems.findIndex((p) => p.id === insertBeforeId);
      const next = [...patternItems];
      next.splice(insertIndex, 0, newItem);
      onPatternItemsChange(next);
      return;
    }
    onPatternItemsChange([...patternItems, newItem]);
  };

  const addResetToken = (token: SerializationResetTokenId, insertBeforeId?: string | null) => {
    if (resetItems.some((r) => r.token === token)) return;
    const newItem = { id: createSegmentId(), token };
    if (insertBeforeId && resetItems.some((r) => r.id === insertBeforeId)) {
      const insertIndex = resetItems.findIndex((r) => r.id === insertBeforeId);
      const next = [...resetItems];
      next.splice(insertIndex, 0, newItem);
      onResetItemsChange(next);
      return;
    }
    onResetItemsChange([...resetItems, newItem]);
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
    const measuredWidth =
      event.active.rect.current.initial?.width ?? event.active.rect.current.translated?.width ?? null;
    setActiveDragWidth(measuredWidth);
  };

  const clearDragState = () => {
    setActiveDragId(null);
    setActiveDragWidth(null);
    setOverId(null);
    lastOverRef.current = null;
  };

  const handleDragOver = (event: DragOverEvent) => {
    const nextOverId = event.over ? String(event.over.id) : null;
    lastOverRef.current = nextOverId;
    setOverId(nextOverId);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over, collisions } = event;
    const activeId = String(active.id);
    const fallbackOverId = over ? String(over.id) : lastOverRef.current ?? '';
    const patternIds = patternItems.map((p) => p.id);
    const resetIds = resetItems.map((r) => r.id);

    clearDragState();
    if (!fallbackOverId && !collisions?.length) return;

    const dropOverId = parsePaletteDragId(activeId)
      ? resolvePaletteDropTarget(collisions, fallbackOverId, patternIds, resetIds)
      : fallbackOverId;

    if (!dropOverId) return;

    const patternReorder = findSortableReorder(patternItems, activeId, dropOverId, PATTERN_DROP_ID);
    if (patternReorder) {
      onPatternItemsChange(arrayMove(patternItems, patternReorder.oldIndex, patternReorder.newIndex));
      return;
    }

    const resetReorder = findSortableReorder(resetItems, activeId, dropOverId, RESET_DROP_ID);
    if (resetReorder) {
      onResetItemsChange(arrayMove(resetItems, resetReorder.oldIndex, resetReorder.newIndex));
      return;
    }

    const paletteItem = parsePaletteDragId(activeId);
    if (!paletteItem) return;

    if (paletteItem.resetToken && isResetDropTarget(dropOverId)) {
      const insertBeforeId = dropOverId === RESET_DROP_ID ? null : dropOverId;
      addResetToken(paletteItem.resetToken, insertBeforeId);
      return;
    }

    if (paletteItem.patternToken && isPatternDropTarget(dropOverId)) {
      const insertBeforeId = dropOverId === PATTERN_DROP_ID ? null : dropOverId;
      addPatternToken(paletteItem.patternToken, insertBeforeId);
    }
  };

  const addTextSegment = useCallback(() => {
    if (!textDraft) return;
    onPatternItemsChange([
      ...patternItems,
      { id: createSegmentId(), segment: { type: 'text', value: textDraft } },
    ]);
    setTextDraft('');
  }, [onPatternItemsChange, patternItems, textDraft]);

  const updateTextSegment = (id: string, value: string) => {
    onPatternItemsChange(
      patternItems.map((p) =>
        p.id === id && p.segment.type === 'text' ? { ...p, segment: { type: 'text', value } } : p,
      ),
    );
  };

  const removePatternItem = (id: string) => {
    onPatternItemsChange(patternItems.filter((p) => p.id !== id));
  };

  const removeResetItem = (id: string) => {
    onResetItemsChange(resetItems.filter((r) => r.id !== id));
  };

  const renderDragOverlay = () => {
    if (!activeDragId) return null;

    const paletteItem = parsePaletteDragId(activeDragId);
    if (paletteItem) {
      return (
        <SerializationTokenChipView
          label={paletteItem.label}
          variant="palette"
          showGrip
          className="cursor-grabbing shadow-lg ring-2 ring-violet-400"
        />
      );
    }

    const patternItem = patternItems.find((p) => p.id === activeDragId);
    if (patternItem) {
      const segment = patternItem.segment;
      if (segment.type === 'text') {
        return (
          <div className="inline-flex w-fit max-w-none shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 min-h-10 shadow-lg ring-2 ring-violet-300 dark:border-slate-700 dark:bg-slate-900">
            <GripVertical className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span className="text-xs font-mono whitespace-nowrap">{segment.value || '-'}</span>
          </div>
        );
      }
      const meta = SERIALIZATION_PATTERN_TOKENS.find((t) => t.id === segment.token);
      return (
        <SerializationTokenChipView
          label={meta?.label ?? segment.token}
          variant="pattern"
          showGrip
          className="cursor-grabbing shadow-lg ring-2 ring-violet-400"
        />
      );
    }

    const resetItem = resetItems.find((r) => r.id === activeDragId);
    if (resetItem) {
      const meta = SERIALIZATION_RESET_TOKENS.find((t) => t.id === resetItem.token);
      return (
        <SerializationTokenChipView
          label={meta?.label ?? resetItem.token}
          variant="reset"
          showGrip
          className="cursor-grabbing shadow-lg ring-2 ring-violet-400"
        />
      );
    }

    return null;
  };

  const dragOverlayContent = renderDragOverlay();

  const activePaletteItem = activeDragId ? parsePaletteDragId(activeDragId) : null;
  const patternInsertBeforeId =
    activePaletteItem?.patternToken && overId && overId !== PATTERN_DROP_ID && patternItems.some((p) => p.id === overId)
      ? overId
      : null;
  const patternInsertAtEnd =
    Boolean(activePaletteItem?.patternToken) &&
    Boolean(overId) &&
    (overId === PATTERN_DROP_ID ||
      (isPatternDropTarget(overId!) && !patternItems.some((p) => p.id === overId)));
  const resetInsertBeforeId =
    activePaletteItem?.resetToken && overId && overId !== RESET_DROP_ID && resetItems.some((r) => r.id === overId)
      ? overId
      : null;
  const resetInsertAtEnd =
    Boolean(activePaletteItem?.resetToken) &&
    Boolean(overId) &&
    isResetDropTarget(overId!) &&
    !resetItems.some((r) => r.id === overId);

  return (
    <DndContext
      id={dndId}
      sensors={sensors}
      collisionDetection={collisionDetection}
      measuring={{
        droppable: { strategy: MeasuringStrategy.Always },
      }}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={clearDragState}
    >
      <div className="flex flex-col gap-4">
        <div
          className={cn(
            'relative z-0 shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-900/50',
            'order-1 lg:order-2',
          )}
        >
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {labels.preview}
          </p>
          <p className="mt-1 break-all font-mono text-sm text-slate-800 dark:text-slate-100">{compiledPreview || '—'}</p>
        </div>

        <div
          className={cn(
            'grid grid-cols-1 lg:grid-cols-2 gap-2 sm:gap-4 order-2 lg:order-1',
            'lg:min-h-[280px] lg:max-h-[min(520px,60vh)]',
          )}
        >
          {/* Available fields — left half */}
          <div className="min-h-0 lg:max-h-full lg:overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-lg p-3 space-y-3">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{labels.patternTokens}</p>
            <div className="flex flex-wrap gap-2 content-start">
              {SERIALIZATION_PALETTE_ITEMS.map((item) => (
                <SerializationTokenChip
                  key={item.id}
                  id={paletteItemDragId(item.id)}
                  label={item.label}
                  variant="palette"
                  draggable
                />
              ))}
            </div>
          </div>

          {/* Pattern + reset — right half */}
          <div className="min-h-0 lg:max-h-full flex flex-col gap-4 lg:overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-lg p-3">
            <DropZone
              id={PATTERN_DROP_ID}
              label={labels.patternArea}
              emptyHint={labels.patternHint}
              isEmpty={patternItems.length === 0}
              dropContent={
                <SortableContext items={patternItems.map((p) => p.id)} strategy={rectSortingStrategy}>
                  <div className="flex flex-wrap items-center gap-2 pb-1">
                    {patternItems.map((item) => (
                      <Fragment key={item.id}>
                        {patternInsertBeforeId === item.id && (
                          <DropPlaceholder width={activeDragWidth} variant="palette" />
                        )}
                        <SortablePatternItem
                          item={item}
                          onTextChange={updateTextSegment}
                          onRemove={removePatternItem}
                          placeholderWidth={activeDragId === item.id ? activeDragWidth : null}
                        />
                      </Fragment>
                    ))}
                    {patternInsertAtEnd && !patternInsertBeforeId && (
                      <DropPlaceholder width={activeDragWidth} variant="palette" />
                    )}
                  </div>
                </SortableContext>
              }
            >
              <div className="mt-2 flex flex-col sm:flex-row gap-2">
                <TextInput
                  config={{ name: 'pattern-text-draft', label: undefined }}
                  value={textDraft}
                  onChange={setTextDraft}
                  placeholder="-"
                  className="flex-1"
                />
                <Button type="button" variant="outline" size="sm" onClick={addTextSegment} disabled={!textDraft}>
                  <Plus className="h-4 w-4 me-1" />
                  {labels.addText}
                </Button>
              </div>
            </DropZone>

            <DropZone
              id={RESET_DROP_ID}
              label={labels.resetArea}
              emptyHint={labels.resetHint}
              isEmpty={resetItems.length === 0}
              dropContent={
                <SortableContext items={resetItems.map((r) => r.id)} strategy={rectSortingStrategy}>
                  <div className="flex flex-wrap gap-2 min-h-10">
                    {resetItems.map((item) => (
                      <Fragment key={item.id}>
                        {resetInsertBeforeId === item.id && (
                          <DropPlaceholder width={activeDragWidth} variant="palette" />
                        )}
                        <SortableResetItem
                          item={item}
                          onRemove={removeResetItem}
                          placeholderWidth={activeDragId === item.id ? activeDragWidth : null}
                        />
                      </Fragment>
                    ))}
                    {resetInsertAtEnd && !resetInsertBeforeId && (
                      <DropPlaceholder width={activeDragWidth} variant="palette" />
                    )}
                  </div>
                </SortableContext>
              }
            >
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SERIALIZATION_RESET_TOKENS.filter(
                  (token) => !resetItems.some((item) => item.token === token.id),
                ).map((token) => (
                  <Button
                    key={token.id}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 rounded-lg text-xs"
                    onClick={() => addResetToken(token.id)}
                  >
                    <Plus className="h-3.5 w-3.5 me-1" />
                    {token.label}
                  </Button>
                ))}
              </div>
            </DropZone>
          </div>
        </div>
      </div>

      <DragOverlay dropAnimation={null} zIndex={10060}>
        {activeDragId && dragOverlayContent ? (
          <div
            className="pointer-events-none w-fit max-w-none"
            style={activeDragWidth != null ? { width: activeDragWidth } : undefined}
          >
            {dragOverlayContent}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

export function patternItemsFromSegments(segments: SerializationPatternSegment[]): PatternListItem[] {
  return segments.map((segment) => ({ id: createSegmentId(), segment }));
}

export function resetItemsFromStrategy(tokens: SerializationResetTokenId[]): ResetListItem[] {
  return tokens.map((token) => ({ id: createSegmentId(), token }));
}

export function resetTokensFromItems(items: ResetListItem[]): SerializationResetTokenId[] {
  return items.map((i) => i.token);
}
