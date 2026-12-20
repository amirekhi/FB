/**
 * Safe form logging — field names and truncated previews only (no full payloads).
 */

const SENSITIVE_FIELD_PATTERN =
  /password|token|secret|apikey|api_key|credential|ssn|passport|skip_key/i;

const MAX_PREVIEW_CHARS = 80;

function truncatePreview(raw: string): string {
  if (raw.length <= MAX_PREVIEW_CHARS) return raw;
  return `${raw.slice(0, MAX_PREVIEW_CHARS)}…`;
}

function valueTypeLabel(value: unknown): string {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (Array.isArray(value)) return `array[${value.length}]`;
  if (typeof value === 'object') return 'object';
  return typeof value;
}

/**
 * Single field change log line — name, type, optional truncated preview.
 */
export function formatFormFieldLog(fieldName: string, value: unknown): string {
  if (SENSITIVE_FIELD_PATTERN.test(fieldName)) {
    return `field="${fieldName}" type=${valueTypeLabel(value)} value=[REDACTED]`;
  }
  if (value === null || value === undefined) {
    return `field="${fieldName}" type=${valueTypeLabel(value)}`;
  }
  if (typeof value === 'string') {
    return `field="${fieldName}" type=string preview="${truncatePreview(value)}"`;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return `field="${fieldName}" type=${typeof value} value=${String(value)}`;
  }
  if (Array.isArray(value)) {
    return `field="${fieldName}" type=array length=${value.length}`;
  }
  if (typeof value === 'object') {
    const keys = Object.keys(value as object);
    return `field="${fieldName}" type=object keys=[${keys.slice(0, 8).join(', ')}${keys.length > 8 ? ', …' : ''}]`;
  }
  return `field="${fieldName}" type=${valueTypeLabel(value)}`;
}

/**
 * Submit-time summary — field names only, no values.
 */
export function formatFormValuesSummary(values: Record<string, unknown> | null | undefined): string {
  if (!values || typeof values !== 'object') {
    return 'fields=[]';
  }
  const names = Object.keys(values).sort();
  return `fieldCount=${names.length} fields=[${names.join(', ')}]`;
}
