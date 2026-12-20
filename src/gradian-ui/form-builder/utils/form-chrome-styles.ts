/**
 * Quiet form chrome for FormModal / wizard / sections / fields.
 * Dark surfaces follow the neutral charcoal stack (`#111113` / `#161618` / `#1a1a1d`).
 */

/** Section / system-section card shell — AppList radius (`1.75rem`). */
export const FORM_SECTION_SHELL =
  'overflow-hidden rounded-[1.75rem] border border-slate-200/75 bg-white shadow-none dark:border-white/[0.08] dark:bg-[#1a1a1d]';

export const FORM_SECTION_SHELL_MINIMAL =
  'border-0 shadow-none bg-transparent dark:bg-transparent';

export const FORM_SECTION_SHELL_CARD =
  'shadow-sm dark:border-white/[0.1]';

/**
 * Collapsible section header band.
 * Cards often use `overflow-visible` (dropdowns), so the header must carry the
 * shell radius itself — otherwise hover fill paints square corners.
 */
export const FORM_SECTION_HEADER =
  'rounded-t-[1.75rem] bg-slate-50/80 transition-colors dark:bg-white/[0.035]';

/** Collapsed header fills the card — round all corners to match the shell. */
export const FORM_SECTION_HEADER_COLLAPSED = 'rounded-[1.75rem]';

export const FORM_SECTION_HEADER_INTERACTIVE =
  'cursor-pointer hover:bg-slate-100/90 dark:hover:bg-white/[0.06]';

/** Section title typography. */
export const FORM_SECTION_TITLE =
  'min-w-0 text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50';

export const FORM_SECTION_DESCRIPTION =
  'mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400';

/** Count / meta chip on section titles. */
export const FORM_SECTION_COUNT_CHIP =
  'inline-flex items-center justify-center rounded-lg border border-slate-200/80 bg-white px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-600 shadow-none dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300';

/** Empty / dashed wells inside sections. */
export const FORM_SECTION_EMPTY_WELL =
  'rounded-2xl border border-dashed border-slate-200/80 bg-slate-50/60 text-slate-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-400';

/** Wizard outer tray (stepper + step body). */
export const FORM_WIZARD_SHELL =
  'flex w-full min-w-0 flex-col items-stretch rounded-[1.75rem] border border-slate-200/75 bg-slate-50/95 px-3 py-4 shadow-none md:px-5 md:py-5 dark:border-white/[0.08] dark:bg-[#161618]';

/** Sticky action bar above the form body — tight under dialog header, even gap below. */
export const FORM_STICKY_ACTIONS_BAR =
  'sticky top-0 z-40 mb-2 space-y-2 rounded-[1.75rem] border border-slate-200/75 bg-white/95 px-2 py-1.5 backdrop-blur-sm transition-[border-radius,box-shadow] sm:px-2.5 sm:py-2 dark:border-white/[0.08] dark:bg-[#161618]/96';

export const FORM_STICKY_ACTIONS_BAR_COMPACT =
  'sticky top-0 z-40 mb-2 flex flex-wrap items-center justify-end gap-1.5 rounded-[1.75rem] border border-slate-200/75 bg-white/95 px-2 py-1.5 backdrop-blur-sm transition-[border-radius,box-shadow] sm:gap-2 sm:px-2.5 sm:py-2 dark:border-white/[0.08] dark:bg-[#161618]/96';

/** Applied when the sticky actions bar is pinned to the scroll top. */
export const FORM_STICKY_ACTIONS_BAR_STUCK =
  'rounded-t-none border-t-transparent shadow-[0_10px_18px_-14px_rgba(15,23,42,0.45)] dark:shadow-[0_10px_18px_-14px_rgba(0,0,0,0.7)]';

/** Wizard progress track / fill — aurora violet → amber. */
export const FORM_WIZARD_PROGRESS_TRACK =
  'mb-2 h-0.5 w-full overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/[0.08]';

export const FORM_WIZARD_PROGRESS_FILL =
  'h-full rounded-full bg-gradient-to-r from-violet-600 via-violet-400 to-orange-400 transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] dark:from-violet-500 dark:via-fuchsia-400/90 dark:to-orange-400/90';

/**
 * Active wizard step pill — AppList shell + aurora wash.
 * Shadows are downward-only: overflow-x scrollports clip any upward blur.
 * Icon watermark lives in WizardStepper.
 */
export const FORM_WIZARD_STEP_ACTIVE =
  'border border-slate-300/80 bg-gradient-to-br from-white via-white to-violet-50/80 shadow-[0_8px_18px_-12px_rgba(124,58,237,0.45)] dark:border-white/[0.12] dark:from-[#1c1824] dark:via-[#18141f] dark:to-[#1c1520] dark:shadow-none';

export const FORM_WIZARD_STEP_IDLE =
  'border border-transparent hover:border-slate-200/90 hover:bg-gradient-to-br hover:from-white/90 hover:via-violet-50/35 hover:to-orange-50/25 hover:shadow-[0_6px_14px_-12px_rgba(15,23,42,0.18)] dark:hover:border-white/10 dark:hover:from-white/[0.04] dark:hover:via-violet-500/10 dark:hover:to-orange-400/5 dark:hover:shadow-none';

/** Form modal scroll body padding — tight under header; sticky toolbox pins at scroll top. */
export const FORM_MODAL_BODY =
  'relative min-w-0 pt-1 pb-6 md:pt-1.5 md:pb-8';

/**
 * Modal / FormModal dialog header band — quieter than a solid divider strip.
 * Applied on DialogHeader in {@link Modal}.
 */
export const FORM_MODAL_HEADER =
  '!mb-0 !me-0 !space-y-0 h-auto w-full min-w-0 shrink-0 border-b border-slate-200/70 bg-transparent ps-3 pt-0.5 pb-2 sm:ps-5 dark:border-white/[0.07]';

export const FORM_MODAL_HEADER_TITLE =
  // Title sits in the text column beside `headerIcon` — keep it a clean text block.
  'block w-full min-w-0 overflow-visible text-start text-sm font-semibold tracking-tight text-slate-900 wrap-break-word dark:text-slate-50 sm:text-lg';

export const FORM_MODAL_HEADER_DESCRIPTION =
  // Keep for a11y on mobile; hide visually so the form header stays compact.
  'max-sm:sr-only block! line-clamp-2 text-start text-sm leading-relaxed text-slate-500 dark:text-slate-400';

/** Aurora icon well — violet→amber wash (shared with page heroes). */
export const FORM_MODAL_HEADER_ICON_WELL =
  'relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-violet-100 via-fuchsia-50 to-orange-50 text-violet-700 ring-1 ring-violet-200/70 shadow-[0_0_14px_-10px_rgba(139,92,246,0.55)] dark:from-violet-500/30 dark:via-violet-500/12 dark:to-orange-400/20 dark:text-violet-100 dark:ring-white/14 dark:shadow-none sm:h-9 sm:w-9 [&_svg]:relative [&_svg]:z-[1] [&_svg]:block [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0';

/** Inline form submit overlay — frost the modal body; logo is the only luminous mark. */
export const FORM_SUBMIT_OVERLAY =
  'absolute inset-0 z-50 flex cursor-wait items-center justify-center rounded-[1.75rem] bg-white/72 backdrop-blur-md dark:bg-[#0c0c0e]/78';

/** @deprecated Prefer FORM_SUBMIT_OVERLAY_STAGE — kept for any legacy imports. */
export const FORM_SUBMIT_OVERLAY_CARD =
  'flex flex-col items-center gap-4 rounded-[1.75rem] border border-slate-200/50 bg-white/90 px-7 py-6 shadow-none dark:border-white/[0.07] dark:bg-[#111113]/95';

/** Floating submit stage (no heavy card chrome). */
export const FORM_SUBMIT_OVERLAY_STAGE =
  'flex flex-col items-center gap-5 px-4 py-2 text-center';

/** Repeating item / nested field card. */
export const FORM_NESTED_ITEM_CARD =
  'rounded-2xl border border-slate-200/70 bg-white shadow-none dark:border-white/[0.07] dark:bg-[#161618]';

/** Shared list / key-value field trays (ListInput, KeyValueInput). */
export const FORM_FIELD_LIST_SHELL =
  'space-y-3 rounded-[1.75rem] border border-slate-200/75 bg-slate-50/80 p-3 shadow-none dark:border-white/[0.08] dark:bg-[#161618]';

export const FORM_FIELD_PANEL =
  'overflow-hidden rounded-[1.75rem] border border-slate-200/75 bg-white shadow-none dark:border-white/[0.08] dark:bg-[#1a1a1d]';

export const FORM_FIELD_PANEL_HEADER =
  'gap-3 border-b border-slate-200/70 bg-slate-50/90 px-4 py-2.5 text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:border-white/[0.06] dark:bg-white/[0.03] dark:text-slate-400';

export const FORM_FIELD_PANEL_FOOTER =
  'border-t border-slate-200/70 bg-slate-50/80 px-3 py-3 dark:border-white/[0.06] dark:bg-white/[0.02]';

export const FORM_FIELD_EMPTY_WELL =
  'rounded-2xl border border-dashed border-slate-300/70 bg-slate-50/60 px-3 py-3 text-center text-xs text-muted-foreground dark:border-white/10 dark:bg-white/[0.02]';

export const FORM_FIELD_ADD_BUTTON =
  '!h-10 !rounded-[1.25rem] !border-slate-300/80 !bg-white !py-0 !text-slate-700 shadow-none hover:!border-violet-300/50 hover:!bg-slate-50 hover:!text-slate-900 dark:!border-white/10 dark:!bg-[#111113] dark:!text-slate-200 dark:hover:!border-violet-400/30 dark:hover:!bg-[#222226] dark:hover:!text-slate-50';
