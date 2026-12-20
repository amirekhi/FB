/** Soft rgba wash from a hex chart color. */
export function infographicColorWash(hex: string, alpha = 0.18): string {
  const raw = hex.replace('#', '');
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  if (full.length !== 6) return `rgba(148,163,184,${alpha})`;
  const n = Number.parseInt(full, 16);
  if (Number.isNaN(n)) return `rgba(148,163,184,${alpha})`;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/**
 * Mix hex toward white for pastel card / pill fills.
 * Default ~0.78 keeps enough hue so steps stay distinguishable on white.
 */
export function infographicSolidWash(hex: string, mix = 0.78): string {
  const raw = hex.replace('#', '');
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  if (full.length !== 6) return '#f1f5f9';
  const n = Number.parseInt(full, 16);
  if (Number.isNaN(n)) return '#f1f5f9';
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const blend = (c: number) => Math.round(c + (255 - c) * mix);
  return `rgb(${blend(r)}, ${blend(g)}, ${blend(b)})`;
}

/** Slightly deeper wash for borders / chips that need more presence. */
export function infographicSoftFill(hex: string): string {
  return infographicSolidWash(hex, 0.72);
}
