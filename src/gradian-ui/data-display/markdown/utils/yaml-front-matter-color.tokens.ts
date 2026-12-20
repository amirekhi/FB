import type { VariantProps } from 'class-variance-authority';
import type { badgeVariants } from '@/components/ui/badge';
import { statusBadgeVariant } from './yaml-front-matter-template.utils';

/** Tailwind default palette color names (v3). */
export const TAILWIND_PALETTE_COLORS = [
  'slate',
  'gray',
  'zinc',
  'neutral',
  'stone',
  'red',
  'orange',
  'amber',
  'yellow',
  'lime',
  'green',
  'emerald',
  'teal',
  'cyan',
  'sky',
  'blue',
  'indigo',
  'violet',
  'purple',
  'fuchsia',
  'pink',
  'rose',
] as const;

export type TailwindPaletteColor = (typeof TAILWIND_PALETTE_COLORS)[number];

/** Badge / UI semantic color tokens (non-palette). */
export const YAML_FRONT_MATTER_SEMANTIC_COLORS = [
  'default',
  'secondary',
  'outline',
  'muted',
  'destructive',
  'success',
  'warning',
  'info',
  'gradient',
  'status',
] as const;

export type YamlFrontMatterSemanticColor = (typeof YAML_FRONT_MATTER_SEMANTIC_COLORS)[number];

export type YamlFrontMatterColor =
  | TailwindPaletteColor
  | YamlFrontMatterSemanticColor
  | null;

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>['variant']>;

/** Indicator pill classes — full static strings for Tailwind JIT. */
export const YAML_FRONT_MATTER_INDICATOR_COLOR_CLASSES: Record<TailwindPaletteColor, string> = {
  slate:
    'bg-slate-50 text-slate-700 ring-slate-200/80 dark:bg-slate-900/60 dark:text-slate-200 dark:ring-slate-700/80',
  gray: 'bg-gray-50 text-gray-700 ring-gray-200/80 dark:bg-gray-900/60 dark:text-gray-200 dark:ring-gray-700/80',
  zinc: 'bg-zinc-50 text-zinc-700 ring-zinc-200/80 dark:bg-zinc-900/60 dark:text-zinc-200 dark:ring-zinc-700/80',
  neutral:
    'bg-neutral-50 text-neutral-700 ring-neutral-200/80 dark:bg-neutral-900/60 dark:text-neutral-200 dark:ring-neutral-700/80',
  stone:
    'bg-stone-50 text-stone-700 ring-stone-200/80 dark:bg-stone-900/60 dark:text-stone-200 dark:ring-stone-700/80',
  red: 'bg-red-50 text-red-800 ring-red-200/80 dark:bg-red-950/40 dark:text-red-200 dark:ring-red-800/60',
  orange:
    'bg-orange-50 text-orange-800 ring-orange-200/80 dark:bg-orange-950/40 dark:text-orange-200 dark:ring-orange-800/60',
  amber:
    'bg-amber-50 text-amber-800 ring-amber-200/80 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-800/60',
  yellow:
    'bg-yellow-50 text-yellow-800 ring-yellow-200/80 dark:bg-yellow-950/40 dark:text-yellow-200 dark:ring-yellow-800/60',
  lime: 'bg-lime-50 text-lime-800 ring-lime-200/80 dark:bg-lime-950/40 dark:text-lime-200 dark:ring-lime-800/60',
  green:
    'bg-green-50 text-green-800 ring-green-200/80 dark:bg-green-950/40 dark:text-green-200 dark:ring-green-800/60',
  emerald:
    'bg-emerald-50 text-emerald-800 ring-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-200 dark:ring-emerald-800/60',
  teal: 'bg-teal-50 text-teal-800 ring-teal-200/80 dark:bg-teal-950/40 dark:text-teal-200 dark:ring-teal-800/60',
  cyan: 'bg-cyan-50 text-cyan-800 ring-cyan-200/80 dark:bg-cyan-950/40 dark:text-cyan-200 dark:ring-cyan-800/60',
  sky: 'bg-sky-50 text-sky-800 ring-sky-200/80 dark:bg-sky-950/40 dark:text-sky-200 dark:ring-sky-800/60',
  blue: 'bg-blue-50 text-blue-800 ring-blue-200/80 dark:bg-blue-950/40 dark:text-blue-200 dark:ring-blue-800/60',
  indigo:
    'bg-indigo-50 text-indigo-800 ring-indigo-200/80 dark:bg-indigo-950/40 dark:text-indigo-200 dark:ring-indigo-800/60',
  violet:
    'bg-violet-50 text-violet-800 ring-violet-200/80 dark:bg-violet-950/40 dark:text-violet-200 dark:ring-violet-800/60',
  purple:
    'bg-purple-50 text-purple-800 ring-purple-200/80 dark:bg-purple-950/40 dark:text-purple-200 dark:ring-purple-800/60',
  fuchsia:
    'bg-fuchsia-50 text-fuchsia-800 ring-fuchsia-200/80 dark:bg-fuchsia-950/40 dark:text-fuchsia-200 dark:ring-fuchsia-800/60',
  pink: 'bg-pink-50 text-pink-800 ring-pink-200/80 dark:bg-pink-950/40 dark:text-pink-200 dark:ring-pink-800/60',
  rose: 'bg-rose-50 text-rose-800 ring-rose-200/80 dark:bg-rose-950/40 dark:text-rose-200 dark:ring-rose-800/60',
};

const PALETTE_TO_BADGE_VARIANT: Record<TailwindPaletteColor, BadgeVariant> = {
  slate: 'slate',
  gray: 'gray',
  zinc: 'zinc',
  neutral: 'neutral',
  stone: 'stone',
  red: 'red',
  orange: 'orange',
  amber: 'amber',
  yellow: 'yellow',
  lime: 'lime',
  green: 'green',
  emerald: 'emerald',
  teal: 'teal',
  cyan: 'cyan',
  sky: 'sky',
  blue: 'blue',
  indigo: 'indigo',
  violet: 'violet',
  purple: 'purple',
  fuchsia: 'fuchsia',
  pink: 'pink',
  rose: 'rose',
};

const SEMANTIC_TO_BADGE: Record<Exclude<YamlFrontMatterSemanticColor, 'status'>, BadgeVariant> = {
  default: 'default',
  secondary: 'secondary',
  outline: 'outline',
  muted: 'muted',
  destructive: 'destructive',
  success: 'success',
  warning: 'warning',
  info: 'info',
  gradient: 'gradient',
};

export function isTailwindPaletteColor(
  color: YamlFrontMatterColor,
): color is TailwindPaletteColor {
  return color != null && (TAILWIND_PALETTE_COLORS as readonly string[]).includes(color);
}

export function isYamlFrontMatterSemanticColor(
  color: YamlFrontMatterColor,
): color is YamlFrontMatterSemanticColor {
  return color != null && (YAML_FRONT_MATTER_SEMANTIC_COLORS as readonly string[]).includes(color);
}

export function resolveYamlFrontMatterIndicatorClasses(
  color: YamlFrontMatterColor | undefined,
): string {
  const key = color ?? 'slate';
  if (isTailwindPaletteColor(key)) {
    return YAML_FRONT_MATTER_INDICATOR_COLOR_CLASSES[key];
  }
  return YAML_FRONT_MATTER_INDICATOR_COLOR_CLASSES.slate;
}

export function resolveYamlFrontMatterBadgeVariant(
  color: YamlFrontMatterColor | undefined,
  displayValue: string,
): BadgeVariant {
  if (!color) return 'secondary';
  if (color === 'status') {
    return statusBadgeVariant(displayValue);
  }
  if (isYamlFrontMatterSemanticColor(color)) {
    return SEMANTIC_TO_BADGE[color];
  }
  if (isTailwindPaletteColor(color)) {
    return PALETTE_TO_BADGE_VARIANT[color];
  }
  return 'secondary';
}
