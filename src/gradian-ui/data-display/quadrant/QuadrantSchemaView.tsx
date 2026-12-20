'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Filter, Grid3X3, List, Maximize2, Save, Settings2 } from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { QuadrantMatrix, type QuadrantMatrixProps, type QuadrantPoint } from '@/components/ui/quadrant-matrix';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import type { FilterGroup } from '@/gradian-ui/data-display/types';
import { DataFilterDialog } from '@/gradian-ui/data-display/components/DataFilterDialog';
import {
  createRootFilterGroupWithBlankCondition,
  isFilterGroupEmpty,
  normalizeToFilterGroup,
} from '@/gradian-ui/data-display/utils/filter-group.util';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { useLanguageStore } from '@/stores/language.store';
import {
  getDefaultLanguage,
  getT,
  isRTL,
} from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getSchemaTranslatedPluralName } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { cn } from '@/lib/utils';
import { QuadrantConfigDialog } from './QuadrantConfigDialog';
import {
  QuadrantPointContextMenu,
  type QuadrantPointContextMenuState,
} from './QuadrantPointContextMenu';
import {
  entitiesToQuadrantPoints,
  findFieldByKey,
  formatAxisBound,
  listQuadrantNumericFields,
  plotScoreToValue,
  resolveFieldAxisScale,
  resolveFieldAxisThresholdBands,
  resolveFieldLabel,
} from './quadrant-schema.util';

export type QuadrantSchemaViewProps = {
  schema: FormSchema;
  entities: Array<Record<string, unknown>>;
  canEdit: boolean;
  /** Initial / controlled X field id or name. */
  xFieldKey?: string | null;
  yFieldKey?: string | null;
  onAxesChange?: (axes: { xField: string; yField: string }) => void;
  /** When true, show DataFilterDialog (embed). List pages already have the pane filter. */
  showFilter?: boolean;
  filterValue?: FilterGroup;
  onFilterChange?: (filter: FilterGroup) => void;
  onSaved?: () => void | Promise<void>;
  onViewEntity?: (entity: Record<string, unknown>) => void;
  onEditEntity?: (entity: Record<string, unknown>) => void;
  onEditEntityAdmin?: (entity: Record<string, unknown>) => void;
  onDeleteEntity?: (entity: Record<string, unknown>) => void;
  onDiscussions?: (entity: Record<string, unknown>) => void;
  onAuditTrail?: (entity: Record<string, unknown>) => void;
  onOpenGraphAnalysis?: (entity: Record<string, unknown>) => void;
  onOpenWhiteboards?: (entity: Record<string, unknown>) => void;
  currentUserId?: string | null;
  bypassCreatorOwnership?: boolean;
  matrixProps?: Omit<
    QuadrantMatrixProps,
    | 'points'
    | 'mode'
    | 'onPointsChange'
    | 'xAxis'
    | 'yAxis'
    | 'onPointContextMenu'
    | 'onPointActivate'
  >;
  className?: string;
};

function loadStoredAxes(schemaId: string): { xField?: string; yField?: string } {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(`quadrant-axes:${schemaId}`);
    const parsed = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== 'object') return {};
    return {
      xField: typeof parsed.xField === 'string' ? parsed.xField : undefined,
      yField: typeof parsed.yField === 'string' ? parsed.yField : undefined,
    };
  } catch {
    return {};
  }
}

function storeAxes(schemaId: string, xField: string, yField: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `quadrant-axes:${schemaId}`,
      JSON.stringify({ xField, yField }),
    );
  } catch {
    // ignore
  }
}

function pointsSignature(points: QuadrantPoint[]): string {
  return points
    .map((p) => `${p.id}:${p.x}:${p.y}`)
    .sort()
    .join('|');
}

export function QuadrantSchemaView({
  schema: schemaProp,
  entities,
  canEdit,
  xFieldKey,
  yFieldKey,
  onAxesChange,
  showFilter = false,
  filterValue,
  onFilterChange,
  onSaved,
  onViewEntity,
  onEditEntity,
  onEditEntityAdmin,
  onDeleteEntity,
  onDiscussions,
  onAuditTrail,
  onOpenGraphAnalysis,
  onOpenWhiteboards,
  currentUserId,
  bypassCreatorOwnership,
  matrixProps,
  className,
}: QuadrantSchemaViewProps) {
  const language = useLanguageStore((s) => s.language) ?? 'en';
  const defaultLang = getDefaultLanguage();
  const [schema, setSchema] = useState(schemaProp);
  useEffect(() => {
    setSchema(schemaProp);
  }, [schemaProp]);

  const [pointContextMenu, setPointContextMenu] =
    useState<QuadrantPointContextMenuState | null>(null);

  const numericFields = useMemo(() => listQuadrantNumericFields(schema), [schema]);

  const [xKey, setXKey] = useState<string>(() => {
    if (xFieldKey) return xFieldKey;
    const stored = schema.id ? loadStoredAxes(schema.id) : {};
    return stored.xField || numericFields[0]?.name || numericFields[0]?.id || '';
  });
  const [yKey, setYKey] = useState<string>(() => {
    if (yFieldKey) return yFieldKey;
    const stored = schema.id ? loadStoredAxes(schema.id) : {};
    const fallback =
      numericFields.find((f) => (f.name || f.id) !== (stored.xField || numericFields[0]?.name)) ??
      numericFields[1];
    return stored.yField || fallback?.name || fallback?.id || '';
  });

  useEffect(() => {
    if (xFieldKey) setXKey(xFieldKey);
  }, [xFieldKey]);

  useEffect(() => {
    if (yFieldKey) setYKey(yFieldKey);
  }, [yFieldKey]);

  const [uiMode, setUiMode] = useState<'view' | 'edit'>('view');
  const [layoutMode, setLayoutMode] = useState<'matrix' | 'list'>('matrix');
  const [maximizedOpen, setMaximizedOpen] = useState(false);
  const [points, setPoints] = useState<QuadrantPoint[]>([]);
  const [baseline, setBaseline] = useState<QuadrantPoint[]>([]);
  const [saving, setSaving] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const [localFilter, setLocalFilter] = useState<FilterGroup>(() =>
    filterValue
      ? normalizeToFilterGroup(filterValue)
      : createRootFilterGroupWithBlankCondition(),
  );
  const pendingFilterRef = useRef(localFilter);

  useEffect(() => {
    if (!filterValue) return;
    const next = normalizeToFilterGroup(filterValue);
    setLocalFilter(next);
    pendingFilterRef.current = next;
  }, [filterValue]);

  const xField = findFieldByKey(schema, xKey);
  const yField = findFieldByKey(schema, yKey);

  useEffect(() => {
    if (!xField || !yField || xField === yField) {
      setPoints([]);
      setBaseline([]);
      return;
    }
    const next = entitiesToQuadrantPoints({
      schema,
      entities,
      xField,
      yField,
      language,
      defaultLang,
    });
    setPoints(next);
    setBaseline(next);
  }, [entities, schema, xField, yField, language, defaultLang]);

  const dirty = pointsSignature(points) !== pointsSignature(baseline);

  const applyAxes = useCallback(
    (nextX: string, nextY: string) => {
      if (!nextX || !nextY || nextX === nextY) return;
      setXKey(nextX);
      setYKey(nextY);
      if (schema.id) storeAxes(schema.id, nextX, nextY);
      onAxesChange?.({ xField: nextX, yField: nextY });
    },
    [onAxesChange, schema.id],
  );

  const handleXChange = (value: string) => {
    if (!value) return;
    if (value === yKey) {
      const swap = numericFields.find((f) => (f.name || f.id) !== value);
      applyAxes(value, swap?.name || swap?.id || yKey);
      return;
    }
    applyAxes(value, yKey);
  };

  const handleYChange = (value: string) => {
    if (!value) return;
    if (value === xKey) {
      const swap = numericFields.find((f) => (f.name || f.id) !== value);
      applyAxes(swap?.name || swap?.id || xKey, value);
      return;
    }
    applyAxes(xKey, value);
  };

  const resolveEntityFromPointId = useCallback(
    (pointId: string): Record<string, unknown> | null => {
      if (!pointId) return null;
      const plotted = points.find(
        (p, index) => (p.id?.trim() || `point-${index}-${p.label}`) === pointId,
      );
      return (
        entities.find((row) => String(row.id ?? '') === String(plotted?.id ?? '')) ??
        entities.find((row) => String(row.id ?? '') === pointId) ??
        null
      );
    },
    [entities, points],
  );

  const handlePointActivate = useCallback(
    (pointId: string) => {
      if (!onViewEntity) return;
      const matched = resolveEntityFromPointId(pointId);
      if (matched) onViewEntity(matched);
    },
    [onViewEntity, resolveEntityFromPointId],
  );

  const handleSave = useCallback(async () => {
    if (!canEdit || !xField || !yField || !schema.id) return;
    const xScale = resolveFieldAxisScale(xField);
    const yScale = resolveFieldAxisScale(yField);
    const xName = xField.name || xField.id;
    const yName = yField.name || yField.id;
    const baselineById = new Map(baseline.map((p) => [p.id, p]));
    const changed = points.filter((p) => {
      const prev = baselineById.get(p.id);
      return !prev || prev.x !== p.x || prev.y !== p.y;
    });
    if (changed.length === 0) return;

    setSaving(true);
    try {
      for (const point of changed) {
        if (!point.id) continue;
        const result = await apiRequest(`/api/data/${encodeURIComponent(schema.id)}/${encodeURIComponent(point.id)}`, {
          method: 'PATCH',
          body: {
            [xName]: plotScoreToValue(point.x, xScale),
            [yName]: plotScoreToValue(point.y, yScale),
          },
          callerName: 'QuadrantSchemaView',
        });
        if (!result.success) {
          throw new Error(result.error || 'Failed to save quadrant point');
        }
      }
      setBaseline(points);
      toast.success('Quadrant changes saved');
      await onSaved?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save quadrant changes');
    } finally {
      setSaving(false);
    }
  }, [baseline, canEdit, onSaved, points, schema.id, xField, yField]);

  const xScale = useMemo(() => resolveFieldAxisScale(xField), [xField]);
  const yScale = useMemo(() => resolveFieldAxisScale(yField), [yField]);
  const xAxisLow = formatAxisBound('min', xScale);
  const xAxisHigh = formatAxisBound('max', xScale);
  const yAxisLow = formatAxisBound('min', yScale);
  const yAxisHigh = formatAxisBound('max', yScale);
  const xThresholdBands = useMemo(() => {
    if (matrixProps?.xThresholdBands && matrixProps.xThresholdBands.length > 0) {
      return matrixProps.xThresholdBands;
    }
    return resolveFieldAxisThresholdBands(xField, language, defaultLang);
  }, [matrixProps?.xThresholdBands, xField, language, defaultLang]);
  const yThresholdBands = useMemo(() => {
    if (matrixProps?.yThresholdBands && matrixProps.yThresholdBands.length > 0) {
      return matrixProps.yThresholdBands;
    }
    return resolveFieldAxisThresholdBands(yField, language, defaultLang);
  }, [matrixProps?.yThresholdBands, yField, language, defaultLang]);

  const xOptions = numericFields.filter((f) => (f.name || f.id) !== yKey);
  const yOptions = numericFields.filter((f) => (f.name || f.id) !== xKey);
  const filterCount = showFilter && !isFilterGroupEmpty(localFilter) ? 1 : 0;
  const rtl = isRTL(language);
  const contentDir = rtl ? 'rtl' : 'ltr';
  const configLabel =
    getT(TRANSLATION_KEYS.QUADRANT_CONFIG_BUTTON, language, defaultLang) || 'Config';
  const axisXLabel =
    getT(TRANSLATION_KEYS.QUADRANT_AXIS_X, language, defaultLang) || 'X';
  const axisYLabel =
    getT(TRANSLATION_KEYS.QUADRANT_AXIS_Y, language, defaultLang) || 'Y';
  const selectXPlaceholder =
    getT(TRANSLATION_KEYS.QUADRANT_SELECT_X, language, defaultLang) || 'Select X field';
  const selectYPlaceholder =
    getT(TRANSLATION_KEYS.QUADRANT_SELECT_Y, language, defaultLang) || 'Select Y field';
  const maximizeLabel =
    getT(TRANSLATION_KEYS.QUADRANT_MAXIMIZE, language, defaultLang) || 'Maximize';
  const matrixViewLabel =
    getT(TRANSLATION_KEYS.QUADRANT_MATRIX_VIEW, language, defaultLang) || 'Matrix view';
  const listViewLabel =
    getT(TRANSLATION_KEYS.ARIA_LIST_VIEW, language, defaultLang) || 'List view';
  const viewModeLabel =
    getT(TRANSLATION_KEYS.BUTTON_VIEW, language, defaultLang) || 'View';
  const editModeLabel =
    getT(TRANSLATION_KEYS.BUTTON_EDIT, language, defaultLang) || 'Edit';
  const saveLabel = getT(TRANSLATION_KEYS.BUTTON_SAVE, language, defaultLang) || 'Save';
  const savingLabel =
    getT(TRANSLATION_KEYS.QUADRANT_SAVING, language, defaultLang) || 'Saving…';
  const filterLabel =
    getT(TRANSLATION_KEYS.LABEL_FILTERS, language, defaultLang) || 'Filter';
  const needsNumericLabel =
    getT(TRANSLATION_KEYS.QUADRANT_NEEDS_TWO_NUMERIC, language, defaultLang) ||
    'Quadrant view needs at least two numeric fields (number, slider, or rating).';

  if (numericFields.length < 2) {
    return (
      <div
        dir={contentDir}
        className={cn(
          'rounded-2xl border border-slate-200/75 bg-slate-50/90 px-4 py-6 text-sm text-slate-600 shadow-none',
          'dark:border-white/[0.08] dark:bg-[#15121a] dark:text-slate-300',
          className,
        )}
      >
        {needsNumericLabel}
      </div>
    );
  }

  // Selected = solid slate; idle sits on a contrasting tray so it doesn't fade into the page.
  const switcherSelectedClass =
    'bg-slate-900 text-white hover:bg-slate-800 hover:text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 dark:hover:text-slate-900';
  const switcherIdleClass =
    'text-slate-600 hover:bg-white/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-slate-50';
  const switcherTrayClass =
    'flex items-center gap-0.5 rounded-full border border-slate-200/80 bg-slate-100/90 p-0.5 shadow-none dark:border-white/10 dark:bg-white/[0.04]';
  const switcherIconBtnClass =
    'h-8 w-8 min-h-8 min-w-8 max-h-8 max-w-8 shrink-0 rounded-full p-0 shadow-none box-border sm:h-9 sm:w-9 sm:min-h-9 sm:min-w-9 sm:max-h-9 sm:max-w-9';
  const toolbarControlClass =
    'box-border h-9 max-h-9 min-h-9 rounded-full border-slate-300/80 bg-white shadow-none dark:border-white/10 dark:bg-[#14101c] sm:h-10 sm:max-h-10 sm:min-h-10';
  const toolbarIconBtnClass = cn(
    toolbarControlClass,
    'inline-flex w-9 shrink-0 items-center justify-center !px-0 !py-0 sm:w-10',
  );
  const schemaPlural = getSchemaTranslatedPluralName(
    schema,
    language,
    schema.plural_name || schema.title || schema.name || 'Quadrant',
  );
  const toolbarTitle =
    (typeof matrixProps?.title === 'string' && matrixProps.title.trim()) ||
    schemaPlural;

  return (
    <div dir={contentDir} className={cn('flex w-full min-w-0 flex-col gap-3', className)}>
      {/*
        [Title][X][Y][Settings] …… [Maximize][Matrix/List][View/Edit][Save]
        Row follows page direction (RTL-aware via dir + logical margins).
      */}
      <TooltipProvider delayDuration={300}>
      <div className="flex w-full min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
        <h3
          dir="auto"
          className="max-w-[10rem] shrink-0 truncate font-pitch-display text-sm font-semibold tracking-tight text-slate-800 dark:text-slate-100 sm:max-w-[14rem] sm:text-base"
          title={toolbarTitle}
        >
          {toolbarTitle}
        </h3>

        <div className="flex min-w-[7.5rem] max-w-[12rem] flex-1 items-center gap-1 self-center sm:min-w-[9rem]">
          <span
            className={cn(
              'shrink-0 text-[10px] font-semibold tracking-wide text-slate-500 dark:text-slate-400',
              !rtl && 'uppercase',
            )}
          >
            {axisXLabel}
          </span>
          <Select value={xKey} onValueChange={handleXChange}>
            <SelectTrigger
              className={cn(toolbarControlClass, 'w-full min-w-0')}
              dir={contentDir}
              aria-label={axisXLabel}
            >
              <SelectValue placeholder={selectXPlaceholder} />
            </SelectTrigger>
            <SelectContent dir={contentDir}>
              {xOptions.map((field) => {
                const key = field.name || field.id;
                return (
                  <SelectItem key={key} value={key}>
                    {resolveFieldLabel(field, language, defaultLang, schema)}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>

        <div className="flex min-w-[7.5rem] max-w-[12rem] flex-1 items-center gap-1 self-center sm:min-w-[9rem]">
          <span
            className={cn(
              'shrink-0 text-[10px] font-semibold tracking-wide text-slate-500 dark:text-slate-400',
              !rtl && 'uppercase',
            )}
          >
            {axisYLabel}
          </span>
          <Select value={yKey} onValueChange={handleYChange}>
            <SelectTrigger
              className={cn(toolbarControlClass, 'w-full min-w-0')}
              dir={contentDir}
              aria-label={axisYLabel}
            >
              <SelectValue placeholder={selectYPlaceholder} />
            </SelectTrigger>
            <SelectContent dir={contentDir}>
              {yOptions.map((field) => {
                const key = field.name || field.id;
                return (
                  <SelectItem key={key} value={key}>
                    {resolveFieldLabel(field, language, defaultLang, schema)}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className={toolbarIconBtnClass}
              onClick={() => setConfigOpen(true)}
              aria-label={configLabel}
            >
              <Settings2 className="h-4 w-4 shrink-0 opacity-80" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">{configLabel}</TooltipContent>
        </Tooltip>

        {showFilter ? (
          <Button
            type="button"
            variant="outline"
            className={cn(toolbarControlClass, 'w-auto shrink-0 !px-2.5 !py-0')}
            onClick={() => setFilterOpen(true)}
          >
            <Filter className="h-4 w-4" />
            <span className="ms-1.5 hidden sm:inline">{filterLabel}</span>
            {filterCount > 0 ? (
              <span className="ms-1.5 rounded-full bg-violet-100 px-1.5 text-[10px] font-bold text-violet-700 dark:bg-violet-500/15 dark:text-violet-200">
                •
              </span>
            ) : null}
          </Button>
        ) : null}

        <div className="ms-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className={toolbarIconBtnClass}
                onClick={() => setMaximizedOpen(true)}
                aria-label={maximizeLabel}
              >
                <Maximize2 className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">{maximizeLabel}</TooltipContent>
          </Tooltip>

          <div className={switcherTrayClass}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setLayoutMode('matrix')}
                  className={cn(
                    switcherIconBtnClass,
                    layoutMode === 'matrix' ? switcherSelectedClass : switcherIdleClass,
                  )}
                  aria-pressed={layoutMode === 'matrix'}
                  aria-label={matrixViewLabel}
                >
                  <Grid3X3 className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">{matrixViewLabel}</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setLayoutMode('list')}
                  className={cn(
                    switcherIconBtnClass,
                    layoutMode === 'list' ? switcherSelectedClass : switcherIdleClass,
                  )}
                  aria-pressed={layoutMode === 'list'}
                  aria-label={listViewLabel}
                >
                  <List className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">{listViewLabel}</TooltipContent>
            </Tooltip>
          </div>

          {canEdit ? (
            <div className={cn(switcherTrayClass, 'h-9 sm:h-10')}>
              {(
                [
                  { id: 'view' as const, label: viewModeLabel },
                  { id: 'edit' as const, label: editModeLabel },
                ] as const
              ).map((option) => (
                <Button
                  key={option.id}
                  type="button"
                  variant="ghost"
                  onClick={() => setUiMode(option.id)}
                  className={cn(
                    'h-8 rounded-full px-2.5 text-[11px] font-semibold tracking-wide shadow-none sm:h-9 sm:px-3',
                    !rtl && 'uppercase',
                    uiMode === option.id ? switcherSelectedClass : switcherIdleClass,
                  )}
                  aria-pressed={uiMode === option.id}
                >
                  <span dir="auto">{option.label}</span>
                </Button>
              ))}
            </div>
          ) : null}
          {canEdit && uiMode === 'edit' ? (
            <Button
              type="button"
              variant={dirty ? 'default' : 'outline'}
              className={cn(
                'box-border h-9 max-h-9 min-h-9 shrink-0 rounded-full !px-3 !py-0 sm:h-10 sm:max-h-10 sm:min-h-10 sm:!px-4',
              )}
              disabled={!dirty || saving}
              onClick={() => void handleSave()}
            >
              <Save className="me-1.5 h-4 w-4 shrink-0" />
              <span dir="auto">{saving ? savingLabel : saveLabel}</span>
            </Button>
          ) : null}
        </div>
      </div>
      </TooltipProvider>

      <QuadrantMatrix
        {...matrixProps}
        title={matrixProps?.title ?? toolbarTitle}
        showTitle={false}
        points={points}
        mode={canEdit && uiMode === 'edit' ? 'edit' : 'view'}
        showModeToggle={false}
        showLayoutToggle={false}
        showMaximizeButton={false}
        maximizedOpen={maximizedOpen}
        onMaximizedOpenChange={setMaximizedOpen}
        layoutMode={layoutMode}
        onLayoutModeChange={setLayoutMode}
        showYamlPanel={false}
        onPointsChange={canEdit && uiMode === 'edit' ? setPoints : undefined}
        xScale={xScale}
        yScale={yScale}
        xThresholdBands={xThresholdBands}
        yThresholdBands={yThresholdBands}
        onPointActivate={onViewEntity ? handlePointActivate : undefined}
        onPointContextMenu={
          onViewEntity ||
          onEditEntity ||
          onDeleteEntity ||
          onDiscussions ||
          onAuditTrail ||
          onOpenGraphAnalysis ||
          onOpenWhiteboards
            ? ({ pointId, clientX, clientY }) => {
                const matched = resolveEntityFromPointId(pointId);
                if (!matched) return;
                setPointContextMenu({ x: clientX, y: clientY, entity: matched });
              }
            : undefined
        }
        xAxis={{
          label: xField ? resolveFieldLabel(xField, language, defaultLang, schema) : 'X',
          low: xAxisLow,
          high: xAxisHigh,
        }}
        yAxis={{
          label: yField ? resolveFieldLabel(yField, language, defaultLang, schema) : 'Y',
          low: yAxisLow,
          high: yAxisHigh,
        }}
        hideRoster={matrixProps?.hideRoster ?? true}
        // Prefer vh-scaled plot in schema pages (compact kept opt-in via matrixProps).
        compact={matrixProps?.compact ?? false}
      />

      {pointContextMenu ? (
        <QuadrantPointContextMenu
          menu={pointContextMenu}
          schema={schema}
          onClose={() => setPointContextMenu(null)}
          onView={
            onViewEntity
              ? (entity) => {
                  setPointContextMenu(null);
                  onViewEntity(entity);
                }
              : undefined
          }
          onEdit={
            onEditEntity
              ? (entity) => {
                  setPointContextMenu(null);
                  onEditEntity(entity);
                }
              : undefined
          }
          onEditAdmin={
            onEditEntityAdmin
              ? (entity) => {
                  setPointContextMenu(null);
                  onEditEntityAdmin(entity);
                }
              : undefined
          }
          onDelete={
            onDeleteEntity
              ? (entity) => {
                  setPointContextMenu(null);
                  onDeleteEntity(entity);
                }
              : undefined
          }
          onDiscussions={
            onDiscussions
              ? (entity) => {
                  setPointContextMenu(null);
                  onDiscussions(entity);
                }
              : undefined
          }
          onAuditTrail={
            onAuditTrail
              ? (entity) => {
                  setPointContextMenu(null);
                  onAuditTrail(entity);
                }
              : undefined
          }
          onOpenGraphAnalysis={
            onOpenGraphAnalysis
              ? (entity) => {
                  setPointContextMenu(null);
                  onOpenGraphAnalysis(entity);
                }
              : undefined
          }
          onOpenWhiteboards={
            onOpenWhiteboards
              ? (entity) => {
                  setPointContextMenu(null);
                  onOpenWhiteboards(entity);
                }
              : undefined
          }
          currentUserId={currentUserId}
          bypassCreatorOwnership={bypassCreatorOwnership}
        />
      ) : null}

      <QuadrantConfigDialog
        open={configOpen}
        onOpenChange={setConfigOpen}
        schema={schema}
        canEdit={canEdit}
        initialXFieldKey={xKey}
        initialYFieldKey={yKey}
        onSaved={async (nextSchema) => {
          setSchema(nextSchema);
          await onSaved?.();
        }}
      />

      {showFilter ? (
        <DataFilterDialog
          open={filterOpen}
          onOpenChange={setFilterOpen}
          schema={schema}
          value={localFilter}
          onChange={(next) => {
            setLocalFilter(next);
            pendingFilterRef.current = next;
          }}
          onApply={() => {
            onFilterChange?.(pendingFilterRef.current);
            setFilterOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}

QuadrantSchemaView.displayName = 'QuadrantSchemaView';
