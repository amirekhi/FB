'use client';

/**
 * AllocationSlider — multi-segment ratio allocator with lockable items.
 * Value is JSON: { total, items: [{ id, label, ratio, amount, locked, color }], sourceId?, sourceType? }
 * Items can be seeded from a parameter group (referenceEntityId), target schema, sourceUrl, or static options.
 */

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Lock, LockOpen, RotateCcw } from 'lucide-react';
import { cn } from '@/gradian-ui/shared/utils';
import { getLabelClasses, errorTextClasses, fieldDisabledClasses } from '../utils/field-styles';
import { FormElementRef } from '../types';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, isRTL } from '@/gradian-ui/shared/utils/language-utils';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import { replaceDynamicContext } from '../../utils/dynamic-context-replacer';
import { useOptionsFromSchemaOrUrl } from '../hooks/useOptionsFromSchemaOrUrl';
import { ALL_RELATIONS_GROUPED_DATA_PATH } from '@/gradian-ui/shared/utils/column-mapper';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ALLOCATION_MIN_RATIO,
  AllocationOptionSeed,
  AllocationSliderItem,
  AllocationSliderValue,
  buildAllocationSliderValue,
  cumulativeBoundaries,
  equalSplitItems,
  formatAllocationMoney,
  parseAllocationSliderValue,
  ratioToPercentLabel,
  redistributeAcrossHandle,
  setItemLocked,
  syncAllocationItems,
  withAmounts,
} from '../utils/allocation-slider.utils';

export interface AllocationSliderProps {
  config?: Record<string, unknown> & {
    name?: string;
    label?: string;
    options?: AllocationOptionSeed[];
    referenceEntityId?: string;
    parameterGroupId?: string;
    targetSchema?: string;
    sourceUrl?: string;
    currencyPrefix?: string;
    currencySuffix?: string;
    defaultTotal?: number;
    minRatio?: number;
    showReset?: boolean;
    showPercentOnBar?: boolean;
  };
  value?: unknown;
  onChange?: (value: AllocationSliderValue) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  error?: string;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  className?: string;
  label?: string;
}

function resolveConfigString(
  raw: unknown,
  context: Record<string, unknown>,
): string {
  if (raw == null) return '';
  const asString = String(raw).trim();
  if (!asString) return '';
  return String(replaceDynamicContext(asString, context) ?? asString).trim();
}

function seedsFromOptions(options: unknown): AllocationOptionSeed[] {
  if (!Array.isArray(options)) return [];
  const seeds: AllocationOptionSeed[] = [];
  for (const opt of options) {
    if (!opt || typeof opt !== 'object') continue;
    const o = opt as Record<string, unknown>;
    const id = String(o.id ?? o.value ?? '').trim();
    if (!id) continue;
    seeds.push({
      id,
      label: String(o.label ?? o.name ?? o.title ?? id),
      color: typeof o.color === 'string' ? o.color : undefined,
      icon: typeof o.icon === 'string' ? o.icon : undefined,
    });
  }
  return seeds;
}

export const AllocationSlider = forwardRef<FormElementRef, AllocationSliderProps>(
  (
    {
      config = {},
      value,
      onChange,
      onBlur,
      onFocus,
      error,
      disabled = false,
      readOnly = false,
      className,
      label: labelProp,
    },
    ref,
  ) => {
    const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
    const rtl = isRTL(language);
    const formData = useDynamicFormContextStore((s) => s.formData);
    const formSchema = useDynamicFormContextStore((s) => s.formSchema);
    const userData = useDynamicFormContextStore((s) => s.userData);

    const dynamicContext = useMemo(
      () => ({ formData, formSchema, userData }),
      [formData, formSchema, userData],
    );

    const fieldName = String(config.name ?? 'allocation');
    const fieldLabel = labelProp ?? (config.label as string | undefined);
    const currencyPrefix = String(config.currencyPrefix ?? '');
    const currencySuffix = String(config.currencySuffix ?? '');
    const defaultTotal =
      typeof config.defaultTotal === 'number' && Number.isFinite(config.defaultTotal)
        ? Math.max(0, config.defaultTotal)
        : 0;
    const minRatio =
      typeof config.minRatio === 'number' && Number.isFinite(config.minRatio)
        ? Math.max(0, Math.min(0.5, config.minRatio))
        : ALLOCATION_MIN_RATIO;
    const showReset = config.showReset !== false;
    const showPercentOnBar = config.showPercentOnBar !== false;
    const interactionLocked = disabled || readOnly;

    const staticSeeds = useMemo(
      () => seedsFromOptions(config.options),
      [config.options],
    );

    const referenceEntityId = resolveConfigString(
      config.referenceEntityId ?? config.parameterGroupId,
      dynamicContext,
    );
    const targetSchema = resolveConfigString(config.targetSchema, dynamicContext);
    const configuredSourceUrl = resolveConfigString(config.sourceUrl, dynamicContext);

    const parameterGroupSourceUrl = referenceEntityId
      ? `/api/all-relations/parameter-groups/${encodeURIComponent(
          referenceEntityId,
        )}/parameter-items/HAS_PARAMETER_ITEM?direction=both`
      : undefined;

    const sourceUrl = configuredSourceUrl || parameterGroupSourceUrl;
    const schemaId =
      !sourceUrl && targetSchema && staticSeeds.length === 0 ? targetSchema : undefined;

    const fetchEnabled = staticSeeds.length === 0 && Boolean(sourceUrl || schemaId);

    const { options: fetchedOptions, isLoading, error: fetchError } =
      useOptionsFromSchemaOrUrl({
        schemaId,
        sourceUrl,
        enabled: fetchEnabled,
        columnMap: parameterGroupSourceUrl && !configuredSourceUrl
          ? {
              response: { data: ALL_RELATIONS_GROUPED_DATA_PATH },
              item: {
                id: 'id',
                label: 'label',
                color: 'color',
                icon: 'icon',
              },
            }
          : undefined,
        callerName: 'AllocationSlider',
      });

    const catalogSeeds = useMemo((): AllocationOptionSeed[] => {
      if (staticSeeds.length > 0) return staticSeeds;
      const seeds: AllocationOptionSeed[] = [];
      for (const opt of fetchedOptions) {
        const id = String(opt.id ?? opt.value ?? '').trim();
        if (!id) continue;
        seeds.push({
          id,
          label: String(opt.label ?? id),
          color: opt.color,
          icon: opt.icon,
        });
      }
      return seeds;
    }, [staticSeeds, fetchedOptions]);

    const sourceMeta = useMemo(() => {
      if (staticSeeds.length > 0) {
        return { sourceType: 'options' as const, sourceId: undefined };
      }
      if (referenceEntityId) {
        return { sourceType: 'parameter-group' as const, sourceId: referenceEntityId };
      }
      if (targetSchema) {
        return { sourceType: 'target-schema' as const, sourceId: targetSchema };
      }
      if (sourceUrl) {
        return { sourceType: 'custom' as const, sourceId: sourceUrl };
      }
      return { sourceType: 'options' as const, sourceId: undefined };
    }, [staticSeeds.length, referenceEntityId, targetSchema, sourceUrl]);

    const parsedValue = useMemo(
      () => parseAllocationSliderValue(value, defaultTotal),
      [value, defaultTotal],
    );

    const [totalDraft, setTotalDraft] = useState<string>(() =>
      String(parsedValue?.total ?? defaultTotal),
    );
    const trackRef = useRef<HTMLDivElement>(null);
    const dragIndexRef = useRef<number | null>(null);
    const latestItemsRef = useRef<AllocationSliderItem[]>(parsedValue?.items ?? []);
    const latestTotalRef = useRef(parsedValue?.total ?? defaultTotal);
    const lastCatalogKeyRef = useRef<string>('');
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;

    const emit = useCallback(
      (nextTotal: number, nextItems: AllocationSliderItem[]) => {
        const payload = buildAllocationSliderValue(nextTotal, nextItems, sourceMeta);
        latestItemsRef.current = payload.items;
        latestTotalRef.current = payload.total;
        onChangeRef.current?.(payload);
      },
      [sourceMeta],
    );

    // Keep local refs + draft in sync with controlled value
    useEffect(() => {
      if (!parsedValue) return;
      latestItemsRef.current = parsedValue.items;
      latestTotalRef.current = parsedValue.total;
      setTotalDraft(String(parsedValue.total));
    }, [parsedValue]);

    // When the catalog of options changes, merge into value (once per catalog key)
    useEffect(() => {
      if (catalogSeeds.length === 0) return;
      const catalogKey = catalogSeeds.map((s) => s.id).join('|');
      if (catalogKey === lastCatalogKeyRef.current) return;
      lastCatalogKeyRef.current = catalogKey;

      const baseTotal = parsedValue?.total ?? defaultTotal;
      const synced = syncAllocationItems(
        catalogSeeds,
        parsedValue?.items ?? latestItemsRef.current,
        baseTotal,
        minRatio,
      );

      const idsMatch =
        parsedValue &&
        parsedValue.items.length === synced.length &&
        parsedValue.items.every((item, i) => item.id === synced[i].id);

      if (!idsMatch) {
        emit(baseTotal, synced);
      }
    }, [catalogSeeds, parsedValue, defaultTotal, minRatio, emit]);

    const items =
      parsedValue?.items?.length
        ? parsedValue.items
        : latestItemsRef.current.length
          ? latestItemsRef.current
          : equalSplitItems(catalogSeeds, parsedValue?.total ?? defaultTotal, minRatio);
    const total = parsedValue?.total ?? latestTotalRef.current ?? defaultTotal;

    useImperativeHandle(ref, () => ({
      focus: () => trackRef.current?.focus(),
      blur: () => onBlur?.(),
      validate: () => {
        if (items.length === 0) return !config.required;
        const sum = items.reduce((s, i) => s + i.ratio, 0);
        return Math.abs(sum - 1) < 0.02;
      },
      reset: () => {
        const next = equalSplitItems(catalogSeeds, total, minRatio);
        emit(total, next);
      },
      getValue: () => buildAllocationSliderValue(total, items, sourceMeta),
      setValue: (newValue) => {
        const parsed = parseAllocationSliderValue(newValue, defaultTotal);
        if (parsed) emit(parsed.total, parsed.items);
      },
    }));

    const boundaries = useMemo(() => cumulativeBoundaries(items), [items]);

    const commitTotal = useCallback(
      (raw: string) => {
        const cleaned = raw.replace(/,/g, '').trim();
        const num = cleaned === '' ? 0 : Number(cleaned);
        if (!Number.isFinite(num) || num < 0) {
          setTotalDraft(String(total));
          return;
        }
        emit(num, withAmounts(items, num));
        setTotalDraft(String(num));
      },
      [emit, items, total],
    );

    const handleReset = useCallback(() => {
      if (interactionLocked) return;
      const seeds =
        catalogSeeds.length > 0
          ? catalogSeeds
          : items.map((i) => ({ id: i.id, label: i.label, color: i.color, icon: i.icon }));
      emit(total, equalSplitItems(seeds, total, minRatio));
    }, [interactionLocked, catalogSeeds, items, emit, total, minRatio]);

    const handleToggleLock = useCallback(
      (id: string) => {
        if (interactionLocked) return;
        const lockedCount = items.filter((i) => i.locked).length;
        const target = items.find((i) => i.id === id);
        // Keep at least one unlocked so the bar remains adjustable
        if (target?.locked === false && lockedCount >= items.length - 1) return;
        emit(total, setItemLocked(items, id, !target?.locked));
      },
      [interactionLocked, items, emit, total],
    );

    const pointerToRatio = useCallback(
      (clientX: number): number => {
        const el = trackRef.current;
        if (!el) return 0;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0) return 0;
        const x = rtl ? rect.right - clientX : clientX - rect.left;
        return Math.min(1, Math.max(0, x / rect.width));
      },
      [rtl],
    );

    const onHandlePointerDown = useCallback(
      (handleIndex: number, event: React.PointerEvent) => {
        if (interactionLocked) return;
        event.preventDefault();
        event.stopPropagation();
        dragIndexRef.current = handleIndex;
        (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
        onFocus?.();
      },
      [interactionLocked, onFocus],
    );

    const onHandlePointerMove = useCallback(
      (event: React.PointerEvent) => {
        const handleIndex = dragIndexRef.current;
        if (handleIndex == null || interactionLocked) return;
        const ratioPos = pointerToRatio(event.clientX);
        const nextItems = redistributeAcrossHandle(
          latestItemsRef.current.length ? latestItemsRef.current : items,
          handleIndex,
          ratioPos,
          minRatio,
        );
        emit(latestTotalRef.current, nextItems);
      },
      [interactionLocked, pointerToRatio, items, minRatio, emit],
    );

    const onHandlePointerUp = useCallback(
      (event: React.PointerEvent) => {
        if (dragIndexRef.current == null) return;
        dragIndexRef.current = null;
        (event.target as HTMLElement).releasePointerCapture?.(event.pointerId);
        onBlur?.();
      },
      [onBlur],
    );

    const money = (amount: number) =>
      formatAllocationMoney(amount, currencyPrefix, currencySuffix, language);

    return (
      <div className={cn('w-full', interactionLocked && fieldDisabledClasses, className)}>
        <div
          className={cn(
            'rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 shadow-sm',
            'dark:border-slate-700/80 dark:bg-slate-900/90 dark:shadow-none',
          )}
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              {fieldLabel ? (
                <label
                  htmlFor={`${fieldName}-total`}
                  dir="auto"
                  className={getLabelClasses({
                    error: Boolean(error),
                    disabled: interactionLocked,
                  })}
                >
                  {fieldLabel}
                </label>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {showReset && !interactionLocked ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2 text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
                  onClick={handleReset}
                >
                  <RotateCcw className="mr-1 h-3.5 w-3.5" aria-hidden />
                  Reset
                </Button>
              ) : null}
              <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 dark:border-slate-600 dark:bg-slate-800">
                {currencyPrefix ? (
                  <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                    {currencyPrefix}
                  </span>
                ) : null}
                <input
                  id={`${fieldName}-total`}
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  disabled={interactionLocked}
                  value={totalDraft}
                  onChange={(e) => setTotalDraft(e.target.value)}
                  onBlur={() => commitTotal(totalDraft)}
                  onFocus={onFocus}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitTotal(totalDraft);
                    }
                  }}
                  className={cn(
                    'w-[5.5rem] bg-transparent text-right text-lg font-semibold tabular-nums',
                    'text-slate-900 outline-none dark:text-slate-50',
                    'disabled:cursor-not-allowed disabled:opacity-60',
                  )}
                  aria-label="Allocation total"
                />
                {currencySuffix ? (
                  <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                    {currencySuffix}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {isLoading && catalogSeeds.length === 0 ? (
            <Skeleton className="mb-4 h-10 w-full rounded-full" />
          ) : items.length === 0 ? (
            <p className="mb-4 rounded-xl border border-dashed border-slate-300 px-3 py-6 text-center text-sm text-slate-500 dark:border-slate-600 dark:text-slate-400">
              {fetchError
                ? `Could not load items: ${fetchError}`
                : 'Configure a parameter group, target schema, or options to allocate.'}
            </p>
          ) : (
            <>
              {/* Multi-segment track */}
              <div
                ref={trackRef}
                role="group"
                aria-label={fieldLabel || 'Allocation'}
                tabIndex={interactionLocked ? -1 : 0}
                className={cn(
                  'relative mb-4 h-10 w-full select-none overflow-hidden rounded-full',
                  'bg-slate-200/80 dark:bg-slate-800',
                  interactionLocked && 'pointer-events-none opacity-80',
                )}
                dir={rtl ? 'rtl' : 'ltr'}
              >
                <div className="absolute inset-0 flex">
                  {items.map((item) => {
                    const widthPct = Math.max(0, item.ratio * 100);
                    return (
                      <div
                        key={item.id}
                        className="relative flex h-full items-center justify-center overflow-hidden"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: item.color || '#64748b',
                        }}
                        title={`${item.label}: ${ratioToPercentLabel(item.ratio)}`}
                      >
                        {item.locked ? (
                          <span
                            aria-hidden
                            className="pointer-events-none absolute inset-0 opacity-35"
                            style={{
                              backgroundImage:
                                'repeating-linear-gradient(-45deg, transparent, transparent 4px, rgba(255,255,255,0.55) 4px, rgba(255,255,255,0.55) 7px)',
                            }}
                          />
                        ) : null}
                        {showPercentOnBar && widthPct >= 10 ? (
                          <span className="relative z-[1] text-[11px] font-semibold text-white drop-shadow-sm">
                            {ratioToPercentLabel(item.ratio)}
                          </span>
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                {/* Draggable handles between segments */}
                {items.slice(0, -1).map((item, index) => {
                  const pos = boundaries[index] * 100;
                  const insetStyle = rtl
                    ? { right: `${pos}%` }
                    : { left: `${pos}%` };
                  return (
                    <button
                      key={`handle-${item.id}`}
                      type="button"
                      aria-label={`Adjust boundary after ${item.label}`}
                      disabled={interactionLocked}
                      className={cn(
                        'absolute top-0 z-10 h-full w-3 -translate-x-1/2 cursor-ew-resize touch-none',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70',
                        rtl && 'translate-x-1/2',
                      )}
                      style={insetStyle}
                      onPointerDown={(e) => onHandlePointerDown(index, e)}
                      onPointerMove={onHandlePointerMove}
                      onPointerUp={onHandlePointerUp}
                      onPointerCancel={onHandlePointerUp}
                    >
                      <span
                        aria-hidden
                        className="absolute inset-y-1 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-white/90 shadow"
                      />
                    </button>
                  );
                })}
              </div>

              {/* Item chips */}
              <div
                className={cn(
                  'grid gap-2',
                  items.length <= 2 && 'grid-cols-2',
                  items.length === 3 && 'grid-cols-3',
                  items.length >= 4 && 'grid-cols-2 sm:grid-cols-4',
                )}
              >
                {items.map((item) => (
                  <div
                    key={item.id}
                    className={cn(
                      'flex items-center gap-2 rounded-xl px-2.5 py-2 transition-colors',
                      item.locked
                        ? 'bg-slate-200/80 dark:bg-slate-800'
                        : 'bg-transparent hover:bg-slate-100/80 dark:hover:bg-slate-800/50',
                    )}
                  >
                    <span
                      className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color || '#64748b' }}
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                        {item.label}
                      </div>
                      <div
                        className="truncate text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-50"
                        dir="ltr"
                      >
                        {money(item.amount)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={interactionLocked}
                      onClick={() => handleToggleLock(item.id)}
                      aria-pressed={item.locked}
                      aria-label={
                        item.locked
                          ? `Unlock ${item.label}`
                          : `Lock ${item.label}`
                      }
                      className={cn(
                        'rounded-md p-1.5 text-slate-500 transition-colors',
                        'hover:bg-slate-300/60 hover:text-slate-800',
                        'dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100',
                        item.locked && 'text-slate-800 dark:text-slate-100',
                        'disabled:cursor-not-allowed disabled:opacity-50',
                      )}
                    >
                      {item.locked ? (
                        <Lock className="h-3.5 w-3.5" aria-hidden />
                      ) : (
                        <LockOpen className="h-3.5 w-3.5" aria-hidden />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {error ? (
          <p className={errorTextClasses} role="alert">
            {error}
          </p>
        ) : null}
      </div>
    );
  },
);

AllocationSlider.displayName = 'AllocationSlider';
