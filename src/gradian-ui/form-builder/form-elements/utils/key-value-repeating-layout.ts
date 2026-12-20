import {
  FORM_FIELD_ADD_BUTTON,
  FORM_FIELD_EMPTY_WELL,
  FORM_FIELD_LIST_SHELL,
  FORM_FIELD_PANEL,
  FORM_FIELD_PANEL_FOOTER,
  FORM_FIELD_PANEL_HEADER,
} from '@/gradian-ui/form-builder/utils/form-chrome-styles';

/** Grid column count for {@link KeyValueInput} repeating / checklist instance rows. */
export const KEY_VALUE_REPEATING_GRID_COLUMNS = 4;

export type KeyValueRepeatingColSpan = 1 | 2 | 3 | 4;

export type KeyValueRepeatingRowColSpanInput = {
  componentType?: string;
  colSpan?: number;
  fieldConfig?: { colSpan?: number };
};

export function normalizeKeyValueRepeatingComponentType(componentType?: string): string {
  return (componentType || 'text').trim().toLowerCase().replace(/_/g, '-');
}

/** Resolve column span for a repeating checklist row (explicit config wins; default 1). */
export function resolveKeyValueRepeatingFieldColSpan(
  row: KeyValueRepeatingRowColSpanInput | undefined,
): KeyValueRepeatingColSpan {
  const raw = row?.fieldConfig?.colSpan ?? row?.colSpan;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.min(4, Math.max(1, Math.round(raw))) as KeyValueRepeatingColSpan;
  }
  return 1;
}

/** @deprecated Use {@link resolveKeyValueRepeatingFieldColSpan} with the full row. */
export function getKeyValueRepeatingFieldColSpan(componentType?: string): KeyValueRepeatingColSpan {
  void componentType;
  return 1;
}

export const KEY_VALUE_REPEATING_FIELDS_GRID_CLASS =
  'grid w-full min-w-0 grid-cols-1 gap-x-4 gap-y-3 @sm:grid-cols-2 @lg:grid-cols-3 @2xl:grid-cols-4';

/** Must wrap {@link KEY_VALUE_REPEATING_FIELDS_GRID_CLASS} — container queries cannot target the same element. */
export const KEY_VALUE_REPEATING_FIELDS_CONTAINER_CLASS = '@container w-full min-w-0';

export function getKeyValueRepeatingFieldColSpanClass(
  rowOrColSpan: KeyValueRepeatingRowColSpanInput | KeyValueRepeatingColSpan | undefined,
): string {
  const colSpan =
    typeof rowOrColSpan === 'number'
      ? (Math.min(4, Math.max(1, Math.round(rowOrColSpan))) as KeyValueRepeatingColSpan)
      : resolveKeyValueRepeatingFieldColSpan(rowOrColSpan);

  if (colSpan === 1) return 'col-span-1';
  if (colSpan === 2) return 'col-span-1 @sm:col-span-2';
  if (colSpan === 3) return 'col-span-1 @sm:col-span-2 @lg:col-span-3';
  return 'col-span-1 @sm:col-span-2 @lg:col-span-3 @2xl:col-span-4';
}

/** Full-width add button for key-value footers — quiet aurora tray. */
export const KEY_VALUE_INPUT_ADD_BUTTON_CLASS = FORM_FIELD_ADD_BUTTON;

/** Outer list canvas — quiet ink tray. */
export const KEY_VALUE_REPEATING_LIST_SHELL_CLASS = FORM_FIELD_LIST_SHELL;

export const KEY_VALUE_REPEATING_LIST_SHELL_ERROR_CLASS =
  'border-red-300/70 ring-1 ring-red-200/40 dark:border-red-900/50 dark:ring-red-950/30';

/** Repeating instance card — lifts off list shell. */
export const KEY_VALUE_REPEATING_INSTANCE_CARD_CLASS =
  'overflow-hidden rounded-2xl border border-slate-200/75 bg-white shadow-none transition-[border-color,background-color] dark:border-white/[0.08] dark:bg-[#18141f]';

export const KEY_VALUE_REPEATING_INSTANCE_CARD_ERROR_CLASS =
  'border-red-300/80 ring-1 ring-red-200/50 dark:border-red-900/55 dark:ring-red-950/35';

export const KEY_VALUE_REPEATING_INSTANCE_CARD_DRAGGING_CLASS =
  'relative z-10 shadow-none ring-1 ring-violet-300/50 dark:ring-violet-400/30';

/** Card header — compact quiet strip. */
export const KEY_VALUE_REPEATING_INSTANCE_HEADER_CLASS =
  'flex items-center gap-2 border-b border-slate-100/90 bg-transparent px-3 py-1.5 dark:border-white/[0.06]';

/** Card body — clean readable surface. */
export const KEY_VALUE_REPEATING_INSTANCE_BODY_CLASS =
  'w-full min-w-0 px-4 py-3.5 dark:bg-transparent';

export const KEY_VALUE_REPEATING_INDEX_BADGE_CLASS =
  'inline-flex h-5 min-w-[1.25rem] shrink-0 items-center justify-center rounded-md bg-slate-100 px-1 text-[10px] font-medium tabular-nums text-slate-600 dark:bg-white/[0.06] dark:text-slate-300';

export const KEY_VALUE_REPEATING_EMPTY_STATE_CLASS = FORM_FIELD_EMPTY_WELL;

/** Shared panel shell for {@link KeyValueInput} table modes (free / design). */
export const KEY_VALUE_INPUT_PANEL_CLASS = FORM_FIELD_PANEL;

export const KEY_VALUE_INPUT_PANEL_ERROR_CLASS = KEY_VALUE_REPEATING_LIST_SHELL_ERROR_CLASS;

export const KEY_VALUE_INPUT_PANEL_LOCKED_CLASS = 'opacity-75';

export const KEY_VALUE_INPUT_TABLE_HEADER_CLASS = FORM_FIELD_PANEL_HEADER;

/** Design-mode panel — same quiet panel language. */
export const KEY_VALUE_INPUT_DESIGN_PANEL_CLASS = FORM_FIELD_PANEL;

export const KEY_VALUE_INPUT_DESIGN_TABLE_HEADER_CLASS = FORM_FIELD_PANEL_HEADER;

export const KEY_VALUE_INPUT_DESIGN_FOOTER_CLASS = FORM_FIELD_PANEL_FOOTER;

export const KEY_VALUE_INPUT_DESIGN_ADD_BUTTON_CLASS = KEY_VALUE_INPUT_ADD_BUTTON_CLASS;

export const KEY_VALUE_INPUT_DESIGN_EMPTY_STATE_CLASS = FORM_FIELD_EMPTY_WELL;

export const KEY_VALUE_INPUT_ROW_CLASS =
  'transition-colors hover:bg-slate-50/90 dark:hover:bg-white/[0.03]';

export const KEY_VALUE_INPUT_ROW_INACTIVE_CLASS =
  'opacity-50 bg-slate-50/60 dark:bg-white/[0.02]';

export const KEY_VALUE_INPUT_ROW_DIVIDER_CLASS =
  'divide-y divide-slate-200/70 dark:divide-white/[0.06]';

export const KEY_VALUE_INPUT_ROW_DRAGGING_CLASS =
  'relative z-10 bg-white shadow-none ring-1 ring-inset ring-violet-300/45 dark:bg-[#1a1622] dark:ring-violet-400/30';

export const KEY_VALUE_INPUT_FOOTER_CLASS = FORM_FIELD_PANEL_FOOTER;

/** Data-entry / view field grid canvas (legacy list shell — prefer {@link KEY_VALUE_INPUT_FIELD_CARD_CLASS}). */
export const KEY_VALUE_INPUT_DATA_SHELL_CLASS = KEY_VALUE_REPEATING_LIST_SHELL_CLASS;

/** Unified card wrapping all fields in non-repeating data-entry / view mode. */
export const KEY_VALUE_INPUT_FIELD_CARD_CLASS = FORM_FIELD_PANEL;

export const KEY_VALUE_INPUT_FIELD_CARD_BODY_CLASS = KEY_VALUE_REPEATING_INSTANCE_BODY_CLASS;

/** Plain field cell inside the unified data-entry / view card (no per-field border). */
export const KEY_VALUE_INPUT_FIELD_CELL_CLASS =
  'flex h-full min-w-0 w-full flex-col gap-1.5 [&>*:last-child]:mt-auto';

export const KEY_VALUE_INPUT_EMPTY_STATE_CLASS = KEY_VALUE_REPEATING_EMPTY_STATE_CLASS;

/** Read-only checklist instances on detail/info cards — fixed width, no flex-grow on last row. */
export const KEY_VALUE_CHECKLIST_DISPLAY_CARDS_ROW_CLASS =
  'flex w-full min-w-0 max-w-full flex-row flex-wrap content-start gap-3';

export const KEY_VALUE_CHECKLIST_DISPLAY_CARD_CLASS =
  'w-full max-w-full shrink-0 grow-0 overflow-hidden rounded-2xl border border-slate-200/75 bg-white shadow-none sm:w-[288px] sm:max-w-[288px] dark:border-white/[0.08] dark:bg-[#18141f]';

export const KEY_VALUE_CHECKLIST_DISPLAY_CARD_BODY_CLASS = 'px-4 py-3.5';

export const KEY_VALUE_CHECKLIST_DISPLAY_INDEX_BADGE_CLASS =
  'mb-2.5 inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 px-1.5 text-[11px] font-semibold tabular-nums text-slate-600 dark:bg-white/[0.06] dark:text-slate-200';
