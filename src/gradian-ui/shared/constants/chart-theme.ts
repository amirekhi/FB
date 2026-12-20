/**
 * Mood-board chart theme — luminous violet→amber aurora on charcoal/neutral.
 * Series 0 is the signature continuum; amber stays secondary. No green fills.
 */
import { MARKDOWN_SANS_FONT_FAMILY } from '@/gradian-ui/data-display/markdown/utils/markdown-fonts';
import {
  AURORA_AMBER_GLOW,
  AURORA_AMBER_RICH,
  AURORA_AMBER_SOFT,
  AURORA_SERIES_GRADIENT,
  AURORA_VIOLET_DEEP,
  AURORA_VIOLET_GLOW,
  AURORA_VIOLET_MIST,
  AURORA_VIOLET_RICH,
  AURORA_VIOLET_SOFT,
} from '@/gradian-ui/shared/constants/aurora-theme';

/** Estedad-first stack for ECharts canvas text, legends, and HTML tooltips. */
export const CHART_FONT_FAMILY = MARKDOWN_SANS_FONT_FAMILY;

/**
 * Latin UI faces first so ASCII `|` paints as a solid vertical bar.
 * Estedad’s pipe glyph reads as a broken bar; keep Estedad last for Persian fallback.
 */
export const CHART_DATA_LABEL_FONT_FAMILY =
  "ui-sans-serif, 'Segoe UI', Tahoma, Arial, system-ui, 'Estedad', sans-serif";

const VIOLET_RICH = AURORA_VIOLET_RICH;
const VIOLET_MID = AURORA_VIOLET_GLOW;
const VIOLET_SOFT = AURORA_VIOLET_SOFT;
const VIOLET_MIST = AURORA_VIOLET_MIST;
const SLATE_MUTED = '#CBD5E1';
const SLATE_SOFT = '#E2E8F0';
const CYAN_RICH = '#38BDF8';
const CYAN_SOFT = '#7DD3FC';
const AMBER_WHISPER = AURORA_AMBER_RICH;
const AMBER_SOFT = AURORA_AMBER_SOFT;
const AMBER_GLOW = AURORA_AMBER_GLOW;
const EMBER_CORAL = '#F43F5E';
const EMBER_PEACH = '#FDA4AF';
const FUCHSIA = '#E879F9';
const ROSE_DEEP = '#E11D48';
const PINK = '#F9A8D4';
const INDIGO_DEEP = AURORA_VIOLET_DEEP;
const BLUE = '#60A5FA';
const STEEL = '#94A3B8';

export const CHART_THEME_GRADIENTS = {
  /** Signature mood-board continuum. */
  violet: AURORA_SERIES_GRADIENT,
  cyan: [CYAN_RICH, CYAN_SOFT] as const,
  ember: [AMBER_GLOW, AMBER_SOFT] as const,
};

/** @deprecated Prefer {@link CHART_THEME_GRADIENTS}; kept for older imports. */
export const CHART_DUAL_GRADIENTS = {
  cool: CHART_THEME_GRADIENTS.cyan,
  warm: CHART_THEME_GRADIENTS.ember,
  violet: CHART_THEME_GRADIENTS.violet,
};

export const CHART_COLORS = {
  primary: VIOLET_RICH,
  secondary: VIOLET_SOFT,
  accent: AMBER_WHISPER,
  info: CYAN_RICH,
  /** Semantic “success” — cyan family (no green). */
  success: CYAN_RICH,
  warning: AMBER_WHISPER,
  error: EMBER_CORAL,
  neutral: STEEL,
};

/**
 * Soft 2-stop fills for bars / KPI accents.
 * Core keys are the three theme gradients; aliases map onto non-green pairs.
 */
export const CHART_GRADIENT_COLORS = {
  violet: [...AURORA_SERIES_GRADIENT],
  cyan: [CYAN_RICH, CYAN_SOFT],
  ember: [AMBER_GLOW, AMBER_SOFT],
  // Named aliases used by chart builders
  indigo: [INDIGO_DEEP, VIOLET_RICH],
  azure: [CYAN_RICH, CYAN_SOFT],
  cool: [CYAN_RICH, CYAN_SOFT],
  warm: [AMBER_GLOW, AMBER_SOFT],
  lavender: [VIOLET_MID, VIOLET_SOFT],
  periwinkle: [VIOLET_RICH, VIOLET_SOFT],
  lilac: [VIOLET_SOFT, VIOLET_MIST],
  mauve: [VIOLET_SOFT, AMBER_SOFT],
  sky: [CYAN_RICH, CYAN_SOFT],
  skyBlue: [CYAN_RICH, CYAN_SOFT],
  blue: [CYAN_RICH, CYAN_SOFT],
  pink: [PINK, '#FBCFE8'],
  rose: [ROSE_DEEP, EMBER_CORAL],
  coral: [EMBER_CORAL, EMBER_PEACH],
  red: [ROSE_DEEP, EMBER_CORAL],
  amber: [AMBER_WHISPER, AMBER_SOFT],
  sand: [AMBER_WHISPER, AMBER_SOFT],
  cream: [AMBER_SOFT, '#FEF3C7'],
  peach: [AMBER_GLOW, AMBER_SOFT],
  // Legacy green keys → cyan / violet (no green fills)
  emerald: [CYAN_RICH, CYAN_SOFT],
  mint: [CYAN_RICH, CYAN_SOFT],
  teal: [CYAN_RICH, CYAN_SOFT],
  lime: [AMBER_WHISPER, AMBER_SOFT],
  sage: [SLATE_MUTED, SLATE_SOFT],
  steel: [STEEL, '#64748B'],
  gray: [STEEL, '#64748B'],
};

/**
 * Solid legend / series colors — violet leads; amber tip; quiet neutrals.
 */
export const CHART_COLOR_PALETTE = [
  VIOLET_RICH, // 0 violet
  AMBER_GLOW, // 1 aurora tip (mood-board pair)
  VIOLET_SOFT, // 2 soft violet
  SLATE_MUTED, // 3 quiet neutral
  AMBER_WHISPER, // 4 amber
  VIOLET_MID, // 5 glow violet
  CYAN_RICH, // 6 cyan info
  FUCHSIA, // 7 fuchsia
  INDIGO_DEEP, // 8 deep violet
  BLUE, // 9 blue
  VIOLET_MIST, // 10 mist
  AMBER_SOFT, // 11 soft amber
];

/**
 * Box plot outlier scatter — rotate themes so outliers stay distinct from bars.
 */
export const BOX_PLOT_OUTLIER_SCATTER_PALETTE = [
  AMBER_WHISPER,
  CYAN_RICH,
  FUCHSIA,
  PINK,
  ROSE_DEEP,
  VIOLET_SOFT,
  BLUE,
  AMBER_SOFT,
  VIOLET_RICH,
  INDIGO_DEEP,
  SLATE_MUTED,
  EMBER_CORAL,
];

/**
 * Gradient fills for bars / funnel / stacked areas.
 * Same order as {@link CHART_COLOR_PALETTE} — first three are the product theme.
 */
export const CHART_AREA_GRADIENT_PALETTE_0_TO_10: Array<{ start: string; end: string }> = [
  { start: AURORA_SERIES_GRADIENT[0], end: AURORA_SERIES_GRADIENT[1] }, // 0 violet→amber
  { start: VIOLET_MID, end: VIOLET_SOFT }, // 1 soft violet
  { start: VIOLET_SOFT, end: VIOLET_MIST }, // 2 mist violet
  { start: SLATE_MUTED, end: SLATE_SOFT }, // 3 quiet neutral
  { start: AMBER_WHISPER, end: AMBER_SOFT }, // 4 amber
  { start: CYAN_RICH, end: CYAN_SOFT }, // 5 cyan
  { start: '#C026D3', end: FUCHSIA }, // 6 fuchsia
  { start: ROSE_DEEP, end: EMBER_CORAL }, // 7 rose
  { start: INDIGO_DEEP, end: VIOLET_RICH }, // 8 deep violet
  { start: '#2563EB', end: BLUE }, // 9 blue
  { start: VIOLET_RICH, end: VIOLET_MID }, // 10 mid
  { start: AMBER_GLOW, end: AMBER_SOFT }, // 11 amber glow
];

/**
 * Soften a #RRGGBB (or #RGB) toward white for pastel chart fills.
 * Kept mild enough that white labels on treemap / bar-race tiles stay readable.
 */
function mixHexTowardWhite(hex: string, whiteMix: number): string {
  const body = hex.startsWith('#') ? hex.slice(1) : hex;
  let r = 0;
  let g = 0;
  let b = 0;
  if (/^[0-9a-fA-F]{6}$/.test(body)) {
    r = parseInt(body.slice(0, 2), 16);
    g = parseInt(body.slice(2, 4), 16);
    b = parseInt(body.slice(4, 6), 16);
  } else if (/^[0-9a-fA-F]{3}$/.test(body)) {
    r = parseInt(body[0]! + body[0]!, 16);
    g = parseInt(body[1]! + body[1]!, 16);
    b = parseInt(body[2]! + body[2]!, 16);
  } else {
    return hex;
  }
  const mix = (c: number) => Math.round(c + (255 - c) * whiteMix);
  const toHex = (c: number) => mix(c).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Pastel area gradients for dense categorical charts (treemap, bar race).
 * Same order as {@link CHART_AREA_GRADIENT_PALETTE_0_TO_10}.
 */
export const CHART_AREA_GRADIENT_PALETTE_PASTEL: Array<{ start: string; end: string }> =
  CHART_AREA_GRADIENT_PALETTE_0_TO_10.map(({ start, end }) => ({
    start: mixHexTowardWhite(start, 0.28),
    end: mixHexTowardWhite(end, 0.46),
  }));

/** Snappy bar / categorical draw-in — short stagger reads as micro-motion. */
export const CHART_ANIMATION_CONFIG = {
  duration: 720,
  easing: 'cubicOut',
  delay: (idx: number) => idx * 48,
};

/** Softer draw-in for line / area series. */
export const CHART_LINE_ANIMATION_CONFIG = {
  duration: 1100,
  easing: 'cubicInOut',
  delay: (idx: number) => idx * 72,
};

/** Shared bar hover emphasis — luminous violet lift (mood-board glow). */
export const CHART_BAR_EMPHASIS = {
  focus: 'self' as const,
  scale: true,
  itemStyle: {
    shadowBlur: 18,
    shadowOffsetY: 4,
    shadowColor: 'rgba(139, 92, 246, 0.35)',
  },
};

export const createChartTheme = (isDark = false) => {
  const textPrimary = isDark ? '#E2E8F0' : '#334155';
  const textSecondary = isDark ? '#94A3B8' : '#64748B';
  const titleColor = isDark ? '#F8FAFC' : '#0F172A';
  const axisColor = isDark ? '#2A2A2E' : '#E2E8F0';
  const gridColor = isDark ? '#1F1F23' : '#F1F5F9';
  const tooltipBackground = isDark ? 'rgba(18, 18, 20, 0.94)' : 'rgba(255, 255, 255, 0.97)';
  const tooltipBorder = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(226, 232, 240, 0.95)';

  /** Slightly heavier than regular (400) for axis ticks, legend, and small labels. */
  const labelFontWeight = 600;

  return {
    color: CHART_COLOR_PALETTE,
    backgroundColor: 'transparent',
    textStyle: {
      fontFamily: CHART_FONT_FAMILY,
      fontSize: 12,
      color: textPrimary,
    },
    title: {
      textStyle: {
        fontFamily: CHART_FONT_FAMILY,
        fontSize: 16,
        fontWeight: '600',
        color: titleColor,
      },
    },
    legend: {
      /**
       * Scroll (not plain wrap): keeps a single legend row on responsive widths.
       * Page icons inherit dark/light colors below — ECharts scroll defaults are light-only.
       */
      type: 'scroll',
      orient: 'horizontal',
      width: '92%',
      /**
       * Multi-select so stacked / multi-series charts show every series by default.
       * Click toggles one series; clearing all is restored via legendAllSelect in the chart host.
       */
      selectedMode: 'multiple',
      /** Extra gap helps when merged with per-chart legend `data`; RTL page uses LTR chart wrapper. */
      itemGap: 16,
      itemWidth: 10,
      itemHeight: 10,
      /** Bottom pad so Estedad/Persian descenders are not clipped by the scroll legend strip. */
      padding: [2, 4, 8, 4],
      /** Rounded-square swatches for all series (avoids line charts’ default line+hollow-circle legend). */
      icon: 'roundRect',
      /** Scroll pager: prev/next arrows + page counter. */
      pageIconSize: 12,
      pageButtonItemGap: 4,
      pageButtonGap: 8,
      pageButtonPosition: 'end',
      pageFormatter: '{current}/{total}',
      textStyle: {
        fontFamily: CHART_FONT_FAMILY,
        fontSize: 10,
        fontWeight: 500,
        color: textSecondary,
        /** Room under the baseline for glyph descenders (ف، گ، ی, …). */
        lineHeight: 14,
      },
      /**
       * Scroll legend defaults (`pageTextStyle` / `pageIconColor`) are tuned for light UI (#333, #2f4554)
       * and are unreadable on dark backgrounds unless overridden here.
       */
      pageTextStyle: {
        fontFamily: CHART_FONT_FAMILY,
        fontSize: 9,
        fontWeight: 500,
        color: textSecondary,
      },
      pageIconColor: textSecondary,
      pageIconInactiveColor: isDark ? '#64748B' : '#94A3B8',
    },
    tooltip: {
      backgroundColor: tooltipBackground,
      borderColor: tooltipBorder,
      borderWidth: 1,
      /** Keep tooltip inside the chart box so it does not clip off the page on mobile. */
      confine: true,
      textStyle: {
        fontFamily: CHART_FONT_FAMILY,
        fontSize: 12,
        color: textPrimary,
      },
      // Soft rectangle — not pill/full-round (short tooltips looked circular).
      extraCssText: isDark
        ? 'box-shadow: 0 10px 28px -10px rgba(0,0,0,0.55), 0 2px 8px -2px rgba(0,0,0,0.35); border-radius: 12px; padding: 10px 12px; max-width:min(280px,calc(100vw - 24px)); white-space:normal; word-break:break-word; overflow-wrap:anywhere;'
        : 'box-shadow: 0 12px 28px -10px rgba(15, 23, 42, 0.14), 0 4px 10px -4px rgba(15, 23, 42, 0.08); border-radius: 12px; padding: 10px 12px; max-width:min(280px,calc(100vw - 24px)); white-space:normal; word-break:break-word; overflow-wrap:anywhere;',
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      containLabel: true,
    },
    xAxis: {
      nameTextStyle: {
        fontFamily: CHART_FONT_FAMILY,
        fontSize: 11,
        fontWeight: labelFontWeight,
        color: textSecondary,
      },
      axisLine: {
        show: false,
        lineStyle: {
          color: axisColor,
        },
      },
      axisTick: {
        show: false,
        lineStyle: {
          color: axisColor,
        },
      },
      axisLabel: {
        color: textSecondary,
        fontFamily: CHART_DATA_LABEL_FONT_FAMILY,
        fontSize: 11,
        fontWeight: labelFontWeight,
      },
      splitLine: {
        lineStyle: {
          color: gridColor,
          type: 'dashed',
        },
      },
    },
    yAxis: {
      nameTextStyle: {
        fontFamily: CHART_FONT_FAMILY,
        fontSize: 11,
        fontWeight: labelFontWeight,
        color: textSecondary,
      },
      axisLine: {
        show: false,
        lineStyle: {
          color: axisColor,
        },
      },
      axisTick: {
        show: false,
        lineStyle: {
          color: axisColor,
        },
      },
      axisLabel: {
        color: textSecondary,
        fontFamily: CHART_DATA_LABEL_FONT_FAMILY,
        fontSize: 11,
        fontWeight: labelFontWeight,
      },
      splitLine: {
        lineStyle: {
          color: gridColor,
          type: 'dashed',
        },
      },
    },
    // Do not put `visualMap` on the shared theme: spreading `...theme` into bar/line/etc.
    // would register a visualMap on every chart. Heatmap sets `visualMap` explicitly.
    radar: {
      axisName: {
        fontFamily: CHART_FONT_FAMILY,
        fontSize: 12,
        fontWeight: labelFontWeight,
        // Primary text so dimension labels stay readable on light/dark card backgrounds.
        color: textPrimary,
      },
    },
  };
};

export const CHART_THEME = createChartTheme(false);
