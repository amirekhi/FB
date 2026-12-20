/** Named pastel tokens — same palette PastelBadge / entity-type chips use. */
const SCHEMA_PASTEL_NAMES = [
  'emerald',
  'blue',
  'pink',
  'violet',
  'orange',
  'amber',
  'indigo',
  'teal',
  'purple',
  'green',
  'rose',
  'sky',
  'cyan',
  'fuchsia',
  'lime',
] as const;

const SCHEMA_ACCENT_COLORS = [
  '#A7F3D0', // emerald-200
  '#BFDBFE', // blue-200
  '#FBCFE8', // pink-200
  '#DDD6FE', // violet-200
  '#FED7AA', // orange-200
  '#FDE68A', // amber-200
  '#C7D2FE', // indigo-200
  '#99F6E4', // teal-200
  '#E9D5FF', // purple-200
  '#BBF7D0', // green-200
  '#FECDD3', // rose-200
  '#BAE6FD', // sky-200
  '#A5F3FC', // cyan-200
  '#F5D0FE', // fuchsia-200
  '#D9F99D', // lime-200
] as const;

function hashString(input: string): number {
  // FNV-1a (32-bit)
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Pastel color name for Badge / chip UIs (entity-type style). */
export function getSchemaPastelColorName(
  schemaId: string | undefined | null,
  preferred?: string | null,
): string {
  const fromSchema = String(preferred ?? '').trim().toLowerCase();
  if (fromSchema && (SCHEMA_PASTEL_NAMES as readonly string[]).includes(fromSchema)) {
    return fromSchema;
  }
  // Accept common aliases stored on schemas.
  if (fromSchema === 'red') return 'rose';
  if (fromSchema === 'gray' || fromSchema === 'grey') return 'slate';
  if (fromSchema) return fromSchema;

  const key = String(schemaId ?? '').trim() || 'unknown-schema';
  const idx = hashString(key) % SCHEMA_PASTEL_NAMES.length;
  return SCHEMA_PASTEL_NAMES[idx]!;
}

export function getSchemaColorByHash(schemaId: string | undefined | null): string {
  const key = String(schemaId ?? '').trim() || 'unknown-schema';
  const idx = hashString(key) % SCHEMA_ACCENT_COLORS.length;
  return SCHEMA_ACCENT_COLORS[idx]!;
}

/**
 * Mid-tone accent (≈400) for EventCalendar chips. The chip UI multiplies this
 * with /15–/30 opacity; pastel-200 hexes wash out to near-white, so chips use
 * these stronger hues to land on the same pastel look as PastelBadge.
 */
const SCHEMA_CHIP_ACCENT_COLORS = [
  '#34D399', // emerald-400
  '#60A5FA', // blue-400
  '#F472B6', // pink-400
  '#A78BFA', // violet-400
  '#FB923C', // orange-400
  '#FBBF24', // amber-400
  '#818CF8', // indigo-400
  '#2DD4BF', // teal-400
  '#C084FC', // purple-400
  '#4ADE80', // green-400
  '#FB7185', // rose-400
  '#38BDF8', // sky-400
  '#22D3EE', // cyan-400
  '#E879F9', // fuchsia-400
  '#A3E635', // lime-400
] as const;

function isCssHexColor(value: string): boolean {
  return /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/.test(value);
}

/** Schema-matched accent hex for calendar event chips (`--ec-event-color`). */
export function getSchemaChipAccentColor(
  schemaId: string | undefined | null,
  preferred?: string | null,
): string {
  const raw = String(preferred ?? '').trim();
  if (isCssHexColor(raw)) return raw;

  const name = getSchemaPastelColorName(schemaId, preferred);
  const namedIdx = (SCHEMA_PASTEL_NAMES as readonly string[]).indexOf(name);
  if (namedIdx >= 0) return SCHEMA_CHIP_ACCENT_COLORS[namedIdx]!;

  const key = String(schemaId ?? '').trim() || 'unknown-schema';
  const idx = hashString(key) % SCHEMA_CHIP_ACCENT_COLORS.length;
  return SCHEMA_CHIP_ACCENT_COLORS[idx]!;
}

/** Dark readable ink for icons/labels on light washes. */
export function getSchemaInkColor(schemaId: string | undefined | null): string {
  const accent = getSchemaColorByHash(schemaId);
  return `color-mix(in srgb, ${accent} 42%, #0f172a 58%)`;
}

/** Soft chip background that keeps contrast with ink. */
export function getSchemaWashColor(schemaId: string | undefined | null): string {
  const accent = getSchemaColorByHash(schemaId);
  return `color-mix(in srgb, ${accent} 32%, white)`;
}

/** Soft wash for mega-calendar event cards (light surfaces). */
export function getSchemaCardGradient(schemaId: string | undefined | null): string {
  const accent = getSchemaColorByHash(schemaId);
  return `linear-gradient(160deg, ${accent} 0%, color-mix(in srgb, ${accent} 35%, white) 100%)`;
}

/** Dark-mode wash that keeps schema hue without washing out text. */
export function getSchemaCardGradientDark(schemaId: string | undefined | null): string {
  const accent = getSchemaColorByHash(schemaId);
  return `linear-gradient(160deg, color-mix(in srgb, ${accent} 28%, #0f172a) 0%, #0f172a 100%)`;
}
