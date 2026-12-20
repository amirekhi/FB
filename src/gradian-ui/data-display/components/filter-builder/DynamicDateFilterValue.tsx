'use client';

import { ToggleGroup } from '@/gradian-ui/form-builder/form-elements/components/ToggleGroup';
import { Select } from '@/gradian-ui/form-builder/form-elements/components/Select';
import { NumberInput } from '@/gradian-ui/form-builder/form-elements/components/NumberInput';
import { NumberInputAnimated } from '@/gradian-ui/form-builder/form-elements/components/NumberInputAnimated';
import { MinusPositiveToggle } from '@/gradian-ui/form-builder/form-elements/components/MinusPositiveToggle';
import {
  type DynamicDateCalendar,
  type DynamicDateOffsetUnit,
  buildDayOfMonthExpression,
  buildDynamicDateExpression,
  formatDynamicDateExpression,
  parseDynamicDateExpression,
  resolveDynamicDateExpression,
} from '@/domains/business-rule-engine/utils/business-rule-dynamic-calculations';
import { cn } from '@/lib/utils';

export type DynamicDateFilterValueProps = {
  id: string;
  value: unknown;
  onChange: (expression: string) => void;
  compact?: boolean;
  className?: string;
};

/**
 * Business-rule dynamic date value editor (Today ± N, or day-of-month band).
 * Shared expression format with the classic ValueInput (`today`, `today+3`, `dom:jalali:1:5`).
 */
export function DynamicDateFilterValue({
  id,
  value,
  onChange,
  compact = true,
  className,
}: DynamicDateFilterValueProps) {
  const parsed = parseDynamicDateExpression(value);
  const subKind = parsed.kind === 'dayOfMonth' ? 'dom' : 'offset';
  const offsetDynamic =
    parsed.kind === 'offset'
      ? parsed
      : { offset: 0, direction: 'plus' as const, unit: 'days' as const };
  const previewLabel = formatDynamicDateExpression(value);
  const previewDate = resolveDynamicDateExpression(value);

  const emitOffset = (
    offset: number,
    direction: 'plus' | 'minus',
    unit: DynamicDateOffsetUnit = offsetDynamic.unit,
  ) => {
    onChange(buildDynamicDateExpression(offset, direction, unit));
  };

  return (
    <div
      className={cn(
        'w-full min-w-0 rounded-xl border border-dashed border-violet-300/80 bg-violet-50/40 dark:border-violet-700/60 dark:bg-violet-950/30',
        compact ? 'space-y-1.5 p-2' : 'space-y-2 p-3',
        className,
      )}
    >
      <ToggleGroup
        config={{ name: `dyn-date-kind-${id}`, label: '' }}
        type="single"
        options={[
          { id: 'offset', label: 'Date offset' },
          { id: 'dom', label: 'Day of month' },
        ]}
        value={subKind}
        onChange={(next) => {
          if (typeof next !== 'string' || !next) return;
          if (next === 'offset') {
            onChange(buildDynamicDateExpression(0, 'plus'));
          } else {
            onChange(buildDayOfMonthExpression('jalali', 1, 5));
          }
        }}
        size="sm"
        className="w-full"
      />

      {parsed.kind === 'dayOfMonth' ? (
        <div className="space-y-2">
          <Select
            options={[
              { id: 'jalali', value: 'jalali', label: 'Shamsi (Jalali)' },
              { id: 'gregorian', value: 'gregorian', label: 'Gregorian' },
            ]}
            value={parsed.calendar}
            onValueChange={(cal) => {
              if (cal === 'jalali' || cal === 'gregorian') {
                onChange(buildDayOfMonthExpression(cal as DynamicDateCalendar, parsed.minDay, parsed.maxDay));
              }
            }}
            allowClear={false}
            placeholder="Calendar…"
            config={{ name: `dyn-dom-cal-${id}`, label: '' }}
            size="sm"
            className="w-full"
          />
          <div className="grid grid-cols-2 gap-2">
            <NumberInput
              config={{ name: `dyn-dom-min-${id}`, label: 'From day' }}
              min={1}
              max={31}
              value={parsed.minDay}
              onChange={(v) => {
                const n = Math.min(31, Math.max(1, Math.floor(Number(v ?? 1))));
                onChange(buildDayOfMonthExpression(parsed.calendar, n, parsed.maxDay));
              }}
            />
            <NumberInput
              config={{ name: `dyn-dom-max-${id}`, label: 'To day' }}
              min={1}
              max={31}
              value={parsed.maxDay}
              onChange={(v) => {
                const n = Math.min(31, Math.max(1, Math.floor(Number(v ?? 31))));
                onChange(buildDayOfMonthExpression(parsed.calendar, parsed.minDay, n));
              }}
            />
          </div>
        </div>
      ) : (
        <div className="flex min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5">
          <div className="inline-flex h-9 shrink-0 items-center rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
            Today
          </div>
          <MinusPositiveToggle
            value={offsetDynamic.direction}
            onChange={(direction) =>
              emitOffset(offsetDynamic.offset, direction, offsetDynamic.unit)
            }
            compact
            className="h-9 shrink-0"
          />
          <NumberInputAnimated
            min={0}
            step={1}
            value={offsetDynamic.offset}
            onChange={(next) =>
              emitOffset(Number(next ?? 0), offsetDynamic.direction, offsetDynamic.unit)
            }
            className="h-9 w-20 shrink-0"
            digitMinCh={2}
            digitMaxCh={4}
            digitMotion={{ duration: 0.12, y: 6 }}
          />
          <div className="w-[6.75rem] shrink-0">
            <Select
              options={[
                { id: 'days', value: 'days', label: 'Days' },
                { id: 'months', value: 'months', label: 'Months' },
              ]}
              value={offsetDynamic.unit}
              onValueChange={(unit) => {
                if (unit === 'days' || unit === 'months') {
                  emitOffset(offsetDynamic.offset, offsetDynamic.direction, unit);
                }
              }}
              allowClear={false}
              enableSearch={false}
              placeholder="Unit…"
              config={{ name: `dyn-offset-unit-${id}`, label: '' }}
              size="md"
              className="!h-9 rounded-xl"
            />
          </div>
        </div>
      )}

      <div className="text-[11px] text-slate-600 dark:text-slate-300">
        Preview: {previewLabel || 'Today'}
        {parsed.kind === 'offset' && previewDate ? ` (${previewDate})` : ''}
      </div>
    </div>
  );
}
