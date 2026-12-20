'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';
import { TextInput, ColorPicker } from '@/gradian-ui/form-builder/form-elements';
import { Switch } from '@/gradian-ui/form-builder/form-elements/components/Switch';
import { Slider } from '@/gradian-ui/form-builder/form-elements/components/Slider';
import { NumberInput } from '@/gradian-ui/form-builder/form-elements/components/NumberInput';
import { ConfirmationMessage } from '@/gradian-ui/form-builder/form-elements/components/ConfirmationMessage';
import type { FieldValidationThreshold } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  getFieldThresholdValidationIssue,
  isDynamicThresholdBound,
} from '@/gradian-ui/form-builder/form-elements/utils/field-threshold-utils';
import {
  getDefaultLanguage,
  getT,
  isTranslationArray,
  recordToTranslationArray,
  resolveFromTranslationsArray,
} from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';

/** Minimum overall span so decimal ranges stay valid (was hard-coded to 1). */
const MIN_OVERALL_SPAN = 0.01;

function isIncompleteDecimalInput(raw: string): boolean {
  const trimmed = raw.trim();
  return (
    trimmed === '-' ||
    trimmed === '.' ||
    trimmed === '-.' ||
    /^-?\d+\.$/.test(trimmed)
  );
}

function boundToInputValue(raw: number | string | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  return String(raw);
}

function parseBoundInput(value: string): number | string | null {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return null;
  if (isDynamicThresholdBound(trimmed)) return trimmed;
  // Keep "1." / "-." while typing so decimals are not snapped away.
  if (isIncompleteDecimalInput(trimmed)) return trimmed;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : trimmed;
}

function isNumericBound(raw: number | string | null | undefined): boolean {
  if (raw === null || raw === undefined || raw === '') return false;
  if (typeof raw === 'number' && Number.isFinite(raw)) return true;
  if (typeof raw === 'string' && !isDynamicThresholdBound(raw)) {
    if (isIncompleteDecimalInput(raw)) return false;
    return Number.isFinite(Number(raw));
  }
  return false;
}

function resolveSliderStep(min: number, max: number): number {
  const span = Math.abs(max - min);
  if (!Number.isFinite(span) || span <= 0) return 0.01;
  if (span <= 1) return 0.01;
  if (span <= 10) return 0.1;
  if (span <= 100) return 0.1;
  return 1;
}

export function FieldThresholdBuilder({
  title,
  thresholds,
  onChange,
  overallMin = 0,
  overallMax = 100,
  onOverallRangeChange,
  defaultColor = 'blue',
  readOnly = false,
}: {
  title?: string;
  thresholds: FieldValidationThreshold[];
  onChange: (next: FieldValidationThreshold[]) => void;
  overallMin?: number;
  overallMax?: number;
  onOverallRangeChange?: (next: { min: number; max: number }) => void;
  defaultColor?: string;
  readOnly?: boolean;
}) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const t = (key: string) => getT(key, language, defaultLang);

  const resolvedTitle = title ?? t(TRANSLATION_KEYS.FIELD_THRESHOLD_TITLE);
  const labelDesc = t(TRANSLATION_KEYS.FIELD_THRESHOLD_DESC);
  const labelAdd = t(TRANSLATION_KEYS.FIELD_THRESHOLD_ADD);
  const labelOverallMin = t(TRANSLATION_KEYS.FIELD_THRESHOLD_OVERALL_MIN);
  const labelOverallMax = t(TRANSLATION_KEYS.FIELD_THRESHOLD_OVERALL_MAX);
  const labelFrom = t(TRANSLATION_KEYS.FIELD_THRESHOLD_FROM);
  const labelTo = t(TRANSLATION_KEYS.FIELD_THRESHOLD_TO);
  const placeholderFrom = t(TRANSLATION_KEYS.FIELD_THRESHOLD_FROM_PLACEHOLDER);
  const placeholderTo = t(TRANSLATION_KEYS.FIELD_THRESHOLD_TO_PLACEHOLDER);
  const labelNegInfinity = t(TRANSLATION_KEYS.FIELD_THRESHOLD_NEG_INFINITY);
  const labelPosInfinity = t(TRANSLATION_KEYS.FIELD_THRESHOLD_POS_INFINITY);
  const labelColor = t(TRANSLATION_KEYS.FIELD_THRESHOLD_COLOR);
  const labelCaption = t(TRANSLATION_KEYS.FIELD_THRESHOLD_CAPTION);
  const placeholderCaption = t(TRANSLATION_KEYS.FIELD_THRESHOLD_CAPTION_PLACEHOLDER);
  const labelConfirmTitle = t(TRANSLATION_KEYS.FIELD_THRESHOLD_CONFIRM_MAX_TITLE);
  const labelConfirmMessage = t(TRANSLATION_KEYS.FIELD_THRESHOLD_CONFIRM_MAX_MESSAGE);
  const labelConfirmAction = t(TRANSLATION_KEYS.FIELD_THRESHOLD_CONFIRM_MAX_ACTION);
  const labelCancel = t(TRANSLATION_KEYS.BUTTON_CANCEL);

  const [draftOverallMin, setDraftOverallMin] = useState(overallMin);
  const [draftOverallMax, setDraftOverallMax] = useState(overallMax);
  const [pendingOverallMax, setPendingOverallMax] = useState<number | null>(null);
  const draftOverallMinRef = useRef(overallMin);
  const draftOverallMaxRef = useRef(overallMax);

  useEffect(() => {
    draftOverallMinRef.current = overallMin;
    setDraftOverallMin(overallMin);
  }, [overallMin]);

  useEffect(() => {
    draftOverallMaxRef.current = overallMax;
    setDraftOverallMax(overallMax);
  }, [overallMax]);

  const validationIssue = useMemo(
    () => getFieldThresholdValidationIssue(thresholds, { min: overallMin, max: overallMax }),
    [thresholds, overallMin, overallMax]
  );

  const validationError = (() => {
    if (!validationIssue) return null;
    const message = t(validationIssue.key);
    if (validationIssue.index != null) {
      return message.replace('{0}', String(validationIssue.index));
    }
    return message;
  })();

  const sliderStep = useMemo(
    () => resolveSliderStep(overallMin, overallMax),
    [overallMin, overallMax]
  );

  const clamp = (raw: unknown, fallback: number): number => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.max(overallMin, Math.min(overallMax, parsed));
  };

  const normalizeSequentialThresholds = (list: FieldValidationThreshold[]): FieldValidationThreshold[] => {
    if (!Array.isArray(list) || list.length === 0) return [];
    const next = list.map((item) => ({ ...item }));
    const lastIndex = next.length - 1;
    let prevTo: number | string | null = overallMin;
    for (let i = 0; i < next.length; i++) {
      const item = next[i];
      const isFirst = i === 0;
      const isLast = i === lastIndex;
      if (isFirst) {
        if (item.from == null) {
          // keep null (-infinity)
        } else if (isNumericBound(item.from)) {
          item.from = clamp(item.from, overallMin);
        }
      } else if (isNumericBound(prevTo)) {
        item.from = prevTo;
      }
      if (isLast && item.to == null) {
        prevTo = overallMax;
        continue;
      }
      if (isNumericBound(item.to)) {
        const toValue = clamp(item.to ?? prevTo, overallMin);
        const fromNum = isNumericBound(item.from) ? clamp(item.from, overallMin) : overallMin;
        item.to = Math.max(toValue, fromNum);
        prevTo = item.to;
      } else {
        prevTo = item.to ?? null;
      }
    }
    return next;
  };

  const updateAt = (index: number, patch: Partial<FieldValidationThreshold>) => {
    const updated = thresholds.map((item, i) => (i === index ? { ...item, ...patch } : item));
    onChange(normalizeSequentialThresholds(updated));
  };

  const commitOverallMin = (rawMin: number) => {
    if (!onOverallRangeChange || !Number.isFinite(rawMin)) return;
    const safeMin = Math.min(rawMin, overallMax - MIN_OVERALL_SPAN);
    if (safeMin === overallMin) {
      setDraftOverallMin(overallMin);
      return;
    }
    onOverallRangeChange({ min: safeMin, max: overallMax });
  };

  const requestOverallMaxCommit = (rawMax: number) => {
    if (!onOverallRangeChange || !Number.isFinite(rawMax)) return;
    const safeMax = Math.max(rawMax, overallMin + MIN_OVERALL_SPAN);
    if (safeMax === overallMax) {
      setDraftOverallMax(overallMax);
      return;
    }
    if (thresholds.length > 0) {
      setPendingOverallMax(safeMax);
      return;
    }
    onOverallRangeChange({ min: overallMin, max: safeMax });
  };

  const confirmOverallMaxChange = () => {
    if (pendingOverallMax == null || !onOverallRangeChange) return;
    onOverallRangeChange({ min: overallMin, max: pendingOverallMax });
    onChange([]);
    setPendingOverallMax(null);
  };

  const cancelOverallMaxChange = () => {
    setPendingOverallMax(null);
    setDraftOverallMax(overallMax);
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white/70 dark:bg-slate-950/30 p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{resolvedTitle}</div>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {labelDesc}
          </p>
        </div>
        {!readOnly ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              onChange(
                normalizeSequentialThresholds([
                  ...thresholds,
                  { from: overallMin, to: overallMax, color: defaultColor },
                ])
              )
            }
          >
            {labelAdd}
          </Button>
        ) : null}
      </div>

      {onOverallRangeChange ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 p-3">
          <NumberInput
            config={{
              name: 'field-threshold-overall-min',
              label: labelOverallMin,
              useThousandSeparator: false,
              step: 'any',
            }}
            value={draftOverallMin}
            onChange={(next) => {
              const minValue = Number(next);
              if (!Number.isFinite(minValue)) return;
              draftOverallMinRef.current = minValue;
              setDraftOverallMin(minValue);
            }}
            onBlur={() => commitOverallMin(draftOverallMinRef.current)}
            disabled={readOnly}
            enableCalculatorInput={false}
          />
          <NumberInput
            config={{
              name: 'field-threshold-overall-max',
              label: labelOverallMax,
              useThousandSeparator: false,
              step: 'any',
            }}
            value={draftOverallMax}
            onChange={(next) => {
              const maxValue = Number(next);
              if (!Number.isFinite(maxValue)) return;
              draftOverallMaxRef.current = maxValue;
              setDraftOverallMax(maxValue);
            }}
            onBlur={() => requestOverallMaxCommit(draftOverallMaxRef.current)}
            disabled={readOnly}
            enableCalculatorInput={false}
          />
        </div>
      ) : null}

      <div className="space-y-2.5">
        {thresholds.map((th, idx) => {
          const prev = idx > 0 ? thresholds[idx - 1] : undefined;
          const lowerBound = isNumericBound(prev?.to) ? clamp(prev!.to, overallMin) : overallMin;
          const canUseSlider = isNumericBound(th.from) && isNumericBound(th.to);
          const start = th.from == null ? lowerBound : isNumericBound(th.from) ? clamp(th.from, overallMin) : lowerBound;
          const end = th.to == null ? overallMax : isNumericBound(th.to) ? clamp(th.to, overallMin) : overallMax;
          const rangeValue: [number, number] = start <= end ? [start, end] : [end, start];
          const itemLabel = t(TRANSLATION_KEYS.FIELD_THRESHOLD_ITEM).replace('{0}', String(idx + 1));
          const removeAria = t(TRANSLATION_KEYS.FIELD_THRESHOLD_REMOVE_ARIA).replace(
            '{0}',
            String(idx + 1),
          );

          const captionValue =
            th.caption == null
              ? []
              : isTranslationArray(th.caption)
                ? th.caption
                : typeof th.caption === 'string'
                  ? recordToTranslationArray({ [defaultLang]: th.caption })
                  : [];

          return (
            <div
              key={`field-threshold-${idx}`}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800 p-3"
            >
              <div className="mb-2 flex items-center justify-between">
                <div className="text-xs font-medium text-slate-600 dark:text-slate-300">{itemLabel}</div>
                {!readOnly ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-full text-slate-500 hover:text-rose-600"
                    onClick={() => onChange(normalizeSequentialThresholds(thresholds.filter((_, i) => i !== idx)))}
                    aria-label={removeAria}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                ) : null}
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <TextInput
                    config={{
                      name: `field-threshold-from-${idx}`,
                      label: labelFrom,
                      placeholder: placeholderFrom,
                    }}
                    value={boundToInputValue(th.from)}
                    onChange={(next) => updateAt(idx, { from: parseBoundInput(String(next)) })}
                    disabled={readOnly || (idx > 0 && isNumericBound(prev?.to))}
                  />
                  <TextInput
                    config={{
                      name: `field-threshold-to-${idx}`,
                      label: labelTo,
                      placeholder: placeholderTo,
                    }}
                    value={boundToInputValue(th.to)}
                    onChange={(next) => updateAt(idx, { to: parseBoundInput(String(next)) })}
                    disabled={readOnly}
                  />
                </div>

                <div className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <div className="min-w-0">
                    {idx === 0 && !isDynamicThresholdBound(th.from) ? (
                      <Switch
                        compact
                        config={{ name: `field-threshold-from-infinity-${idx}`, label: labelNegInfinity }}
                        value={th.from == null}
                        onChange={(next) => updateAt(idx, { from: next ? null : overallMin })}
                        disabled={readOnly}
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    {idx === thresholds.length - 1 && !isDynamicThresholdBound(th.to) ? (
                      <Switch
                        compact
                        config={{ name: `field-threshold-to-infinity-${idx}`, label: labelPosInfinity }}
                        value={th.to == null}
                        onChange={(next) => updateAt(idx, { to: next ? null : overallMax })}
                        disabled={readOnly}
                      />
                    ) : null}
                  </div>
                </div>

                {canUseSlider && !readOnly ? (
                  <Slider
                    config={{ name: `field-threshold-range-${idx}`, label: '' }}
                    min={overallMin}
                    max={overallMax}
                    step={sliderStep}
                    doubleSided
                    value={rangeValue}
                    onChange={(next) => {
                      const arr = Array.isArray(next) ? next : [overallMin, overallMax];
                      const startRaw = Number(arr[0]);
                      const endRaw = Number(arr[1]);
                      const ordered: [number, number] =
                        startRaw <= endRaw ? [startRaw, endRaw] : [endRaw, startRaw];
                      const constrainedStart = Math.max(ordered[0], lowerBound);
                      const constrainedEnd = Math.max(ordered[1], constrainedStart);
                      updateAt(idx, {
                        from: idx === 0 ? (th.from == null ? null : constrainedStart) : lowerBound,
                        to:
                          th.to == null && idx === thresholds.length - 1
                            ? null
                            : constrainedEnd,
                      });
                    }}
                  />
                ) : null}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <ColorPicker
                    config={{ name: `field-threshold-color-${idx}`, label: labelColor }}
                    value={th.color}
                    onChange={(next: string) =>
                      updateAt(idx, { color: String(next ?? '').trim() || defaultColor })
                    }
                    disabled={readOnly}
                  />
                  <TextInput
                    config={{
                      name: `field-threshold-caption-${idx}`,
                      label: labelCaption,
                      placeholder: placeholderCaption,
                    }}
                    value={captionValue}
                    onChange={(value) => {
                      if (isTranslationArray(value)) {
                        updateAt(idx, {
                          caption: value,
                        });
                      } else if (typeof value === 'string') {
                        updateAt(idx, { caption: value.trim() || undefined });
                      }
                    }}
                    allowTranslation
                    language={language}
                    defaultLanguage={defaultLang}
                    disabled={readOnly}
                  />
                </div>
                {captionValue.length > 0 ? (
                  <p className="text-[10px] text-slate-400 dark:text-slate-500">
                    {t(TRANSLATION_KEYS.FIELD_THRESHOLD_PREVIEW).replace('{0}', defaultLang)}{' '}
                    {resolveFromTranslationsArray(captionValue, defaultLang, defaultLang) || '—'}
                  </p>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {validationError ? (
        <div className="text-xs text-rose-600 dark:text-rose-400">{validationError}</div>
      ) : null}

      <ConfirmationMessage
        isOpen={pendingOverallMax != null}
        onOpenChange={(open) => {
          if (!open) cancelOverallMaxChange();
        }}
        title={labelConfirmTitle}
        message={labelConfirmMessage}
        variant="warning"
        showSwipe
        elevated
        elevatedStack={4}
        buttons={[
          {
            label: labelCancel,
            variant: 'outline',
            action: cancelOverallMaxChange,
          },
          {
            label: labelConfirmAction,
            variant: 'destructive',
            action: confirmOverallMaxChange,
          },
        ]}
      />
    </div>
  );
}
