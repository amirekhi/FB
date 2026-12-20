import { cn } from '../../../shared/utils';
import {
  FORM_INPUT_BASE_CLASSES,
  FORM_TEXTAREA_BASE_CLASSES,
  FORM_SELECT_TRIGGER_BASE_CLASSES,
  FORM_FIELD_DISABLED_CLASSES,
} from '@/gradian-ui/shared/configs/ui-config';

export interface LabelStyleOptions {
  error?: boolean;
  required?: boolean;
  disabled?: boolean;
  /** Softer label (e.g. translation-locked fields edited via translation dialog). */
  muted?: boolean;
  className?: string;
}

/** Unified input styling (height, bg, border, disabled, focus) from ui-config. */
export const baseInputClasses = FORM_INPUT_BASE_CLASSES;

/** Unified textarea styling (same border/bg/disabled/focus as inputs). */
export const textareaBaseClasses = FORM_TEXTAREA_BASE_CLASSES;

/** Unified select/combobox trigger styling (same border/bg/disabled as inputs). */
export const selectTriggerBaseClasses = FORM_SELECT_TRIGGER_BASE_CLASSES;

/** Shared disabled state for form controls (Toggle, ToggleGroup). */
export const fieldDisabledClasses = FORM_FIELD_DISABLED_CLASSES;

const segmentedFieldTrackBaseClasses =
  'inline-flex flex-wrap items-center gap-1.5 min-h-10 w-full min-w-0 overflow-hidden p-1 direction-auto rounded-2xl border border-slate-300/90 bg-white text-slate-900 ring-offset-background transition-colors dark:border-white/10 dark:bg-[#111113] dark:text-slate-200';
/** Base track chrome without a fixed height (used when size overrides apply). */
export const segmentedFieldTrackBaseOnlyClasses = segmentedFieldTrackBaseClasses;

/** Segmented field track — matches ToggleGroup container (fixed h-10, inner p-1). */
export const segmentedFieldTrackClasses = cn(segmentedFieldTrackBaseClasses, 'h-10');

/** Multiselect picker track — grows vertically when selection chips wrap to multiple rows. */
export const segmentedFieldTrackWrappableClasses = cn(
  segmentedFieldTrackBaseClasses,
  'flex h-auto overflow-x-hidden',
);

export const segmentedFieldTrackDisabledClasses =
  'pointer-events-none cursor-not-allowed opacity-90 bg-slate-100 text-slate-800 border-slate-300/90 dark:bg-[#18141f] dark:text-slate-200 dark:border-white/10';

/** Chip inside picker track — vertically centered pill with comfortable height. */
export const segmentedFieldChipClasses =
  'inline-flex min-h-7 max-w-[min(100%,18rem)] min-w-0 overflow-hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium leading-none shadow-none';

/** Icon buttons aligned to picker chips inside a segmented track. */
export const segmentedFieldTrackActionClasses = 'h-7 w-7 shrink-0 p-0';

/** Borderless input inside a segmented track (empty picker / placeholder state). */
export const segmentedFieldTrackInputClasses = cn(
  // Match Select trigger placeholder size (`text-xs`), not body `FONT_SIZE_FOR_TEXTS`.
  'h-8 min-w-0 flex-1 border-0 bg-transparent px-2 text-xs leading-5 shadow-none outline-none ring-0 focus-visible:ring-0 focus-visible:ring-offset-0 cursor-pointer',
  'text-slate-900 placeholder:text-slate-400 dark:text-slate-200 dark:placeholder:text-slate-400 disabled:cursor-not-allowed disabled:opacity-90 disabled:placeholder:text-slate-500',
);

/**
 * Read-only translation fields: disabled background only; border, text, and focus stay like normal inputs.
 * Does not use the `disabled` attribute so values stay readable/submittable; pair with `readOnly`.
 */
export const translationLockedVisualClasses =
  'cursor-not-allowed bg-slate-100 dark:bg-[#18141f]';

/**
 * Read-only controls: block interaction without the muted disabled appearance.
 * Pair with `readOnly` + Radix/native `disabled` for non-editable selects.
 */
export const readOnlyControlVisualClasses =
  'disabled:!cursor-default disabled:!opacity-100 disabled:!bg-white disabled:!text-slate-900 dark:disabled:!bg-[#111113] dark:disabled:!text-slate-200';

export const getLabelClasses = ({
  error,
  required,
  disabled,
  muted,
  className,
}: LabelStyleOptions = {}) =>
  cn(
    'block w-full text-xs font-medium mb-2 transition-colors direction-auto leading-relaxed',
    error ? 'text-red-700 dark:text-red-400' : 'text-slate-700 dark:text-slate-300/95',
    disabled && 'text-slate-500 dark:text-slate-400 cursor-not-allowed opacity-90',
    muted && !error && !disabled && 'text-slate-500 dark:text-slate-400',
    required && 'after:content-["*"] after:ms-1 after:text-red-500 dark:after:text-red-400',
    className,
  );

export const errorTextClasses = 'mt-1 text-xs text-red-600 dark:text-red-400';

/** Compact footer / toolbar caption above a control (icon + short label). */
export const compactFieldLabelClasses =
  'block w-full text-xs font-medium leading-4 mb-1.5 text-slate-700 dark:text-slate-300 direction-auto';

export const compactFieldLabelInnerClasses =
  'inline-flex h-4 max-w-full items-center gap-1.5';

/** Schema field placeholder shown as helper text below the control (not inside the input). */
export const fieldPlaceholderCaptionClasses =
  'mt-1 text-xs font-normal leading-snug text-slate-400 dark:text-slate-500 opacity-90';

/** Error border/ring for text-like inputs — `!` beats `border-slate-300` (form `cn` does not twMerge). */
export const inputErrorBorderClasses =
  '!border-red-500 dark:!border-red-500 focus-visible:!border-red-500 dark:focus-visible:!border-red-500 focus-visible:!ring-red-300 dark:focus-visible:!ring-red-400 focus-within:!border-red-500 dark:focus-within:!border-red-500 focus-within:!ring-red-300 dark:focus-within:!ring-red-400';

/** Error border for select/picker trigger (uses focus: and data-[state=open]:) */
export const selectErrorBorderClasses =
  '!border-red-500 dark:!border-red-500 focus:!border-red-500 dark:focus:!border-red-500 focus:ring-red-300 dark:focus:ring-red-400 data-[state=open]:!border-red-500 dark:data-[state=open]:!border-red-500 data-[state=open]:ring-red-300 dark:data-[state=open]:ring-red-400';

