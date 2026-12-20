/** Map schema/parameter color tokens to hex for 3D materials and tabs. */
const COLOR_MAP: Record<string, string> = {
  teal: '#0d9488',
  turquoise: '#14b8a6',
  cyan: '#06b6d4',
  rose: '#f43f5e',
  pink: '#ec4899',
  magenta: '#d946ef',
  purple: '#a855f7',
  violet: '#8b5cf6',
  lavender: '#c4b5fd',
  indigo: '#6366f1',
  blue: '#3b82f6',
  sky: '#0ea5e9',
  emerald: '#10b981',
  green: '#22c55e',
  lime: '#84cc16',
  yellow: '#eab308',
  amber: '#f59e0b',
  orange: '#f97316',
  red: '#ef4444',
  slate: '#64748b',
  gray: '#6b7280',
  stone: '#78716c',
};

/** Soft pastel divider pill colors (type rail). */
const TAB_PALETTE = [
  '#ddd6fe', // soft violet
  '#bfdbfe', // soft blue
  '#a5f3fc', // soft cyan
  '#fecdd3', // soft rose
  '#bbf7d0', // soft mint
  '#fde68a', // soft butter
  '#fbcfe8', // soft pink
  '#fed7aa', // soft peach
  '#d9f99d', // soft lime
  '#e2e8f0', // soft slate
  '#c7d2fe', // soft indigo
  '#99f6e4', // soft teal
  '#f5d0fe', // soft fuchsia
  '#fecaca', // soft coral
  '#bae6fd', // soft sky
];

/** Mix a hex toward white for pastel tab fills (keeps hue). */
function pastelizeHex(hex: string, whiteMix = 0.42): string {
  const raw = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(raw)) return hex;
  const r = Number.parseInt(raw.slice(0, 2), 16);
  const g = Number.parseInt(raw.slice(2, 4), 16);
  const b = Number.parseInt(raw.slice(4, 6), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * whiteMix);
  const toHex = (c: number) => mix(c).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function resolveNotebookColor(color?: string, fallback = '#8b5cf6'): string {
  if (!color) return fallback;
  const trimmed = color.trim();
  if (trimmed.startsWith('#') && (trimmed.length === 7 || trimmed.length === 4)) {
    return trimmed;
  }
  return COLOR_MAP[trimmed.toLowerCase()] ?? fallback;
}

export function tabColorForIndex(index: number, explicit?: string): string {
  const fallback = TAB_PALETTE[Math.abs(index) % TAB_PALETTE.length];
  if (!explicit) return fallback;
  return pastelizeHex(resolveNotebookColor(explicit, fallback), 0.45);
}

export const COVER_TURQUOISE = '#8b5cf6';
export const SPIRAL_METAL = '#1a1a1a';
export const PAGE_PAPER = '#ffffff';
export const DESK_BG = '#f8fafc';
