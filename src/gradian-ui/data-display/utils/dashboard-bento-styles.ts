import { AURORA_TAB_STRIP_CLASS } from '@/gradian-ui/shared/constants/aurora-theme';

/**
 * Shared visual tokens for dashboard bento layout.
 * Dark stack matches app chrome: canvas `#09090b` → tray `#161618` → tile `#1a1a1d`.
 * Style-only — does not change chart data, layout spans, or interactions.
 */

/**
 * Soft tray behind KPI / chart grids — one step above page, hairline only.
 * Corner radius = tile radius (1.75rem) + pad so the outer arc matches the cards:
 *   p-2 (0.5rem) → 2.25rem; sm:p-5 (1.25rem) → 3rem.
 */
export const DASHBOARD_BENTO_TRAY_CLASS =
  'rounded-[2.25rem] border border-slate-200/70 bg-slate-100/90 p-2 shadow-none sm:rounded-[3rem] sm:p-5 dark:border-white/[0.06] dark:bg-[#161618]';

/** Ensure Tailwind emits `gap-5` for GridBuilder dynamic gap class. */
export const DASHBOARD_BENTO_CHART_GAP_CLASS = 'gap-5';

/** Toolbar strip on dashboard detail — flat row; actions use ghost styles. */
export const DASHBOARD_BENTO_TOOLBAR_CLASS =
  'flex flex-wrap items-center gap-1 sm:gap-2';

/**
 * Tab strip — aurora lives on the pill fill itself (no extra wash layer).
 * Use with `FormTabsList` `className`.
 */
export const DASHBOARD_BENTO_TABS_LIST_CLASS =
  `min-w-full max-w-full select-none touch-pan-x rounded-full border border-slate-200/80 p-1 shadow-none dark:border-white/[0.12] dark:shadow-[inset_0_1px_0_rgb(255_255_255_/0.05)] ${AURORA_TAB_STRIP_CLASS}`;

/** Active / idle tab chips inside {@link DASHBOARD_BENTO_TABS_LIST_CLASS}. */
export const DASHBOARD_BENTO_TABS_TRIGGER_CLASS =
  'min-h-0 shrink-0 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-medium text-slate-600 sm:px-3.5 data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-none data-[state=active]:ring-1 data-[state=active]:ring-slate-200/90 dark:text-slate-400 dark:data-[state=active]:bg-[#1a1a1d] dark:data-[state=active]:text-slate-50 dark:data-[state=active]:ring-white/12';

/**
 * Shared KPI / chart tile shell — hairline + raised fill; no hover translate (stable charts).
 * Quiet violet wash on light; charcoal tile in dark.
 * `before:` wash must share the same radius (overflow-visible tiles still look rounded).
 */
export const DASHBOARD_BENTO_TILE_CLASS =
  'relative overflow-hidden rounded-[1.75rem] border border-slate-200/70 bg-white shadow-none transition-[border-color,background-color,box-shadow] duration-200 ease-out hover:border-violet-300/40 hover:shadow-[0_8px_24px_-16px_rgba(139,92,246,0.18)] dark:border-white/[0.10] dark:bg-[#1a1a1d] dark:shadow-[0_0_0_1px_rgba(167,139,250,0.05)] dark:hover:border-violet-400/25 dark:hover:bg-[#222226] dark:hover:shadow-[0_0_0_1px_rgba(167,139,250,0.12),0_12px_28px_-18px_rgba(0,0,0,0.5)] motion-reduce:transition-none before:pointer-events-none before:absolute before:inset-0 before:rounded-[inherit] before:opacity-0 before:transition-opacity before:duration-200 hover:before:opacity-100 before:bg-[radial-gradient(70%_55%_at_0%_0%,rgba(139,92,246,0.07)_0%,transparent_55%),radial-gradient(50%_40%_at_100%_0%,rgba(251,146,60,0.05)_0%,transparent_50%)] dark:before:bg-[radial-gradient(70%_55%_at_0%_0%,rgba(139,92,246,0.12)_0%,transparent_55%),radial-gradient(50%_40%_at_100%_0%,rgba(251,146,60,0.07)_0%,transparent_50%)]';
/** Icon chip next to chart / KPI titles — flat wash (no gradient) so Lucide strokes stay crisp. */
export const DASHBOARD_BENTO_TILE_ICON_CLASS =
  'flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-violet-500/12 text-violet-700 dark:bg-violet-400/15 dark:text-violet-200 [&_svg]:stroke-[2] [&_svg]:overflow-visible';

/** Default corner radius for dashboard viewer tiles (1.75rem). */
export const DASHBOARD_BENTO_CARD_ROUNDNESS_PX = 28;

/**
 * Min height for KPI / trend cards — matches compact sparkline tile so value-only
 * cards align with series cards across rows. Peers in a row still stretch.
 */
export const DASHBOARD_BENTO_KPI_TILE_MIN_HEIGHT_CLASS = 'min-h-[9.5rem]';

/** KPI row: stretch peers to tallest card; floor height for value-only tiles */
export const DASHBOARD_BENTO_KPI_GRID_CLASS =
  'grid w-full grid-cols-1 @[48rem]:grid-cols-2 @[64rem]:grid-cols-3 @[80rem]:grid-cols-4 items-stretch gap-3.5 @[48rem]:gap-4 [&>*]:min-h-[9.5rem]';
