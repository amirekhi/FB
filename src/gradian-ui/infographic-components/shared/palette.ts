/**
 * Infographic step colors — mid-saturation analytics sequence tuned for white
 * canvases (readable as fills, borders, underlines, and text accents).
 *
 * Order mirrors AntV demos: blue → teal → peach → lilac → indigo → mint.
 * Distinct hues; avoids stacked violet/fuchsia and muddy slate.
 */
export const INFOGRAPHIC_STEP_PALETTE = [
  '#4C8BF5', // clear blue
  '#2BB8A8', // teal
  '#F0A06A', // soft peach / coral
  '#8B7CF0', // lilac (one cool accent, not purple-dominant)
  '#6B7FD7', // periwinkle indigo
  '#5CB88A', // mint green
] as const;

/** Extended rotation for charts / long sequences beyond 6 steps. */
export const INFOGRAPHIC_EXTENDED_PALETTE = [
  ...INFOGRAPHIC_STEP_PALETTE,
  '#3D9BE9', // sky
  '#E08A9B', // rose dust
  '#C4A35A', // soft gold
  '#5A9EAE', // steel teal
  '#A78BFA', // soft violet
  '#F2B84B', // amber
] as const;

export function infographicStepColor(index: number, override?: string): string {
  const custom = override?.trim();
  if (custom) return custom;
  const len = INFOGRAPHIC_STEP_PALETTE.length;
  return INFOGRAPHIC_STEP_PALETTE[((index % len) + len) % len]!;
}

export function infographicExtendedColor(
  index: number,
  override?: string,
): string {
  const custom = override?.trim();
  if (custom) return custom;
  const len = INFOGRAPHIC_EXTENDED_PALETTE.length;
  return INFOGRAPHIC_EXTENDED_PALETTE[((index % len) + len) % len]!;
}

/** Dark number ink that stays readable on light-to-mid pastel fills. */
export const INFOGRAPHIC_STEP_NUMBER_COLOR = '#0f172a';

/** Accent for VS / conflict markers — warm coral, not neon rose. */
export const INFOGRAPHIC_VS_ACCENT = '#E8716A';
export const INFOGRAPHIC_VS_ACCENT_SOFT = '#F3A39C';
