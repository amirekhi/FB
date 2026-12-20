/** Client-safe — do not import server-only modules. */
const WHITEBOARDS_SCHEMA_ID = 'whiteboards';

function optionValueToString(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value) && value.length > 0) {
    const first = value[0];
    if (first && typeof first === 'object' && !Array.isArray(first)) {
      const v = Object.values(first)[0];
      if (typeof v === 'string') return v;
    }
  }
  if (typeof value === 'object' && !Array.isArray(value)) {
    const v = Object.values(value)[0];
    if (typeof v === 'string') return v;
  }
  return String(value);
}

function extractIdFromRelatedRoute(value: unknown, expectedSchemaId: string): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const routePrefix = `/page/${expectedSchemaId}/`;
  const idx = trimmed.indexOf(routePrefix);
  if (idx === -1) return null;
  const afterPrefix = trimmed.slice(idx + routePrefix.length);
  const targetId = afterPrefix.split(/[/?#]/)[0]?.trim();
  return targetId ? targetId : null;
}

/**
 * Resolve a whiteboard field value to a single whiteboards row id.
 */
export function resolveWhiteboardFieldId(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return '';
    return extractIdFromRelatedRoute(trimmed, WHITEBOARDS_SCHEMA_ID) ?? trimmed;
  }
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      const id = resolveWhiteboardFieldId(item);
      if (id) return id;
    }
    return '';
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const candidate =
      optionValueToString(record.id) ||
      optionValueToString(record.value) ||
      optionValueToString(record.whiteboardId) ||
      optionValueToString(record.route) ||
      optionValueToString(record.relatedRoute) ||
      optionValueToString(record.url);
    if (!candidate) return '';
    return extractIdFromRelatedRoute(candidate, WHITEBOARDS_SCHEMA_ID) ?? candidate;
  }
  return '';
}
