import type { GenoraFenceMeta } from './genora-types';

/**
 * Parse ```genora-form fence meta: schemaId=... instanceId=...
 * Accepts className language suffix leftover or node.data.meta.
 */
export function parseGenoraFormFenceMeta(meta: string | undefined | null): GenoraFenceMeta {
  if (!meta?.trim()) return {};
  const out: GenoraFenceMeta = {};
  const schemaMatch = /(?:^|\s)schemaId=([^\s]+)/i.exec(meta);
  const instanceMatch = /(?:^|\s)instanceId=([^\s]+)/i.exec(meta);
  if (schemaMatch) out.schemaId = schemaMatch[1].trim();
  if (instanceMatch) out.instanceId = instanceMatch[1].trim();
  return out;
}

/**
 * Extract fence meta after `language-genora-form` from a react-markdown code node.
 */
export function extractGenoraFormFenceMeta(node: unknown): string | undefined {
  if (!node || typeof node !== 'object') return undefined;
  const n = node as {
    data?: { meta?: unknown };
    properties?: { className?: string | string[] };
  };
  if (n.data?.meta != null) {
    const meta = String(n.data.meta).trim();
    if (meta) return meta;
  }
  const className = n.properties?.className;
  const classNameStr = Array.isArray(className) ? className.join(' ') : String(className ?? '');
  // Some parsers leave meta as extra tokens after language-genora-form
  const m = /language-genora-form\s+(.+)$/i.exec(classNameStr);
  if (m?.[1]) return m[1].trim();
  return undefined;
}

export function isGenoraFormCodeBlock(language: string | undefined | null): boolean {
  const lang = (language ?? '').toLowerCase().trim();
  return lang === 'genora-form' || lang.startsWith('genora-form');
}

export function looksLikeSchemaDsl(text: string): boolean {
  return /^\s*schema\s+[a-zA-Z0-9_-]+/m.test(text);
}

function createGenoraFormFenceRe(): RegExp {
  // Fresh instance each call — a shared /g regex leaves lastIndex and breaks matchAll.
  // Meta must stay on the fence opener line ([ \t]+…); \s would swallow the schema line.
  return /```[ \t]*genora-form(?:[ \t]+[^\n`]*)?\r?\n([\s\S]*?)```/gi;
}

/**
 * Extract all inline schema DSL blocks from AI/markdown text
 * (each ```genora-form``` fence, or a single raw `schema …` body).
 * Values-only fences are ignored. Order matches document order.
 */
export function extractAllGenoraFormSchemaDslFromText(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const dslList: string[] = [];
  for (const match of trimmed.matchAll(createGenoraFormFenceRe())) {
    const body = match[1]?.trim();
    if (!body) continue;
    const { dsl } = splitGenoraFormBody(body);
    if (looksLikeSchemaDsl(dsl)) {
      dslList.push(dsl);
    }
  }
  if (dslList.length > 0) return dslList;

  if (looksLikeSchemaDsl(trimmed)) {
    const { dsl } = splitGenoraFormBody(trimmed);
    return [dsl];
  }

  return [];
}

/**
 * Extract inline schema DSL from AI/markdown text (```genora-form``` fence or raw `schema …` body).
 * Returns null when no schema DSL is present. Values-only fences are ignored.
 * When multiple fences exist, returns the last schema DSL (single-edit callers).
 */
export function extractGenoraFormSchemaDslFromText(text: string): string | null {
  const dslList = extractAllGenoraFormSchemaDslFromText(text);
  if (dslList.length === 0) return null;
  return dslList[dslList.length - 1] ?? null;
}

/**
 * Split a genora-form fence body into inline schema DSL and an optional `values …` block.
 */
export function splitGenoraFormBody(body: string): { dsl: string; valuesText: string } {
  if (!looksLikeSchemaDsl(body)) return { dsl: body, valuesText: '' };
  const match = /^\s*values\s+/m.exec(body);
  if (match?.index == null) return { dsl: body, valuesText: '' };
  const dsl = body.slice(0, match.index).trimEnd();
  const valuesText = body.slice(match.index).trim();
  return { dsl, valuesText };
}
