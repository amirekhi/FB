'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useLatestRef } from '@/gradian-ui/shared/hooks/use-latest-ref';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { getValidBadgeVariant } from '@/gradian-ui/data-display/utils/badge-variant-mapper';
import { DND_POINTER_SENSOR_OPTIONS } from '@/gradian-ui/shared/utils/dnd-kit-sensors';
import { useLanguageStore } from '@/stores/language.store';
import {
  getDefaultLanguage,
  getT,
  isRTL,
} from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

export type QuadrantListCornerKey =
  | 'topLeft'
  | 'topRight'
  | 'bottomLeft'
  | 'bottomRight';

export type QuadrantListPointBadge = {
  label: string;
  color?: string;
  kind: 'status' | 'entityType' | 'entityCategory';
};

export type QuadrantListPoint = {
  id?: string;
  x: number;
  y: number;
  label: string;
  detail?: string;
  badges?: QuadrantListPointBadge[];
};

export type QuadrantListAxisInfo = {
  xLabel: string;
  yLabel: string;
  xHighLabel: string;
  xLowLabel: string;
  yHighLabel: string;
  yLowLabel: string;
  thresholds: { x: number; y: number };
};

export type QuadrantListRow = {
  key: string;
  point: QuadrantListPoint;
};

const CORNER_ORDER: QuadrantListCornerKey[] = [
  'topLeft',
  'topRight',
  'bottomLeft',
  'bottomRight',
];

const CORNER_DROP_PREFIX = 'quadrant-corner:';

function emptyByCorner(): Record<QuadrantListCornerKey, QuadrantListRow[]> {
  return {
    topLeft: [],
    topRight: [],
    bottomLeft: [],
    bottomRight: [],
  };
}

function cloneByCorner(
  source: Record<QuadrantListCornerKey, QuadrantListRow[]>,
): Record<QuadrantListCornerKey, QuadrantListRow[]> {
  return {
    topLeft: [...source.topLeft],
    topRight: [...source.topRight],
    bottomLeft: [...source.bottomLeft],
    bottomRight: [...source.bottomRight],
  };
}

function cornerDropId(corner: QuadrantListCornerKey): string {
  return `${CORNER_DROP_PREFIX}${corner}`;
}

function parseCornerDropId(id: string): QuadrantListCornerKey | null {
  if (!id.startsWith(CORNER_DROP_PREFIX)) return null;
  const key = id.slice(CORNER_DROP_PREFIX.length) as QuadrantListCornerKey;
  return CORNER_ORDER.includes(key) ? key : null;
}

/** Plot-space center of a quadrant square (0–100). */
export function cornerCenterPlot(
  corner: QuadrantListCornerKey,
  thresholds: { x: number; y: number },
): { x: number; y: number } {
  const tx = Number.isFinite(thresholds.x) ? thresholds.x : 50;
  const ty = Number.isFinite(thresholds.y) ? thresholds.y : 50;
  const lowX = (0 + tx) / 2;
  const highX = (tx + 100) / 2;
  const lowY = (0 + ty) / 2;
  const highY = (ty + 100) / 2;
  switch (corner) {
    case 'topLeft':
      return { x: lowX, y: highY };
    case 'topRight':
      return { x: highX, y: highY };
    case 'bottomLeft':
      return { x: lowX, y: lowY };
    case 'bottomRight':
      return { x: highX, y: lowY };
    default:
      return { x: 50, y: 50 };
  }
}

function AxisLevelBadge({
  axisLabel,
  levelLabel,
  high,
  rtl,
}: {
  axisLabel: string;
  levelLabel: string;
  high: boolean;
  rtl: boolean;
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        'max-w-full gap-1 truncate px-1.5 py-0 text-[9px] font-semibold tracking-wide',
        high
          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-600/50 dark:bg-emerald-500/15 dark:text-emerald-200'
          : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-600/50 dark:bg-amber-500/15 dark:text-amber-200',
        !rtl && 'uppercase',
      )}
      title={`${axisLabel}: ${levelLabel}`}
    >
      <span dir="auto" className="truncate opacity-80">
        {axisLabel}
      </span>
      <span aria-hidden className="opacity-50">
        ·
      </span>
      <span dir="auto" className="truncate">
        {levelLabel}
      </span>
    </Badge>
  );
}

function SortablePointRow({
  row,
  canDrag,
  selected,
  onSelect,
  rtl,
  axisInfo,
}: {
  row: QuadrantListRow;
  canDrag: boolean;
  selected: boolean;
  onSelect: (key: string) => void;
  rtl: boolean;
  axisInfo: QuadrantListAxisInfo;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: row.key,
    disabled: !canDrag,
    data: { type: 'point', key: row.key },
  });

  const xHigh = row.point.x >= axisInfo.thresholds.x;
  const yHigh = row.point.y >= axisInfo.thresholds.y;
  const xLevel = xHigh ? axisInfo.xHighLabel : axisInfo.xLowLabel;
  const yLevel = yHigh ? axisInfo.yHighLabel : axisInfo.yLowLabel;

  const handle = canDrag ? (
    <button
      type="button"
      className="inline-flex h-7 w-7 shrink-0 touch-none items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
      aria-label="Drag to reorder or move quadrant"
      {...attributes}
      {...listeners}
    >
      <GripVertical className="h-4 w-4" />
    </button>
  ) : (
    <span className="inline-flex h-7 w-7 shrink-0" aria-hidden />
  );

  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={cn(
        'flex items-start gap-1.5 rounded-xl border px-2 py-1.5 text-start shadow-none transition',
        selected
          ? 'border-violet-300/70 bg-violet-50/80 dark:border-violet-400/35 dark:bg-violet-500/10'
          : 'border-slate-200/80 bg-white dark:border-white/[0.08] dark:bg-[#14101c]',
        isDragging && 'z-20 opacity-40 ring-1 ring-violet-300/40 dark:ring-violet-400/25',
      )}
    >
      <div className="pt-0.5">{handle}</div>
      <button
        type="button"
        className="min-w-0 flex-1 text-start"
        onClick={() => onSelect(row.key)}
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              dir="auto"
              className="line-clamp-2 text-sm font-semibold leading-snug text-slate-800 dark:text-slate-100"
            >
              {row.point.label}
            </span>
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-sm text-start">
            <span dir="auto">{row.point.label}</span>
          </TooltipContent>
        </Tooltip>
        {row.point.detail ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                dir="auto"
                className="mt-0.5 line-clamp-2 block text-[11px] leading-snug text-slate-500 dark:text-slate-400"
              >
                {row.point.detail}
              </span>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-sm text-start">
              <span dir="auto">{row.point.detail}</span>
            </TooltipContent>
          </Tooltip>
        ) : null}
        <span className="mt-1 flex flex-wrap justify-start gap-1">
          <AxisLevelBadge
            axisLabel={axisInfo.xLabel}
            levelLabel={xLevel}
            high={xHigh}
            rtl={rtl}
          />
          <AxisLevelBadge
            axisLabel={axisInfo.yLabel}
            levelLabel={yLevel}
            high={yHigh}
            rtl={rtl}
          />
          {row.point.badges?.map((badge) => (
            <Badge
              key={`${badge.kind}-${badge.label}`}
              variant={getValidBadgeVariant(badge.color)}
              className={cn(
                'max-w-full truncate px-1.5 py-0 text-[9px] font-semibold tracking-wide',
                !rtl && 'uppercase',
              )}
            >
              <span dir="auto">{badge.label}</span>
            </Badge>
          ))}
        </span>
      </button>
    </li>
  );
}

function CornerColumn({
  corner,
  title,
  description,
  rows,
  canDrag,
  activeKey,
  isOver,
  onSelect,
  rtl,
  axisInfo,
}: {
  corner: QuadrantListCornerKey;
  title: string;
  description?: string;
  rows: QuadrantListRow[];
  canDrag: boolean;
  activeKey: string;
  isOver: boolean;
  onSelect: (key: string) => void;
  rtl: boolean;
  axisInfo: QuadrantListAxisInfo;
}) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const itemsCountLabel = getT(
    TRANSLATION_KEYS.QUADRANT_LIST_ITEMS_COUNT,
    language,
    defaultLang,
  ).replace(/\{\{count\}\}/g, String(rows.length));
  const emptyLabel = getT(
    canDrag ? TRANSLATION_KEYS.QUADRANT_LIST_DROP_HERE : TRANSLATION_KEYS.QUADRANT_LIST_NO_ITEMS,
    language,
    defaultLang,
  );

  const { setNodeRef, isOver: droppableOver } = useDroppable({
    id: cornerDropId(corner),
    data: { type: 'corner', corner },
  });
  const highlight = isOver || droppableOver;

  return (
    <section
      ref={setNodeRef}
      className={cn(
        'flex min-h-[12rem] max-h-[min(22rem,50vh)] flex-col overflow-hidden rounded-2xl border bg-white shadow-none dark:bg-[#15121a]',
        highlight
          ? 'border-violet-300/60 ring-1 ring-violet-300/35 dark:border-violet-400/35 dark:ring-violet-400/20'
          : 'border-slate-200/80 dark:border-white/[0.08]',
      )}
    >
      <header className="shrink-0 border-b border-slate-200/70 bg-slate-50/70 px-3 py-2 text-start dark:border-white/[0.06] dark:bg-white/[0.02]">
        <p
          dir="auto"
          className={cn(
            'font-pitch-display text-xs font-bold tracking-wide text-slate-800 dark:text-slate-100',
            !rtl && 'uppercase',
          )}
        >
          {title}
        </p>
        {description ? (
          <p dir="auto" className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {description}
          </p>
        ) : null}
        <p className="mt-1 text-[10px] font-semibold tabular-nums text-slate-400" dir="auto">
          {itemsCountLabel}
        </p>
      </header>
      <SortableContext items={rows.map((r) => r.key)} strategy={verticalListSortingStrategy}>
        <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain p-2">
          {rows.length === 0 ? (
            <li
              dir="auto"
              className="rounded-xl border border-dashed border-slate-300/70 px-3 py-6 text-center text-[11px] italic text-slate-400 dark:border-white/10 dark:text-slate-500"
            >
              {emptyLabel}
            </li>
          ) : (
            rows.map((row) => (
              <SortablePointRow
                key={row.key}
                row={row}
                canDrag={canDrag}
                selected={row.key === activeKey}
                onSelect={onSelect}
                rtl={rtl}
                axisInfo={axisInfo}
              />
            ))
          )}
        </ul>
      </SortableContext>
    </section>
  );
}

export type QuadrantListBoardProps = {
  byCorner: Record<QuadrantListCornerKey, QuadrantListRow[]>;
  cornerMeta: Record<QuadrantListCornerKey, { label: string; description?: string }>;
  axisInfo: QuadrantListAxisInfo;
  isEdit: boolean;
  activeKey?: string;
  onSelect?: (key: string) => void;
  /**
   * Persist a drag: set corner (average x/y when corner changes) and list index
   * within that square (0 = top).
   */
  onMoveToCorner?: (
    pointKey: string,
    corner: QuadrantListCornerKey,
    index: number,
  ) => void;
  className?: string;
};

export function QuadrantListBoard({
  byCorner,
  cornerMeta,
  axisInfo,
  isEdit,
  activeKey = '',
  onSelect,
  onMoveToCorner,
  className,
}: QuadrantListBoardProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const rtl = isRTL(language);
  const contentDir = rtl ? 'rtl' : 'ltr';

  const [items, setItems] = useState(() => cloneByCorner(byCorner));
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [overCorner, setOverCorner] = useState<QuadrantListCornerKey | null>(null);
  const itemsRef = useLatestRef(items);
  const suppressSelectAfterDragRef = useRef(false);

  const sensors = useSensors(useSensor(PointerSensor, DND_POINTER_SENSOR_OPTIONS));

  useEffect(() => {
    if (draggingKey) return;
    setItems(cloneByCorner(byCorner));
  }, [byCorner, draggingKey]);

  const rowsByKey = useMemo(() => {
    const map = new Map<string, QuadrantListRow>();
    for (const corner of CORNER_ORDER) {
      for (const row of items[corner]) map.set(row.key, row);
    }
    return map;
  }, [items]);

  const findCornerOfKey = (
    key: UniqueIdentifier,
    source: Record<QuadrantListCornerKey, QuadrantListRow[]> = itemsRef.current,
  ): QuadrantListCornerKey | null => {
    const id = String(key);
    for (const corner of CORNER_ORDER) {
      if (source[corner].some((row) => row.key === id)) return corner;
    }
    return null;
  };

  const resolveOverCorner = (
    overId: UniqueIdentifier,
    source: Record<QuadrantListCornerKey, QuadrantListRow[]> = itemsRef.current,
  ): QuadrantListCornerKey | null => {
    const id = String(overId);
    const fromDrop = parseCornerDropId(id);
    if (fromDrop) return fromDrop;
    return findCornerOfKey(id, source);
  };

  const canDrag = isEdit && Boolean(onMoveToCorner);

  const handleDragStart = (event: DragStartEvent) => {
    setDraggingKey(String(event.active.id));
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) {
      setOverCorner(null);
      return;
    }

    const activeId = String(active.id);
    const overId = String(over.id);
    const activeCorner = findCornerOfKey(activeId);
    const nextCorner = resolveOverCorner(overId);
    setOverCorner(nextCorner);

    if (!canDrag || !activeCorner || !nextCorner) return;

    if (activeCorner !== nextCorner) {
      setItems((prev) => {
        const activeIndex = prev[activeCorner].findIndex((row) => row.key === activeId);
        if (activeIndex < 0) return prev;

        const overItems = prev[nextCorner];
        const overIsContainer = parseCornerDropId(overId) === nextCorner;
        let insertIndex = overItems.length;
        if (!overIsContainer) {
          const overIndex = overItems.findIndex((row) => row.key === overId);
          if (overIndex >= 0) {
            const translated = active.rect.current.translated;
            const isBelow =
              Boolean(translated) &&
              translated!.top > over.rect.top + over.rect.height / 2;
            insertIndex = overIndex + (isBelow ? 1 : 0);
          }
        }

        const next = cloneByCorner(prev);
        const [moved] = next[activeCorner].splice(activeIndex, 1);
        next[nextCorner].splice(insertIndex, 0, moved);
        return next;
      });
      return;
    }

    if (activeId === overId || parseCornerDropId(overId)) return;
    setItems((prev) => {
      const list = prev[activeCorner];
      const oldIndex = list.findIndex((row) => row.key === activeId);
      const newIndex = list.findIndex((row) => row.key === overId);
      if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return prev;
      return {
        ...prev,
        [activeCorner]: arrayMove(list, oldIndex, newIndex),
      };
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    const key = String(active.id);
    const delta = event.delta;
    if (Math.abs(delta.x) + Math.abs(delta.y) > 4) {
      suppressSelectAfterDragRef.current = true;
      window.setTimeout(() => {
        suppressSelectAfterDragRef.current = false;
      }, 400);
    }
    setDraggingKey(null);
    setOverCorner(null);

    if (!canDrag || !over || !onMoveToCorner) return;

    const current = itemsRef.current;
    const activeCorner = findCornerOfKey(key, current);
    const overId = String(over.id);
    const targetCorner = resolveOverCorner(overId, current) ?? activeCorner;
    if (!activeCorner || !targetCorner) return;

    let nextItems = current;
    if (activeCorner === targetCorner && !parseCornerDropId(overId) && key !== overId) {
      const list = current[activeCorner];
      const oldIndex = list.findIndex((row) => row.key === key);
      const newIndex = list.findIndex((row) => row.key === overId);
      if (oldIndex >= 0 && newIndex >= 0 && oldIndex !== newIndex) {
        nextItems = {
          ...current,
          [activeCorner]: arrayMove(list, oldIndex, newIndex),
        };
        setItems(nextItems);
      }
    }

    const corner = findCornerOfKey(key, nextItems) ?? targetCorner;
    const index = nextItems[corner].findIndex((row) => row.key === key);
    if (index < 0) return;
    onMoveToCorner(key, corner, index);
  };

  const handleDragCancel = () => {
    setDraggingKey(null);
    setOverCorner(null);
    setItems(cloneByCorner(byCorner));
  };

  const draggingRow = draggingKey ? rowsByKey.get(draggingKey) : undefined;

  return (
    <TooltipProvider delayDuration={300}>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <div
          dir={contentDir}
          className={cn('grid grid-cols-1 gap-3 sm:grid-cols-2 sm:grid-rows-2', className)}
        >
          {CORNER_ORDER.map((corner) => (
            <CornerColumn
              key={corner}
              corner={corner}
              title={cornerMeta[corner]?.label || corner}
              description={cornerMeta[corner]?.description}
              rows={items[corner] ?? emptyByCorner()[corner]}
              canDrag={canDrag}
              activeKey={activeKey}
              isOver={overCorner === corner}
              onSelect={(rowKey) => {
                if (suppressSelectAfterDragRef.current) return;
                onSelect?.(rowKey);
              }}
              rtl={rtl}
              axisInfo={axisInfo}
            />
          ))}
        </div>
        <DragOverlay>
          {draggingRow ? (
            <div
              dir={contentDir}
              className="flex items-start gap-1.5 rounded-xl border border-violet-300/50 bg-white px-2 py-1.5 shadow-none ring-1 ring-violet-300/30 dark:border-violet-400/30 dark:bg-[#14101c] dark:ring-violet-400/20"
            >
              <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <span
                dir="auto"
                className="line-clamp-2 text-sm font-semibold leading-snug text-slate-800 dark:text-slate-100"
              >
                {draggingRow.point.label}
              </span>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </TooltipProvider>
  );
}

QuadrantListBoard.displayName = 'QuadrantListBoard';
