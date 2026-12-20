'use client';

import React, { useMemo } from 'react';
import type { DropdownProps } from 'react-day-picker';
import { Select } from './Select';
import { cn } from '@/gradian-ui/shared/utils';

export type CalendarCaptionDropdownProps = DropdownProps;

/** Map react-day-picker dropdown options to form Select options (labels come from DayPicker formatters + dateLib). */
function buildSelectOptions(options: DropdownProps['options']) {
  return (options ?? []).map((opt) => ({
    id: String(opt.value),
    label: opt.label,
    disabled: opt.disabled,
  }));
}

/**
 * Month/year caption control for react-day-picker.
 * Uses the shared form Select (Radix) instead of native &lt;select&gt; so option lists
 * stay readable in dark mode inside dialogs and drawers.
 */
export function CalendarCaptionDropdown({
  options,
  value,
  onChange,
  disabled,
  className,
  'aria-label': ariaLabel,
}: CalendarCaptionDropdownProps) {
  const selectOptions = useMemo(() => buildSelectOptions(options), [options]);

  const stringValue =
    value !== undefined && value !== null && value !== '' ? String(value) : undefined;

  return (
    <div className={cn('min-w-[4rem] max-w-[7.5rem] shrink-0', className)}>
      <Select
        config={{ name: 'calendar-caption', label: '' }}
        value={stringValue}
        onValueChange={(next) => {
          if (next == null || next === '') return;
          onChange?.({
            target: { value: next },
          } as React.ChangeEvent<HTMLSelectElement>);
        }}
        options={selectOptions}
        disabled={disabled}
        enableSearch={false}
        enableGrouping={false}
        sortAtoZ={false}
        allowClear={false}
        size="sm"
        className="min-h-7 text-xs !rounded-full"
        aria-label={ariaLabel}
      />
    </div>
  );
}

CalendarCaptionDropdown.displayName = 'CalendarCaptionDropdown';
