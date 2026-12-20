/**
 * Mood-board aurora — luminous violet → amber on charcoal glass.
 * Violet leads; amber is the warm tip. Shared by charts, heroes, auth, dashboard tiles.
 */

export const AURORA_VIOLET_DEEP = '#6D28D9';
export const AURORA_VIOLET_RICH = '#8B5CF6';
export const AURORA_VIOLET_GLOW = '#A78BFA';
export const AURORA_VIOLET_SOFT = '#C4B5FD';
export const AURORA_VIOLET_MIST = '#EDE9FE';

export const AURORA_AMBER_RICH = '#F59E0B';
export const AURORA_AMBER_GLOW = '#FB923C';
export const AURORA_AMBER_SOFT = '#FCD34D';

export const AURORA_CHARCOAL = '#09090b';
export const AURORA_CHARCOAL_ELEVATED = '#141416';
export const AURORA_CHARCOAL_TILE = '#1a1a1d';
export const AURORA_GLASS_BORDER = 'rgba(255,255,255,0.10)';

/** Signature continuum for primary series / CTA glows. */
export const AURORA_SERIES_GRADIENT = [AURORA_VIOLET_RICH, AURORA_AMBER_GLOW] as const;

/** Light page / tile wash — soft violet start, amber tip. */
export const AURORA_WASH_LIGHT =
  'radial-gradient(55% 48% at 12% 0%, rgba(139,92,246,0.16) 0%, transparent 58%), radial-gradient(45% 40% at 92% 8%, rgba(251,146,60,0.10) 0%, transparent 52%)';

/** Dark charcoal glass wash — luminous violet-led aurora. */
export const AURORA_WASH_DARK =
  'radial-gradient(65% 55% at 12% 8%, rgba(139,92,246,0.28) 0%, transparent 56%), radial-gradient(50% 42% at 92% 14%, rgba(251,146,60,0.14) 0%, transparent 52%)';

/**
 * InsightHero + sidebar brand night band — charcoal stack + violet→amber aurora.
 * Theme-invariant: use these exact shades in both light and dark app chrome.
 */
export const AURORA_NIGHT_BAND_BG = '#0e0e10';
export const AURORA_NIGHT_BAND_BORDER = 'rgba(255,255,255,0.10)';

/** Richer light-mode-readable aurora (violet bloom + amber tip + soft floor glow). */
export const AURORA_HERO_SHELL_DARK =
  'radial-gradient(78% 68% at 6% -4%, rgba(167,139,250,0.48) 0%, transparent 58%), radial-gradient(58% 52% at 96% 6%, rgba(251,146,60,0.28) 0%, transparent 54%), radial-gradient(48% 42% at 48% 110%, rgba(124,58,237,0.18) 0%, transparent 58%), linear-gradient(165deg,#09090b 0%,#111113 48%,#18181b 100%)';

/** Compact pill fill — same aurora family for selected sidebar routes. */
export const AURORA_NIGHT_BAND_ACTIVE_FILL =
  'bg-[radial-gradient(140%_160%_at_-10%_-20%,rgba(167,139,250,0.55)_0%,transparent_52%),radial-gradient(120%_140%_at_110%_120%,rgba(251,146,60,0.28)_0%,transparent_48%),linear-gradient(165deg,#0e0e10_0%,#141416_55%,#1a1a1d_100%)]';

/**
 * Segmented tab strip — aurora painted on the tray itself (no wrapper / ::before layer).
 * Light: soft violet→amber wash on slate. Dark: charcoal glass + luminous blooms.
 */
export const AURORA_TAB_STRIP_CLASS =
  'bg-[radial-gradient(130%_180%_at_6%_-50%,rgba(139,92,246,0.20)_0%,transparent_56%),radial-gradient(110%_160%_at_94%_130%,rgba(251,146,60,0.12)_0%,transparent_52%),linear-gradient(180deg,#f1f5f9_0%,#e8eef7_100%)] dark:bg-[radial-gradient(140%_190%_at_-6%_-45%,rgba(167,139,250,0.40)_0%,transparent_54%),radial-gradient(120%_170%_at_108%_135%,rgba(251,146,60,0.20)_0%,transparent_50%),linear-gradient(165deg,#121214_0%,#161618_52%,#1a1a1d_100%)]';

/** Tailwind shell for InsightHero / sidebar brand (no light-mode invert). */
export const AURORA_NIGHT_BAND_SHELL_CLASS =
  'relative overflow-hidden rounded-[1.75rem] border border-white/[0.12] bg-[#0e0e10] text-white shadow-none';

/**
 * Tailwind `before:` wash matching {@link AURORA_HERO_SHELL_DARK} (spaces → `_` for arbitrary values).
 */
export const AURORA_NIGHT_BAND_WASH_BEFORE_CLASS =
  'before:pointer-events-none before:absolute before:inset-0 before:bg-[radial-gradient(78%_68%_at_6%_-4%,rgba(167,139,250,0.48)_0%,transparent_58%),radial-gradient(58%_52%_at_96%_6%,rgba(251,146,60,0.28)_0%,transparent_54%),radial-gradient(48%_42%_at_48%_110%,rgba(124,58,237,0.18)_0%,transparent_58%),linear-gradient(165deg,#09090b_0%,#111113_48%,#18181b_100%)]';

/** Selected route / active pill — charcoal + aurora (matches brand / InsightHero). */
export const AURORA_NIGHT_BAND_ACTIVE_PILL_CLASS =
  `relative overflow-hidden text-white shadow-none ring-1 ring-inset ring-white/14 ${AURORA_NIGHT_BAND_ACTIVE_FILL}`;

/** NeonOrbs / brand panels — violet-heavy, amber whisper. */
export const AURORA_PANEL_WASH_LIGHT =
  'radial-gradient(62% 52% at 16% 10%, rgba(168,85,247,0.20) 0%, transparent 60%), radial-gradient(42% 36% at 90% 20%, rgba(251,146,60,0.07) 0%, transparent 55%)';

export const AURORA_PANEL_WASH_DARK =
  'radial-gradient(68% 55% at 12% 8%, rgba(139,92,246,0.30) 0%, transparent 58%), radial-gradient(40% 34% at 92% 18%, rgba(251,146,60,0.09) 0%, transparent 52%)';

/** Soft glass edge glow for dark tiles. */
export const AURORA_GLASS_SHADOW_DARK =
  '0 0 0 1px rgba(167,139,250,0.06), 0 12px 32px -18px rgba(0,0,0,0.55)';

/**
 * Shared aurora icon wells — violet → amber wash (AppList hover as the resting look).
 * Size is left to the caller (`h-* w-*`).
 */
export const AURORA_ICON_WELL_LIGHT =
  'relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-violet-100 via-fuchsia-50 to-orange-50 text-violet-700 ring-1 ring-violet-200/70 shadow-[0_0_18px_-10px_rgba(139,92,246,0.55)] dark:from-violet-500/30 dark:via-violet-500/12 dark:to-orange-400/20 dark:text-violet-100 dark:ring-white/14 dark:shadow-none';

/** Compact aurora well for dense lists / menu rows. */
export const AURORA_ICON_WELL_COMPACT =
  'flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-100 via-fuchsia-50 to-orange-50 text-violet-700 ring-1 ring-violet-200/70 dark:from-violet-500/25 dark:via-violet-500/10 dark:to-orange-400/15 dark:text-violet-100 dark:ring-white/12';

/** Aurora well on night-band heroes (InsightHero / brand chrome). */
export const AURORA_ICON_WELL_NIGHT =
  'relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-violet-500/45 via-violet-500/20 to-orange-400/30 text-violet-50 ring-1 ring-violet-300/35 shadow-[0_0_22px_-10px_rgba(167,139,250,0.65)]';
