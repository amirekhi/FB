/**
 * Shared visual tokens for `/ai/builder` — soft modern studio chrome.
 * Generous roundness, quiet surfaces, no violet glow stacks.
 */

/** Full composer / studio panel shell (agents, Maya, response frames). */
export const AI_BUILDER_COMPOSER_SHELL =
  'relative overflow-hidden rounded-[1.75rem] border border-slate-200/70 bg-gradient-to-b from-white via-white to-slate-50/80 shadow-[0_18px_40px_-28px_rgba(15,23,42,0.35)] dark:border-white/[0.08] dark:from-[#17131f] dark:via-[#14101c] dark:to-[#121018] dark:shadow-[0_20px_48px_-30px_rgba(0,0,0,0.75)]';

export const AI_BUILDER_COMPOSER_SHELL_COMPACT =
  'relative overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_12px_28px_-22px_rgba(15,23,42,0.28)] dark:border-white/[0.08] dark:bg-[#14101c]';

/** Soft ink rail — marks the active work surface. */
export const AI_BUILDER_COMPOSER_RAIL =
  'pointer-events-none absolute start-0 w-[3px] rounded-full bg-gradient-to-b from-slate-400/70 via-slate-300/50 to-teal-400/40 opacity-80 dark:from-white/35 dark:via-white/20 dark:to-teal-400/35 dark:opacity-70';

export const AI_BUILDER_COMPOSER_TOP_LINE =
  'pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-slate-300/50 to-transparent dark:via-white/15';

/** Soft ambient wash — quiet, not purple. */
export const AI_BUILDER_COMPOSER_GLOW =
  'pointer-events-none absolute -end-12 top-0 h-36 w-36 rounded-full bg-teal-400/8 blur-3xl dark:bg-teal-400/6';

/** Ask Maya — aurora violet → amber (mood-board brand, not cyan). */
export const AI_BUILDER_MAYA_RAIL =
  'pointer-events-none absolute inset-y-4 start-0 w-[3px] rounded-full bg-gradient-to-b from-violet-500/75 via-violet-400/50 to-orange-400/45 opacity-80 dark:from-violet-400/70 dark:via-violet-500/45 dark:to-orange-400/40 dark:opacity-75';

export const AI_BUILDER_MAYA_TOP_LINE =
  'pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/40 to-transparent dark:via-violet-300/30';

export const AI_BUILDER_MAYA_GLOW =
  'pointer-events-none absolute -end-12 top-0 h-36 w-36 rounded-full bg-violet-400/10 blur-3xl dark:bg-violet-400/12';

/** Mode switcher — soft pill tray. */
export const AI_BUILDER_MODE_TRAY =
  'relative z-10 flex min-w-0 flex-col gap-2 sm:gap-3';

export const AI_BUILDER_MODE_TABLIST =
  'flex h-auto w-full min-w-0 flex-nowrap items-stretch gap-1 overflow-x-auto overscroll-x-contain touch-pan-x rounded-2xl border border-slate-200/70 bg-slate-100/80 p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] sm:gap-1.5 sm:overflow-x-visible sm:rounded-[1.5rem] sm:p-1.5 sm:[&>*]:min-w-0 sm:[&>*]:flex-1 sm:[&>*]:shrink dark:border-white/[0.08] dark:bg-white/[0.04] dark:shadow-none [scrollbar-width:thin] [scrollbar-color:rgb(148_163_184_/_0.45)_transparent] sm:[scrollbar-width:none] sm:[-ms-overflow-style:none] sm:[&::-webkit-scrollbar]:hidden [&>*]:shrink-0';

/** Nested surfaces inside a composer. */
export const AI_BUILDER_INNER_CARD =
  'rounded-2xl border border-slate-200/70 bg-white/90 shadow-[0_8px_24px_-20px_rgba(15,23,42,0.35)] dark:border-white/[0.08] dark:bg-white/[0.03] dark:shadow-none';

/** Response / result surface. */
export const AI_BUILDER_RESPONSE_CARD =
  'rounded-[1.75rem] border border-slate-200/70 bg-white p-5 shadow-[0_14px_32px_-26px_rgba(15,23,42,0.3)] sm:p-6 dark:border-white/[0.08] dark:bg-[#14101c] dark:shadow-none';

/** Agent picker — soft inset tray. */
export const AI_BUILDER_AGENT_PICKER_TRAY =
  'relative overflow-hidden rounded-2xl border border-slate-200/70 bg-slate-50/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:border-white/[0.08] dark:bg-white/[0.04] dark:shadow-none';

export const AI_BUILDER_SECTION_DIVIDER =
  'border-b border-slate-200/60 dark:border-white/[0.07]';

export const AI_BUILDER_PAGE_SKELETON_SHELL =
  'relative overflow-hidden rounded-[1.75rem] border border-slate-200/70 bg-white p-6 shadow-[0_14px_32px_-26px_rgba(15,23,42,0.28)] dark:border-white/[0.08] dark:bg-[#14101c] dark:shadow-none md:p-7';

/** Footer / action dock inside the composer. */
export const AI_BUILDER_ACTION_DOCK =
  'w-full min-w-0 rounded-2xl border border-slate-200/70 bg-slate-50/90 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] backdrop-blur-sm dark:border-white/[0.08] dark:bg-white/[0.04] dark:shadow-none @md:rounded-[1.35rem] @md:p-3.5';

/** Shared footer control height — matches PromptPreviewSheet trigger. */
export const AI_BUILDER_FOOTER_CONTROL_H = 'h-10 min-h-10';

/** Circular icon controls in the action dock (stop, preview, search settings). */
export const AI_BUILDER_FOOTER_ICON_BTN =
  'h-10 w-10 shrink-0 rounded-full border border-slate-200/80 bg-white/90 p-0 shadow-none hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]';

/** Primary / generating pill in the action dock. */
export const AI_BUILDER_FOOTER_PRIMARY_BTN =
  'h-10 min-h-10 min-w-0 rounded-full px-4 shadow-none transition hover:opacity-95 active:scale-[0.98]';

/** Lightweight AI summary card (AiResponseSummary). */
export const AI_SUMMARY_SHELL =
  'relative overflow-hidden rounded-[1.75rem] border border-slate-200/70 bg-slate-50/90 shadow-[0_14px_32px_-26px_rgba(15,23,42,0.28)] dark:border-white/[0.08] dark:bg-[#15121a] dark:shadow-none';

export const AI_SUMMARY_INNER_CARD =
  'rounded-2xl border border-slate-200/70 bg-white p-3 shadow-none dark:border-white/[0.08] dark:bg-[#18141f] md:p-4';

export const AI_SUMMARY_TITLE =
  'text-sm font-semibold leading-snug tracking-wide text-slate-900 dark:text-slate-50';

export const AI_SUMMARY_SUBTITLE =
  'text-xs leading-snug text-slate-600 dark:text-slate-400';

export const AI_SUMMARY_ICON_WELL =
  'flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 ring-1 ring-slate-200/80 shadow-none dark:bg-white/10 dark:text-slate-100 dark:ring-white/14';

export const AI_SUMMARY_RUN_BUTTON =
  'inline-flex shrink-0 items-center gap-2 rounded-full bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-none transition hover:bg-slate-800 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/35 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white';
