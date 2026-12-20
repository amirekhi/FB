import { GRADIAN_INFOGRAPHIC_FONT_FAMILY } from './infographic-fonts';
import {
  INFOGRAPHIC_EXPORT_TEXT_COLOR,
  INFOGRAPHIC_EXPORT_TEXT_SECONDARY,
} from './infographic-export-text';

/** Legacy theme mode names kept for syntax normalization: light | dark | hand-drawn */
export type InfographicThemeMode = 'light' | 'dark';

/**
 * Opaque canvas colors for AntV theme derivation (card `colorBgElevated`, etc.).
 * Must not be `transparent` — culori treats that as near-black and compact/progress
 * cards render with black box backgrounds.
 * The full-canvas SVG rect is stripped after render so the host surface still shows through.
 */
const INFOGRAPHIC_THEME_COLORS = {
  light: {
    colorBg: '#ffffff',
    text: '#0f172a',
    textSecondary: '#334155',
    iconBg: '#e2e8f0',
  },
  dark: {
    colorBg: '#0f172a',
    text: '#f8fafc',
    textSecondary: '#e2e8f0',
    iconBg: '#334155',
  },
} as const;

/** Opaque background for print / PDF export only. */
export const INFOGRAPHIC_EXPORT_COLOR_BG = '#ffffff';

/** Multiline theme block (`theme`, `theme light`, …) with indented children. */
const THEME_BLOCK_RE =
  /(?:^|\n)theme(?:\s+(?:light|dark|hand-drawn))?(?:\n(?:  .+)*)*/gi;

/** Dot-path overrides, e.g. `theme.base.text.fill #fff`. */
const THEME_DOT_PATH_RE = /(?:^|\n)\s*theme\.[\w.]+(?:\s+\S+)?/gi;

/** Remove legacy AntV `theme …` / `theme.path` blocks (React components ignore them). */
export function stripInfographicThemeSyntax(syntax: string): string {
  return syntax
    .replace(THEME_BLOCK_RE, '')
    .replace(THEME_DOT_PATH_RE, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Force label/title fills — many AntV templates hardcode dark greys that break on dark surfaces. */
function buildInfographicContrastOverrides(text: string, textSecondary: string): string {
  return [
    `theme.base.text.fill ${text}`,
    `theme.title.fill ${text}`,
    `theme.desc.fill ${textSecondary}`,
    `theme.item.label.fill ${text}`,
    `theme.item.desc.fill ${textSecondary}`,
  ].join('\n');
}

/** Build AntV theme syntax for the active color mode (used in renderer + export). */
export function buildInfographicThemeBlockSyntax(
  themeName: InfographicThemeMode,
  colorBg?: string,
): string {
  const colors = INFOGRAPHIC_THEME_COLORS[themeName];
  const family = GRADIAN_INFOGRAPHIC_FONT_FAMILY;
  // Use opaque colorBg so AntV derives correct icon/node contrast colors.
  // The painted background rect is stripped post-render by makeInfographicSvgBackgroundTransparent.
  const bg = colorBg ?? colors.colorBg;

  // Keep Estedad for typography, but do NOT force item.label font-size —
  // templates like letter-card use ~96px initials that must stay large.
  return `theme ${themeName}
  colorBg ${bg}
  palette antv
  base
    text
      fill ${colors.text}
      font-family ${family}
  title
    fill ${colors.text}
    font-family ${family}
    font-size 22
    line-height 1.3
  desc
    fill ${colors.textSecondary}
    font-family ${family}
    font-size 14
    line-height 1.35
  item
    icon
      fill ${colors.iconBg}
      stroke ${colors.iconBg}
    label
      fill ${colors.text}
      font-family ${family}
    desc
      fill ${colors.textSecondary}
      font-size 12
      font-family ${family}`;
}

/** Apply or replace theme for presentation infographics — larger type, deck-aware contrast. */
export function applyPresentationInfographicTheme(
  syntax: string,
  isDark: boolean,
  brandColors?: string[],
): string {
  const trimmed = syntax.trim();
  if (!trimmed) return trimmed;

  const themeName: InfographicThemeMode = isDark ? 'dark' : 'light';
  const colors = INFOGRAPHIC_THEME_COLORS[themeName];
  const primary = brandColors?.[0] ?? colors.text;
  const secondary = brandColors?.[1] ?? colors.textSecondary;
  const withoutTheme = stripInfographicThemeSyntax(trimmed);
  const family = GRADIAN_INFOGRAPHIC_FONT_FAMILY;

  // Opaque colorBg so AntV card surfaces stay visible; canvas rect is stripped after render.
  const themeBlock = `theme ${themeName}
  colorBg ${colors.colorBg}
  palette antv
  base
    text
      fill ${primary}
      font-family ${family}
  title
    fill ${primary}
    font-family ${family}
    font-size 22
    line-height 1.3
  desc
    fill ${secondary}
    font-family ${family}
    font-size 14
    line-height 1.35
  item
    icon
      fill ${colors.iconBg}
      stroke ${colors.iconBg}
    label
      fill ${primary}
      font-family ${family}
    desc
      fill ${secondary}
      font-size 12
      font-family ${family}`;

  return `${withoutTheme}\n${themeBlock}\n${buildInfographicContrastOverrides(primary, secondary)}`;
}

/** Higher-contrast theme for pitch webpage embeds — infographics always use light theme. */
export function applyWebpageInfographicTheme(syntax: string, _isDarkSurface = false): string {
  const trimmed = syntax.trim();
  if (!trimmed) return trimmed;

  const themeName: InfographicThemeMode = 'light';
  const withoutTheme = stripInfographicThemeSyntax(trimmed);
  const family = GRADIAN_INFOGRAPHIC_FONT_FAMILY;
  const text = '#0f172a';
  const textSecondary = '#334155';
  const bg = '#ffffff';
  const iconBg = '#e2e8f0';

  // Do not force item.label font-size — letter-card initials are ~96px.
  const themeBlock = `theme ${themeName}
  colorBg ${bg}
  palette antv
  base
    text
      fill ${text}
      font-family ${family}
  title
    fill ${text}
    font-family ${family}
    font-size 22
    line-height 1.2
  desc
    fill ${textSecondary}
    font-family ${family}
    font-size 14
    line-height 1.25
  item
    icon
      fill ${iconBg}
      stroke ${iconBg}
    label
      fill ${text}
      font-family ${family}
    desc
      fill ${textSecondary}
      font-size 13
      font-family ${family}`;

  return `${withoutTheme}\n${themeBlock}\n${buildInfographicContrastOverrides(text, textSecondary)}`;
}

/** Apply or replace all theme configuration for the active app color mode. */
export function applyInfographicTheme(syntax: string, isDark: boolean): string {
  const trimmed = syntax.trim();
  if (!trimmed) return trimmed;

  const themeName: InfographicThemeMode = isDark ? 'dark' : 'light';
  const colors = INFOGRAPHIC_THEME_COLORS[themeName];
  const withoutTheme = stripInfographicThemeSyntax(trimmed);
  const themeBlock = buildInfographicThemeBlockSyntax(themeName);

  return `${withoutTheme}\n${themeBlock}\n${buildInfographicContrastOverrides(colors.text, colors.textSecondary)}`;
}

/** PDF / Word export uses an opaque light background for print fidelity. */
export function applyInfographicExportTheme(syntax: string): string {
  const trimmed = syntax.trim();
  if (!trimmed) return trimmed;

  const withoutTheme = stripInfographicThemeSyntax(trimmed);
  const themeBlock = buildInfographicThemeBlockSyntax('light', INFOGRAPHIC_EXPORT_COLOR_BG);

  return `${withoutTheme}\n${themeBlock}\n${buildInfographicContrastOverrides(
    INFOGRAPHIC_EXPORT_TEXT_COLOR,
    INFOGRAPHIC_EXPORT_TEXT_SECONDARY,
  )}`;
}

/** Escape theme block for embedding in PDF init script string literals. */
export function buildPdfInfographicThemeBlockLiteral(): string {
  return buildInfographicThemeBlockSyntax('light', INFOGRAPHIC_EXPORT_COLOR_BG).replace(/\n/g, '\\n');
}

/** Escape contrast overrides for PDF headless render init script. */
export function buildPdfInfographicContrastOverridesLiteral(): string {
  return buildInfographicContrastOverrides(
    INFOGRAPHIC_EXPORT_TEXT_COLOR,
    INFOGRAPHIC_EXPORT_TEXT_SECONDARY,
  ).replace(/\n/g, '\\n');
}

/** Upper bound for auto-height webpage infographics (tall flow / sequence templates). */
export const WEBPAGE_INFOGRAPHIC_MAX_AUTO_HEIGHT_PX = 680;
const WEBPAGE_INFOGRAPHIC_MAX_AUTO_HEIGHT_VH = 0.68;

/**
 * Max rendered height for webpage embeds that use `height="auto"`.
 * Tall vertical flows otherwise grow to full AntV canvas height and dominate the page.
 */
export function resolveWebpageInfographicMaxAutoHeight(
  viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 900,
): number {
  const fromVh = Math.floor(viewportHeight * WEBPAGE_INFOGRAPHIC_MAX_AUTO_HEIGHT_VH);
  return Math.min(Math.max(fromVh, 320), WEBPAGE_INFOGRAPHIC_MAX_AUTO_HEIGHT_PX);
}

/**
 * Vertical flow / sequence templates that stack many steps top-to-bottom.
 * Used as a hint; final cap also uses measured content aspect ratio.
 */
export function isTallInfographicSyntax(syntax: string): boolean {
  const s = syntax.trim();
  if (!s) return false;
  if (
    /flow-tb|vertical|roadmap-vertical|pyramid|funnel|stairs|mountain|cylinder|timeline|filter-mesh|snake-steps/i.test(
      s,
    )
  ) {
    return true;
  }
  const itemLines = s.match(/^\s*-\s+\S+/gm);
  return (itemLines?.length ?? 0) >= 4;
}

/**
 * Wide / many-column templates become illegible when capped at ~50vw.
 * Used by webpage MediaVisual to skip the compact page shell.
 */
export function isWideInfographicSyntax(syntax: string): boolean {
  const s = syntax.trim();
  if (!s) return false;
  if (
    /hierarchy|structure|cascade|mindmap|org-chart|tree-tb|list-row|row-.*horizontal|horizontal-arrow|compare-hierarchy|compare-binary|compare-swot|compare-quadrant|pyramid|funnel|timeline|cylinders|mountain|circle-arrows|snake|ascending-stairs|filter-mesh|interaction-compact|pie-donut|wordcloud|dagre-flow|roadmap/i.test(
      s,
    )
  ) {
    return true;
  }
  const itemLines = s.match(/^\s*-\s+\S+/gm);
  return (itemLines?.length ?? 0) >= 5;
}

/** Compact webpage shell — wider than legacy 50vw so Persian side-by-side cards stay readable. */
export const INFOGRAPHIC_COMPACT_SHELL_CLASS =
  'mx-auto w-full max-w-full lg:max-w-[min(80vw,72rem)]';
