import type { GenoraParseResult, GenoraValuesDoc } from './genora-types';

function quote(value: string): string {
  const escaped = value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `"${escaped}"`;
}

function needsQuotes(value: string): boolean {
  return /\s/.test(value) || value.includes('"') || value === '' || /[,:]/.test(value);
}

function formatScalar(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean' || typeof value === 'number') return String(value);
  if (typeof value === 'object') {
    // Picker / relation object → prefer id
    const obj = value as Record<string, unknown>;
    if (typeof obj.id === 'string' || typeof obj.id === 'number') {
      const id = String(obj.id);
      const label =
        typeof obj.label === 'string'
          ? obj.label
          : typeof obj.title === 'string'
            ? obj.title
            : typeof obj.name === 'string'
              ? obj.name
              : undefined;
      return label ? quote(`${id}|${label}`) : needsQuotes(id) ? quote(id) : id;
    }
    try {
      return quote(JSON.stringify(value));
    } catch {
      return quote(String(value));
    }
  }
  const s = String(value);
  return needsQuotes(s) ? quote(s) : s;
}

function formatValue(value: unknown): string {
  if (Array.isArray(value)) {
    if (value.length === 0) return '';
    // Multi-select / tags: prefer id list
    const parts = value.map((item) => {
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        if (obj.id != null) return String(obj.id);
        if (obj.value != null) return String(obj.value);
      }
      return String(item);
    });
    return parts.join(',');
  }
  return formatScalar(value);
}

/**
 * Serialize field→value map to a token-light Genora values document.
 */
export function toValuesText(
  schemaId: string,
  values: Record<string, unknown>,
  instanceId?: string,
): string {
  const header = instanceId?.trim()
    ? `values ${schemaId}@${instanceId.trim()}`
    : `values ${schemaId}`;
  const lines: string[] = [header];
  for (const [key, value] of Object.entries(values ?? {})) {
    if (value === undefined) continue;
    if (key === 'id' || key.startsWith('_')) continue;
    lines.push(`  ${key} ${formatValue(value)}`);
  }
  return `${lines.join('\n').trimEnd()}\n`;
}

function unquote(raw: string): string {
  const s = raw.trim();
  if (s.startsWith('"') && s.endsWith('"') && s.length >= 2) {
    return s
      .slice(1, -1)
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, '\\');
  }
  return s;
}

function parseValueToken(raw: string): unknown {
  const token = raw.trim();
  if (!token) return '';
  if (token === 'null') return null;
  if (token === 'true') return true;
  if (token === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(token)) return Number(token);
  if (token.includes(',') && !token.startsWith('"')) {
    return token.split(',').map((p) => p.trim()).filter(Boolean);
  }
  const unq = unquote(token);
  if (unq.includes('|')) {
    const [id, ...rest] = unq.split('|');
    return { id, label: rest.join('|') };
  }
  return unq;
}

/**
 * Parse a Genora values document into { schemaId, instanceId?, values }.
 * Also accepts bare field lines without a `values` header (uses schemaIdFallback).
 */
export function fromValuesText(
  text: string,
  schemaIdFallback?: string,
): GenoraParseResult<GenoraValuesDoc> {
  const raw = text.replace(/\r\n/g, '\n').trim();
  if (!raw && !schemaIdFallback) {
    return { ok: false, error: 'Empty values document' };
  }

  const lines = raw ? raw.split('\n') : [];
  let schemaId = schemaIdFallback?.trim() || '';
  let instanceId: string | undefined;
  const values: Record<string, unknown> = {};
  let started = !raw;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (!started || trimmed.startsWith('values ')) {
      if (trimmed.startsWith('values ')) {
        const rest = trimmed.slice('values '.length).trim();
        const at = rest.indexOf('@');
        if (at >= 0) {
          schemaId = rest.slice(0, at).trim();
          instanceId = rest.slice(at + 1).trim() || undefined;
        } else {
          schemaId = rest;
        }
        started = true;
        continue;
      }
      // Bare field lines without header
      started = true;
    }

    const m = /^([a-zA-Z_][a-zA-Z0-9_]*)\s+(.*)$/.exec(trimmed);
    if (!m) {
      // allow `fieldName` alone → empty string
      const bare = /^([a-zA-Z_][a-zA-Z0-9_]*)$/.exec(trimmed);
      if (bare) {
        values[bare[1]] = '';
        continue;
      }
      return { ok: false, error: `Invalid values line ${i + 1}: ${trimmed}` };
    }
    values[m[1]] = parseValueToken(m[2]);
  }

  if (!schemaId) {
    return { ok: false, error: 'Missing schemaId in values document' };
  }

  return { ok: true, data: { schemaId, instanceId, values } };
}
