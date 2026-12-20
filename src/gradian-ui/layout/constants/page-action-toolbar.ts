/**
 * Shared sizing for the main-layout PageActionButtons strip and matching controls
 * (e.g. sidebar search). Matches `Button` `variant="square"` (`h-10 min-h-10`).
 */
export const PAGE_ACTION_TOOLBAR_CONTROL_HEIGHT = 'h-10 min-h-10';

/**
 * Square controls on the app header — quiet aurora tray.
 * Avoid `!bg-*` here: Tailwind v4 `dark:` uses `:where()`, so important light
 * fills can permanently beat dark fills and the mode toggle looks stuck on light.
 */
export const HEADER_SQUARE_SURFACE_CLASS =
  'border-transparent bg-white/90 text-slate-700 shadow-none ring-1 ring-slate-200/70 hover:bg-white hover:text-slate-900 ' +
  'dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-200 dark:ring-white/[0.08] dark:shadow-none ' +
  'dark:hover:border-white/14 dark:hover:bg-white/[0.1] dark:hover:text-slate-50';

/**
 * Button `variant="square"` locks `h-10 w-10` (compound variant). Height matches
 * `AppSearchCommand` (`h-8` below `md`, `h-9` at `md+`). Do **not** force `md:w-*`
 * here — the search trigger needs `md:w-auto` for the desktop pill.
 */
export const HEADER_SQUARE_RESPONSIVE_SIZE_CLASS =
  'max-md:h-8! max-md:min-h-8! max-md:w-8! max-md:min-w-8! max-md:[&_svg]:h-3.5! max-md:[&_svg]:w-3.5! ' +
  'md:h-9! md:min-h-9!';

/** Surface + size for circular header tools (notifications, theme, maximize, …). */
export const HEADER_SQUARE_BUTTON_CLASS =
  `${HEADER_SQUARE_SURFACE_CLASS} ${HEADER_SQUARE_RESPONSIVE_SIZE_CLASS} md:w-9! md:min-w-9!`;

/** Vertical padding on the sticky PageActionButtons row in `main-layout.tsx`. */
export const PAGE_ACTION_TOOLBAR_ROW_PY = 'py-1.5';

/** Approx. PageActionButtons row height: h-10 (2.5rem) + py-1.5×2 (0.75rem). */
export const PAGE_ACTION_TOOLBAR_ROW_HEIGHT_REM = 3.25;

/**
 * Approx. app header height for toast offset.
 * Mobile is a single compact row (~2.75rem); desktop/sm chrome is taller.
 */
export const APP_HEADER_HEIGHT_REM = 3;

/** Gap between app chrome and toast on mobile. */
export const MOBILE_TOAST_BELOW_CHROME_GAP_REM = 0.5;

/**
 * Approx. mobile FooterBar height (icon row + padding), excluding safe-area inset.
 * Keep in sync with `FooterBar` / `FooterBarItemLink` spacing.
 */
export const APP_MOBILE_FOOTER_BAR_HEIGHT_REM = 3.5;

/**
 * CSS custom property read by `Toaster` for mobile top offset.
 * Set on `documentElement` from main layout based on visible chrome.
 */
export const APP_TOAST_OFFSET_TOP_VAR = '--app-toast-offset-top';

/**
 * CSS custom property read by Sileo/Sonner for mobile bottom offset (above FooterBar).
 * Set on `documentElement` from main layout when the mobile footer is visible.
 */
export const APP_TOAST_OFFSET_BOTTOM_VAR = '--app-toast-offset-bottom';

export function resolveMobileToastOffsetTopRem(options: {
  headerVisible: boolean;
  actionButtonsVisible: boolean;
}): number {
  const header = options.headerVisible ? APP_HEADER_HEIGHT_REM : 0;
  const actions = options.actionButtonsVisible ? PAGE_ACTION_TOOLBAR_ROW_HEIGHT_REM : 0;
  const chrome = header + actions;
  if (chrome <= 0) return MOBILE_TOAST_BELOW_CHROME_GAP_REM;
  return chrome + MOBILE_TOAST_BELOW_CHROME_GAP_REM;
}

/** Rem above the viewport bottom before adding `env(safe-area-inset-bottom)`. */
export function resolveMobileToastOffsetBottomRem(footerVisible: boolean): number {
  if (!footerVisible) return MOBILE_TOAST_BELOW_CHROME_GAP_REM;
  // Docked edge-to-edge footer — no float margin under the bar.
  return APP_MOBILE_FOOTER_BAR_HEIGHT_REM + MOBILE_TOAST_BELOW_CHROME_GAP_REM;
}
