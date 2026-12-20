/**
 * Shared ColorPicker option ids (no 'use client') for explain YAML, prompts, and normalization.
 * Keep in sync with ColorPicker visual options (bg-*-500).
 */

export const COLOR_PICKER_OPTION_IDS = [
  'rose',
  'pink',
  'fuchsia',
  'purple',
  'violet',
  'indigo',
  'blue',
  'sky',
  'cyan',
  'teal',
  'emerald',
  'green',
  'lime',
  'yellow',
  'amber',
  'orange',
  'red',
  'stone',
  'neutral',
  'zinc',
  'gray',
  'slate',
] as const;

export type ColorPickerOptionId = (typeof COLOR_PICKER_OPTION_IDS)[number];

const COLOR_PICKER_ID_SET = new Set<string>(COLOR_PICKER_OPTION_IDS);

/** True when value is an exact ColorPicker option id. */
export function isColorPickerOptionId(value: unknown): value is ColorPickerOptionId {
  return typeof value === 'string' && COLOR_PICKER_ID_SET.has(value);
}

/**
 * Normalize common LLM mistakes (`teal-500`, `bg-teal-500`) to ColorPicker ids.
 * Returns original trimmed string when no known id can be recovered.
 */
export function normalizeColorPickerValue(value: unknown): string | undefined {
  if (value == null) return undefined;
  let raw = String(value).trim();
  if (!raw) return undefined;
  if (COLOR_PICKER_ID_SET.has(raw)) return raw;

  raw = raw.toLowerCase();
  if (raw.startsWith('bg-')) raw = raw.slice(3);
  // teal-500 / teal-600 → teal
  const shadeMatch = raw.match(/^([a-z]+)-\d{2,3}$/);
  if (shadeMatch && COLOR_PICKER_ID_SET.has(shadeMatch[1])) {
    return shadeMatch[1];
  }
  if (COLOR_PICKER_ID_SET.has(raw)) return raw;
  return String(value).trim();
}

/** Compact options for schema explain / LLM context. */
export function getColorPickerExplainOptions(): Array<{ id: string; label: string }> {
  return COLOR_PICKER_OPTION_IDS.map((id) => ({
    id,
    label: id.charAt(0).toUpperCase() + id.slice(1),
  }));
}

/**
 * Solid swatch classes for ColorPicker (literal strings so Tailwind includes every shade).
 * Prefer {@link getColorPickerBadgeVariant} for Select/Badge rows — pastel variants read better in lists.
 */
export const COLOR_PICKER_SWATCH_BG_CLASS: Record<ColorPickerOptionId, string> = {
  rose: 'bg-rose-500',
  pink: 'bg-pink-500',
  fuchsia: 'bg-fuchsia-500',
  purple: 'bg-purple-500',
  violet: 'bg-violet-500',
  indigo: 'bg-indigo-500',
  blue: 'bg-blue-500',
  sky: 'bg-sky-500',
  cyan: 'bg-cyan-500',
  teal: 'bg-teal-500',
  emerald: 'bg-emerald-500',
  green: 'bg-green-500',
  lime: 'bg-lime-500',
  yellow: 'bg-yellow-500',
  amber: 'bg-amber-500',
  orange: 'bg-orange-500',
  red: 'bg-red-500',
  stone: 'bg-stone-500',
  neutral: 'bg-neutral-500',
  zinc: 'bg-zinc-500',
  gray: 'bg-slate-500',
  slate: 'bg-slate-500',
};

/** Badge variant id for Select option.color — avoids dynamic `bg-${id}-500` (purged by Tailwind). */
export function getColorPickerBadgeVariant(id: string): ColorPickerOptionId | 'slate' {
  const normalized = normalizeColorPickerValue(id);
  if (!normalized || !isColorPickerOptionId(normalized)) {
    return 'slate';
  }
  return normalized === 'gray' ? 'slate' : normalized;
}
