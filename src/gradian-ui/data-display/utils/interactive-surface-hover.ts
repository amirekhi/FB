import { cn } from '@/gradian-ui/shared/utils';

/** Shared radius for DynamicCardRenderer (list, grid, dialog) and AppList cards. */
export const DYNAMIC_CARD_SURFACE_RADIUS = 'rounded-[1.75rem]';

/**
 * Light-mode presence — soft layered lift so white cards separate from white page.
 * Dark stays flat (charcoal already contrasts). Matches AppListWrapper shells.
 */
export const CARD_SURFACE_SHADOW =
  'shadow-[0_1px_2px_rgba(15,23,42,0.05),0_10px_28px_-14px_rgba(15,23,42,0.16)] dark:shadow-none';

export const CARD_SURFACE_SHADOW_HOVER =
  'hover:shadow-[0_1px_3px_rgba(15,23,42,0.05),0_8px_20px_-16px_rgba(15,23,42,0.12)] dark:hover:shadow-none';

/**
 * Quiet color/border/shadow only — no translate/scale.
 * Scale/lift on press shifts hit targets and opens the card dialog when clicking actions.
 */
export const INTERACTIVE_SURFACE_HOVER_TRANSITION =
  'transition-[border-color,background-color,box-shadow] duration-200 ease-out motion-reduce:transition-none';

export const INTERACTIVE_SURFACE_HOVER_EFFECT = cn(
  CARD_SURFACE_SHADOW_HOVER,
  'hover:border-slate-300 hover:bg-slate-50/70',
  'dark:hover:border-white/12 dark:hover:bg-[#18141f]',
);

/** Optional press feedback — background only (never scale/translate). */
export const INTERACTIVE_SURFACE_ACTIVE =
  'active:bg-slate-100/80 dark:active:bg-[#1c1824]';

export const INTERACTIVE_SURFACE_HOVER_FOCUS =
  'focus-within:border-slate-300 dark:focus-within:border-white/14';

export const INTERACTIVE_SURFACE_INCOMPLETE_HOVER_EFFECT = cn(
  CARD_SURFACE_SHADOW_HOVER,
  'hover:border-amber-400/70 hover:bg-amber-50/50',
  'dark:hover:border-amber-500/40 dark:hover:bg-amber-950/18',
);

/** Grid / card hairline that fades in on hover (AppList grid). */
export const INTERACTIVE_SURFACE_TOP_HAIRLINE =
  'pointer-events-none absolute inset-x-0 top-0 z-[1] h-px bg-gradient-to-r from-transparent via-slate-300/50 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 dark:via-white/20';

/** List / hierarchy start-edge accent that grows on hover (AppList list). */
export const INTERACTIVE_SURFACE_START_EDGE =
  'pointer-events-none absolute inset-y-3 start-0 z-[1] w-px scale-y-0 bg-slate-300/80 transition-transform duration-300 group-hover:scale-y-100 dark:bg-white/20';

export type InteractiveSurfaceAccent = 'hairline' | 'edge' | 'none';

export type InteractiveSurfaceHoverOptions = {
  /** Adds default border + soft shadow (e.g. relation cards in accordion) */
  includeBaseBorder?: boolean;
  includeFocusRing?: boolean;
  isIncomplete?: boolean;
  /** Soft press wash (no scale). Default off — scale caused mis-clicks on actions. */
  includeActivePress?: boolean;
  className?: string;
};

export function getInteractiveSurfaceHoverClasses(
  options: InteractiveSurfaceHoverOptions = {},
): string {
  const {
    includeBaseBorder = false,
    includeFocusRing = false,
    isIncomplete = false,
    includeActivePress = false,
    className,
  } = options;

  return cn(
    INTERACTIVE_SURFACE_HOVER_TRANSITION,
    isIncomplete ? INTERACTIVE_SURFACE_INCOMPLETE_HOVER_EFFECT : INTERACTIVE_SURFACE_HOVER_EFFECT,
    includeActivePress && INTERACTIVE_SURFACE_ACTIVE,
    includeBaseBorder &&
      cn('border border-slate-300/90 dark:border-white/[0.08]', CARD_SURFACE_SHADOW),
    includeFocusRing && INTERACTIVE_SURFACE_HOVER_FOCUS,
    className,
  );
}

export type DynamicCardSurfaceShellOptions = Pick<
  InteractiveSurfaceHoverOptions,
  'isIncomplete' | 'className' | 'includeActivePress'
> & {
  /** When false, omits hover/active (static shell only). Default true. */
  interactive?: boolean;
};

/** Card shell + hover/focus — matches AppListWrapper + DynamicCardRenderer CardWrapper. */
export function getDynamicCardSurfaceShellClassName(
  options: DynamicCardSurfaceShellOptions = {},
): string {
  const {
    isIncomplete = false,
    className,
    includeActivePress = false,
    interactive = true,
  } = options;

  return cn(
    'group relative overflow-hidden',
    'h-full bg-gradient-to-br from-white via-white to-slate-50/90 dark:bg-none dark:bg-[#14101c]',
    DYNAMIC_CARD_SURFACE_RADIUS,
    CARD_SURFACE_SHADOW,
    'border',
    isIncomplete
      ? 'border-amber-400/90 bg-amber-50/40 dark:border-amber-500/55 dark:bg-amber-950/20 dark:bg-none'
      : 'border-slate-300/90 dark:border-white/[0.08]',
    interactive &&
      getInteractiveSurfaceHoverClasses({
        isIncomplete,
        includeFocusRing: true,
        includeActivePress,
        className,
      }),
    !interactive && className,
  );
}

export function getInteractiveSurfaceAccentClassName(
  accent: InteractiveSurfaceAccent = 'none',
): string | undefined {
  if (accent === 'hairline') return INTERACTIVE_SURFACE_TOP_HAIRLINE;
  if (accent === 'edge') return INTERACTIVE_SURFACE_START_EDGE;
  return undefined;
}
