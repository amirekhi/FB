import type { CSSProperties } from 'react';
import type {
  PresentationDeckTheme,
  PresentationLogoPosition,
  PresentationThemePreset,
} from '../types/presentation-deck.types';

const LIGHT_THEME_PRESETS: PresentationThemePreset[] = ['minimal', 'pastel'];

const PRESET_GRADIENTS: Record<PresentationThemePreset, { from: string; via: string; to: string }> = {
  gamma: { from: '#0b1220', via: '#1d4ed8', to: '#4338ca' },
  editorial: { from: '#111827', via: '#374151', to: '#1f2937' },
  minimal: { from: '#f8fafc', via: '#e2e8f0', to: '#f1f5f9' },
  'bold-gradient': { from: '#2e1065', via: '#3b82f6', to: '#22c55e' },
  violet: { from: '#0b1020', via: '#6d28d9', to: '#a78bfa' },
  blue: { from: '#071326', via: '#1d4ed8', to: '#60a5fa' },
  cyan: { from: '#04161a', via: '#0891b2', to: '#67e8f9' },
  pastel: { from: '#fff7ed', via: '#fce7f3', to: '#e0f2fe' },
};

export function getThemePresetBrandColors(
  preset: PresentationThemePreset
): [primary: string, accent: string, surface: string] {
  const base = PRESET_GRADIENTS[preset] ?? PRESET_GRADIENTS.gamma;
  return [base.from, base.via, base.to];
}

function pickColor(colors: string[] | undefined, index: number, fallback: string): string {
  const c = colors?.[index]?.trim();
  return c && /^#[0-9A-Fa-f]{3,8}$/.test(c) ? c : fallback;
}

export function isLightThemePreset(preset?: PresentationThemePreset): boolean {
  return LIGHT_THEME_PRESETS.includes(preset ?? 'gamma');
}

export interface DeckThemeCssOptions {
  /** Fullscreen / maximized layout — larger type and imagery */
  maximized?: boolean;
}

export function presentationFrameRoundnessPx(theme?: PresentationDeckTheme): number {
  const raw = theme?.cardRoundness;
  return typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, raw) : 16;
}

function densityFontScale(density?: PresentationDeckTheme['visualDensity']): number {
  switch (density) {
    case 'compact':
      return 0.9;
    case 'spacious':
      return 0.86;
    default:
      return 1;
  }
}

function shellPadding(density?: PresentationDeckTheme['visualDensity'], maximized?: boolean): string {
  if (maximized) return '1.25rem';
  switch (density) {
    case 'compact':
      return '0.625rem';
    case 'spacious':
      return '0.875rem';
    default:
      return '0.75rem';
  }
}

function cqhClamp(
  minRem: number,
  cqhFactor: number,
  maxRem: number,
  scale: number,
  maximized: boolean,
  vwFallback: string
): string {
  if (maximized) return vwFallback;
  const scaled = cqhFactor * scale;
  return `clamp(${minRem}rem, ${scaled.toFixed(2)}cqh, ${maxRem}rem)`;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const normalized = hex.replace('#', '').trim();
  if (!/^[0-9A-Fa-f]{3,8}$/.test(normalized)) return null;
  const full =
    normalized.length === 3
      ? normalized
          .split('')
          .map((c) => c + c)
          .join('')
      : normalized.slice(0, 6);
  const value = parseInt(full, 16);
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  };
}

function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0.5;
  const channels = [rgb.r, rgb.g, rgb.b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function readableTextColors(primary: string, accent: string, surface: string, lightPreset: boolean) {
  const gradientLuma = relativeLuminance(primary) * 0.45 + relativeLuminance(accent) * 0.55;
  const onDark = lightPreset ? gradientLuma > 0.62 : gradientLuma < 0.42;

  if (onDark) {
    return {
      onDark,
      textPrimary: '#ffffff',
      textSecondary: '#f1f5f9',
      textMuted: '#cbd5e1',
      textAccent: `color-mix(in srgb, ${accent} 55%, white)`,
      textShadow: '0 1px 4px rgb(0 0 0 / 0.55)',
      toolbarBg: `color-mix(in srgb, ${primary} 70%, rgb(2 6 23 / 0.94))`,
      toolbarBorder: `color-mix(in srgb, ${accent} 38%, rgb(255 255 255 / 0.2))`,
      toolbarBgMaximized: `color-mix(in srgb, ${primary} 32%, rgb(2 6 23 / 0.62))`,
    };
  }

  return {
    onDark,
    textPrimary: '#0f172a',
    textSecondary: '#334155',
    textMuted: '#475569',
    textAccent: `color-mix(in srgb, ${accent} 78%, #0f172a)`,
    textShadow: 'none',
    toolbarBg: `color-mix(in srgb, ${surface} 88%, white)`,
    toolbarBorder: `color-mix(in srgb, ${accent} 20%, rgb(15 23 42 / 0.12))`,
    toolbarBgMaximized: `color-mix(in srgb, ${surface} 76%, rgb(255 255 255 / 0.88))`,
  };
}

export function deckThemeToCssVars(
  theme?: PresentationDeckTheme,
  options?: DeckThemeCssOptions
): CSSProperties {
  const preset = theme?.preset ?? 'gamma';
  const base = PRESET_GRADIENTS[preset] ?? PRESET_GRADIENTS.gamma;
  const primary = pickColor(theme?.brandColors, 0, base.from);
  const accent = pickColor(theme?.brandColors, 1, base.via);
  const surface = pickColor(theme?.brandColors, 2, base.to);
  const roundness = presentationFrameRoundnessPx(theme);
  const innerRoundness = Math.max(8, Math.round(roundness * 0.58));
  const maximized = options?.maximized ?? false;
  const light = isLightThemePreset(preset);
  const fontScale = densityFontScale(theme?.visualDensity);
  const readable = readableTextColors(primary, accent, surface, light);

  const textPrimary = readable.textPrimary;
  const textSecondary = readable.textSecondary;
  const textMuted = readable.textMuted;
  const textAccent = readable.textAccent;
  const textShadow = readable.textShadow;

  return {
    ['--ps-primary' as string]: primary,
    ['--ps-accent' as string]: accent,
    ['--ps-surface' as string]: surface,
    ['--ps-gradient-from' as string]: primary,
    ['--ps-gradient-via' as string]: accent,
    ['--ps-gradient-to' as string]: surface,
    ['--ps-card-roundness' as string]: `${roundness}px`,
    ['--ps-inner-roundness' as string]: `${innerRoundness}px`,
    ['--ps-shell-padding' as string]: shellPadding(theme?.visualDensity, maximized),
    ['--ps-content-gap' as string]: theme?.visualDensity === 'compact' ? '0.375rem' : '0.5rem',
    ['--ps-text-primary' as string]: textPrimary,
    ['--ps-text-secondary' as string]: textSecondary,
    ['--ps-text-muted' as string]: textMuted,
    ['--ps-text-accent' as string]: textAccent,
    ['--ps-text-shadow' as string]: textShadow,
    ['--ps-toolbar-bg' as string]: readable.toolbarBg,
    ['--ps-toolbar-border' as string]: readable.toolbarBorder,
    ['--ps-toolbar-bg-maximized' as string]: readable.toolbarBgMaximized,
    ['--ps-font-display' as string]: cqhClamp(
      1.25,
      5.5,
      3.75,
      fontScale,
      maximized,
      'clamp(2rem, 3.2vw + 1rem, 3.75rem)'
    ),
    ['--ps-font-title' as string]: cqhClamp(
      0.875,
      4.2,
      1.75,
      fontScale,
      maximized,
      'clamp(1.65rem, 2.6vw + 0.85rem, 3rem)'
    ),
    ['--ps-font-heading' as string]: cqhClamp(
      0.8125,
      3.6,
      1.5,
      fontScale,
      maximized,
      'clamp(1.5rem, 2.2vw + 0.75rem, 2.6rem)'
    ),
    ['--ps-font-body' as string]: cqhClamp(
      0.625,
      2.35,
      1,
      fontScale,
      maximized,
      'clamp(1.1rem, 1.25vw + 0.6rem, 1.4rem)'
    ),
    ['--ps-font-small' as string]: cqhClamp(
      0.5625,
      2,
      0.9375,
      fontScale,
      maximized,
      'clamp(0.95rem, 0.85vw + 0.5rem, 1.15rem)'
    ),
    ['--ps-font-focus-title' as string]: maximized
      ? 'clamp(1.85rem, 3vw + 0.95rem, 3.35rem)'
      : 'var(--ps-font-title)',
    ['--ps-font-focus-heading' as string]: maximized
      ? 'clamp(1.65rem, 2.5vw + 0.8rem, 2.85rem)'
      : 'var(--ps-font-heading)',
    ['--ps-font-focus-body' as string]: maximized
      ? 'clamp(1.2rem, 1.4vw + 0.7rem, 1.55rem)'
      : 'var(--ps-font-body)',
    ['--ps-font-focus-small' as string]: maximized
      ? 'clamp(1rem, 0.95vw + 0.55rem, 1.2rem)'
      : 'var(--ps-font-small)',
    ['--ps-image-max-h' as string]: maximized
      ? 'clamp(14rem, 38vh, 32rem)'
      : 'clamp(6rem, 42cqh, 22rem)',
    ['--ps-image-min-h' as string]: maximized ? '12rem' : '8rem',
    containerType: 'size',
  };
}

/** Shared slide typography — scales via theme CSS variables */
export const psTypography = {
  display:
    'font-bold tracking-tight text-[var(--ps-text-primary)] [font-size:var(--ps-font-display)] [text-shadow:var(--ps-text-shadow)]',
  title:
    'font-bold leading-tight text-[var(--ps-text-primary)] [font-size:var(--ps-font-title)] [text-shadow:var(--ps-text-shadow)]',
  heading:
    'font-bold leading-tight text-[var(--ps-text-primary)] [font-size:var(--ps-font-heading)] [text-shadow:var(--ps-text-shadow)]',
  body: 'leading-snug text-[var(--ps-text-secondary)] [font-size:var(--ps-font-body)]',
  muted: 'text-[var(--ps-text-muted)] [font-size:var(--ps-font-small)]',
  accentLabel:
    'font-medium uppercase tracking-widest text-[var(--ps-text-accent)] [font-size:var(--ps-font-small)]',
  insight:
    'font-medium text-[var(--ps-text-primary)] [font-size:var(--ps-font-body)] leading-relaxed',
  insightLabel:
    'font-semibold not-italic text-[var(--ps-text-accent)] [font-size:var(--ps-font-small)] uppercase tracking-wide',
  bullet: 'leading-snug text-[var(--ps-text-primary)] [font-size:var(--ps-font-body)]',
  bulletDetail: 'text-[var(--ps-text-muted)] [font-size:var(--ps-font-small)]',
  /** Larger typography for text-only slides in fullscreen */
  focusTitle:
    'font-bold leading-tight text-[var(--ps-text-primary)] [font-size:var(--ps-font-focus-title)] [text-shadow:var(--ps-text-shadow)]',
  focusHeading:
    'font-bold leading-tight text-[var(--ps-text-primary)] [font-size:var(--ps-font-focus-heading)] [text-shadow:var(--ps-text-shadow)]',
  focusBody: 'leading-snug text-[var(--ps-text-secondary)] [font-size:var(--ps-font-focus-body)]',
  focusBullet: 'leading-snug text-[var(--ps-text-primary)] [font-size:var(--ps-font-focus-body)]',
  focusBulletDetail: 'text-[var(--ps-text-muted)] [font-size:var(--ps-font-focus-small)]',
  table: '[font-size:var(--ps-font-body)]',
  tableHead: 'font-semibold text-[var(--ps-text-primary)]',
  tableCell: 'text-[var(--ps-text-secondary)]',
} as const;

/** Theme-aware toolbar chrome (readable title, subtitle, and controls on deck gradients). */
export const psToolbarChromeClass =
  'rounded-2xl border border-[var(--ps-toolbar-border)] bg-[var(--ps-toolbar-bg)] shadow-[0_10px_30px_-18px_rgba(15,23,42,0.45)] backdrop-blur-xl';

export const psToolbarChromeMaximizedClass =
  'rounded-xl border border-[var(--ps-toolbar-border)] bg-[var(--ps-toolbar-bg-maximized)] shadow-[0_12px_36px_-20px_rgba(0,0,0,0.55)] backdrop-blur-xl';

/**
 * App light/dark glass chrome for seamless (dashboard) presentations.
 * Avoids the dated solid charcoal bar that deck CSS vars produce for dark presets.
 */
export const psToolbarChromeSeamlessClass =
  'rounded-2xl border border-slate-200/80 bg-white/75 shadow-[0_8px_28px_-18px_rgba(15,23,42,0.28)] backdrop-blur-2xl dark:border-white/10 dark:bg-slate-950/55 dark:shadow-[0_12px_36px_-20px_rgba(0,0,0,0.65)]';

export const psToolbarChromeSeamlessMaximizedClass =
  'rounded-2xl border border-slate-200/70 bg-white/70 shadow-[0_10px_32px_-20px_rgba(15,23,42,0.22)] backdrop-blur-2xl dark:border-white/[0.08] dark:bg-slate-950/50 dark:shadow-[0_14px_40px_-22px_rgba(0,0,0,0.7)]';

export const psToolbarTitleClass =
  'truncate font-semibold text-[var(--ps-text-primary)] [text-shadow:var(--ps-text-shadow)]';

export const psToolbarSubtitleClass =
  'truncate text-[var(--ps-text-secondary)] [text-shadow:var(--ps-text-shadow)]';

export const psToolbarMetaClass =
  'tabular-nums text-[var(--ps-text-muted)] [text-shadow:var(--ps-text-shadow)]';

export const psToolbarButtonClass =
  'text-[var(--ps-text-primary)] hover:bg-[var(--ps-text-primary)]/12 hover:text-[var(--ps-text-primary)] data-[state=on]:bg-[var(--ps-text-primary)]/16';

/** Seamless toolbar typography — follows app light/dark, no deck text-shadow. */
export const psToolbarTitleSeamlessClass =
  'truncate font-semibold tracking-tight text-slate-900 dark:text-slate-50';

export const psToolbarSubtitleSeamlessClass =
  'truncate text-slate-500 dark:text-slate-400';

export const psToolbarMetaSeamlessClass =
  'tabular-nums text-slate-500 dark:text-slate-400';

export const psToolbarButtonSeamlessClass =
  'text-slate-600 hover:bg-slate-900/6 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white';

export const psToolbarControlsSeamlessClass =
  'flex shrink-0 items-center gap-0.5 rounded-full border border-slate-200/90 bg-slate-100/70 p-0.5 dark:border-white/10 dark:bg-white/[0.06]';

/** Minimal theme-aware surface for insight blocks (readable on any deck gradient). */
export const psInsightSurfaceClass =
  'rounded-lg border border-[var(--ps-accent)]/30 bg-[var(--ps-text-primary)]/[0.07] px-4 py-3 shadow-sm backdrop-blur-[2px]';

/** Theme-aware callout surface (decisive emphasis). */
export const psCalloutSurfaceClass =
  'rounded-lg border border-[var(--ps-accent)]/45 bg-[var(--ps-accent)]/15 px-4 py-3';

export function slideBackgroundClass(
  theme: PresentationDeckTheme | undefined,
  slideIndex: number
): string {
  const variant = slideIndex % 3;
  const style = theme?.gradientStyle ?? 'mesh';
  if (style === 'linear') {
    return variant === 0
      ? 'bg-gradient-to-br from-[var(--ps-gradient-from)] via-[var(--ps-gradient-via)] to-[var(--ps-gradient-to)]'
      : variant === 1
        ? 'bg-gradient-to-tr from-[var(--ps-gradient-from)] via-[var(--ps-accent)] to-[var(--ps-surface)]'
        : 'bg-gradient-to-bl from-[var(--ps-primary)] to-[var(--ps-gradient-to)]';
  }
  return 'bg-[radial-gradient(ellipse_at_top_left,var(--ps-gradient-via)_0%,transparent_50%),radial-gradient(ellipse_at_bottom_right,var(--ps-accent)_0%,transparent_45%),linear-gradient(135deg,var(--ps-gradient-from)_0%,var(--ps-gradient-to)_100%)]';
}

export function logoPositionClass(position?: PresentationLogoPosition): string {
  switch (position) {
    case 'none':
      return 'hidden';
    case 'top-right':
      return 'top-2 end-2 sm:top-3 sm:end-3 md:top-5 md:end-5';
    case 'top-left':
      return 'top-2 start-2 sm:top-3 sm:start-3 md:top-5 md:start-5';
    case 'bottom-left':
      return 'bottom-2 start-2 sm:bottom-3 sm:start-3 md:bottom-5 md:start-5';
    case 'bottom-right':
    default:
      return 'bottom-2 end-2 sm:bottom-3 sm:end-3 md:bottom-5 md:end-5';
  }
}

export function glassCardClass(theme?: PresentationDeckTheme): string {
  const cardStyle = theme?.cardStyle ?? 'glass';
  if (cardStyle === 'seamless') {
    return 'border-0 bg-transparent shadow-none backdrop-blur-none';
  }
  if (cardStyle === 'solid') {
    return 'bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-700/80 shadow-xl';
  }
  if (cardStyle === 'outline') {
    return 'bg-transparent border border-white/30 dark:border-white/20';
  }
  return 'bg-white/14 dark:bg-black/28 backdrop-blur-xl border border-white/28 dark:border-white/14 shadow-2xl';
}

/** Dialog-like vertical gradient used for seamless dashboard presentation surfaces. */
export const SEAMLESS_PRESENTATION_SURFACE_CLASS =
  'bg-linear-to-b from-white to-slate-100 dark:from-slate-900 dark:to-slate-950';

export function isSeamlessCardStyle(theme?: PresentationDeckTheme): boolean {
  return theme?.cardStyle === 'seamless';
}
