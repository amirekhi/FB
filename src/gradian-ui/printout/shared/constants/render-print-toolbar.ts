import { cn } from '@/lib/utils';

/** Shared height for `/render/print` and `/render/md` toolbar controls (matches form Select). */
export const RENDER_PRINT_TOOLBAR_CONTROL_HEIGHT = 'h-10';

/**
 * Print icon chrome: Export look in light (white + soft shadow),
 * ellipsis/square look in dark (filled slate, no shadow).
 */
export const RENDER_PRINT_ICON_SURFACE_CLASS = cn(
  'border border-slate-200 bg-white text-slate-700 shadow-sm',
  'hover:border-slate-300 hover:bg-slate-50 hover:shadow-md hover:text-slate-900',
  'dark:border-slate-700 dark:bg-slate-700 dark:text-slate-200 dark:shadow-none',
  'dark:hover:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-100',
);

/** Primary action button in the print header toolbar (Print, etc.). */
export const RENDER_PRINT_TOOLBAR_BTN_CLASS = cn(
  RENDER_PRINT_TOOLBAR_CONTROL_HEIGHT,
  'gap-2 rounded-xl px-4',
  RENDER_PRINT_ICON_SURFACE_CLASS,
);

/** Icon-only circular toolbar control (export / settings / share / theme / ellipsis). */
export const RENDER_PRINT_TOOLBAR_ICON_BTN_CLASS = cn(
  RENDER_PRINT_TOOLBAR_CONTROL_HEIGHT,
  'w-10 min-w-10 shrink-0 rounded-full p-0',
  RENDER_PRINT_ICON_SURFACE_CLASS,
);

/** Compact icon-only copy in the print document header (code / title / id) — no circle chrome. */
export const RENDER_PRINT_INLINE_COPY_BTN_CLASS = cn(
  'h-4 w-4 min-h-4 min-w-4 shrink-0 rounded-none border-0 bg-transparent p-0 shadow-none',
  'text-slate-400 opacity-80',
  'hover:border-0 hover:bg-transparent hover:text-slate-700 hover:opacity-100 hover:shadow-none',
  'dark:bg-transparent dark:text-slate-400 dark:hover:bg-transparent dark:hover:text-slate-200',
  'no-print focus:ring-0 focus-visible:ring-0 print:hidden',
);

/** @deprecated Prefer the Export dropdown in SchemaPrintExportMenu / MarkdownDocumentExportControls. */
export const RENDER_PRINT_TOOLBAR_EXPORT_SELECT_CLASS = cn(
  'w-[148px] shrink-0',
);

/**
 * @deprecated Language moved into the print header ellipsis menu
 * (`PrintPageHeaderToolbar`). Kept for any residual toolbar Select widths.
 */
export const RENDER_PRINT_TOOLBAR_LANGUAGE_SELECT_CLASS = cn(
  'w-[112px] shrink-0 sm:w-[148px]',
);
