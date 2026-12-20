/**
 * Shared encoder + decoder for Gradian barcode payloads.
 *
 * Payload grammar: `gradian:<schemaId>:<entityId>`
 *   - Exactly 3 segments, ':' as delimiter.
 *   - Namespace literal is the lowercase string 'gradian'.
 *   - schemaId & entityId: alphanumeric with limited punctuation, bounded length.
 *
 * This module is the single source of truth for both the label encoder
 * (`/barcode` page) and the scanner decoder (`GradianSchemaEntityBadge`).
 * Keeping the grammar co-located prevents the two sides from drifting.
 *
 * Security note: barcode input is treated as hostile. Strict validation here
 * means downstream code (URL construction, API calls) can rely on the shape.
 */

/** Lowercase namespace prefix for every Gradian-emitted payload. */
export const GRADIAN_PAYLOAD_NAMESPACE = 'gradian';

/** Max length for either schemaId or entityId. Defense against pathological payloads. */
const SEGMENT_MAX_LEN = 128;

/**
 * Allowed characters per segment.
 * - Must start with alphanumeric.
 * - Allowed thereafter: alphanumeric + `.`, `_`, `-`.
 * - `:` is explicitly NOT allowed (it's the delimiter).
 */
const SEGMENT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export interface GradianPayload {
  schemaId: string;
  entityId: string;
}

/** Encode a payload. Used by the label generator on `/barcode`. */
export function encodeGradianPayload(schemaId: string, entityId: string): string {
  return `${GRADIAN_PAYLOAD_NAMESPACE}:${schemaId}:${entityId}`;
}

/**
 * Parse a payload. Returns `null` when the shape does not match.
 * Pure and side-effect free — safe to call from `useMemo`.
 */
export function parseGradianPayload(raw: unknown): GradianPayload | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;

  const parts = trimmed.split(':');
  if (parts.length !== 3) return null;

  const [ns, schemaId, entityId] = parts;
  if (ns !== GRADIAN_PAYLOAD_NAMESPACE) return null;

  if (
    schemaId.length === 0 ||
    schemaId.length > SEGMENT_MAX_LEN ||
    !SEGMENT_PATTERN.test(schemaId)
  ) {
    return null;
  }
  if (
    entityId.length === 0 ||
    entityId.length > SEGMENT_MAX_LEN ||
    !SEGMENT_PATTERN.test(entityId)
  ) {
    return null;
  }

  return { schemaId, entityId };
}

/** Predicate form for quick checks (e.g. in render gates). */
export function isGradianPayload(raw: unknown): boolean {
  return parseGradianPayload(raw) !== null;
}
