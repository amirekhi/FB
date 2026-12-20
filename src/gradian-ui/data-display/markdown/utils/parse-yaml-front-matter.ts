import yaml from 'js-yaml';
import { canonicalizeTypedMarkdownFences } from './canonicalize-typed-markdown-fences.util';

export type YamlFrontMatterData = Record<string, unknown>;

export interface SplitMarkdownFrontMatterResult {
  /** Parsed front matter object, or null when absent or invalid. */
  frontMatter: YamlFrontMatterData | null;
  /** Markdown body with the front matter block removed. */
  body: string;
  /** Raw YAML between delimiters, when present. */
  rawYaml: string | null;
}

const FRONT_MATTER_BLOCK_RE = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const OPEN_FENCED_FRONT_MATTER_RE =
  /^---\r?\n+(?:```(?:yaml|yml)?\s*\r?\n([\s\S]*?)\r?\n```\s*)(?:\r?\n---\s*)?(?:\r?\n([\s\S]*))?$/i;
const LOOSE_YAML_KV_LINE_RE = /^([\p{L}\p{N}_][\p{L}\p{N}_-]*):\s*(.*)$/u;

/** Strip optional markdown code fences wrapping YAML (common in LLM-generated docs). */
export function unwrapYamlCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:yaml|yml)?\s*\r?\n([\s\S]*?)\r?\n```\s*$/i);
  if (fenceMatch) {
    return fenceMatch[1]?.trim() ?? trimmed;
  }
  return trimmed;
}

function parseYamlFrontMatterBlock(rawYaml: string, body: string, fallback: string): SplitMarkdownFrontMatterResult {
  const normalizedYaml = unwrapYamlCodeFence(rawYaml);
  if (!normalizedYaml) {
    return { frontMatter: null, body, rawYaml: null };
  }

  try {
    const parsed = yaml.load(normalizedYaml, { schema: yaml.FAILSAFE_SCHEMA });
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { frontMatter: null, body: fallback, rawYaml: normalizedYaml };
    }
    return { frontMatter: parsed as YamlFrontMatterData, body, rawYaml: normalizedYaml };
  } catch {
    return { frontMatter: null, body: fallback, rawYaml: normalizedYaml };
  }
}

function splitDelimitedFrontMatter(content: string): SplitMarkdownFrontMatterResult | null {
  const match = content.match(FRONT_MATTER_BLOCK_RE);
  if (match) {
    const rawYaml = match[1]?.trim() ?? '';
    const body = content.slice(match[0].length).replace(/^\s+/, '');
    return parseYamlFrontMatterBlock(rawYaml, body, content);
  }

  const fencedOpen = content.match(OPEN_FENCED_FRONT_MATTER_RE);
  if (fencedOpen?.[1]?.includes(':')) {
    const rawYaml = fencedOpen[1].trim();
    const body = (fencedOpen[2] ?? '').replace(/^\s+/, '');
    const result = parseYamlFrontMatterBlock(rawYaml, body, content);
    if (result.frontMatter) {
      return result;
    }
  }

  return null;
}

/**
 * Detect YAML key/value lines at the top when Milkdown strips `---` delimiters.
 */
function splitLooseYamlFrontMatter(content: string): SplitMarkdownFrontMatterResult | null {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const yamlLines: string[] = [];
  let index = 0;

  while (index < lines.length && !lines[index]?.trim()) {
    index += 1;
  }

  while (index < lines.length) {
    const trimmed = lines[index]?.trim() ?? '';
    if (!trimmed) {
      break;
    }
    if (/^#{1,6}\s/.test(trimmed)) {
      break;
    }

    const match = trimmed.match(LOOSE_YAML_KV_LINE_RE);
    if (!match) {
      break;
    }

    yamlLines.push(`${match[1]}: ${match[2]}`);
    index += 1;
  }

  if (yamlLines.length < 2) {
    return null;
  }

  const rawYaml = yamlLines.join('\n');
  const body = lines.slice(index).join('\n').replace(/^\s+/, '');
  return parseYamlFrontMatterBlock(rawYaml, body, content);
}

/**
 * Split YAML front matter from markdown content.
 * Returns the original content as body when no valid block is found.
 */
export function splitMarkdownFrontMatter(content: string): SplitMarkdownFrontMatterResult {
  if (!content || typeof content !== 'string') {
    return { frontMatter: null, body: content ?? '', rawYaml: null };
  }

  const delimited = splitDelimitedFrontMatter(content);
  if (delimited?.frontMatter) {
    return delimited;
  }

  const loose = splitLooseYamlFrontMatter(content);
  if (loose?.frontMatter) {
    return loose;
  }

  return delimited ?? { frontMatter: null, body: content, rawYaml: null };
}

/** True when the document starts with a YAML front matter delimiter block. */
export function hasYamlFrontMatter(content: string): boolean {
  const value = content ?? '';
  return FRONT_MATTER_BLOCK_RE.test(value) || splitLooseYamlFrontMatter(value)?.frontMatter != null;
}

/**
 * Milkdown/Crepe does not preserve YAML front matter when serializing. Re-attach
 * front matter from the source document when the editor output omits it.
 */
export function mergeEditorMarkdownWithFrontMatter(
  sourceMarkdown: string,
  editorMarkdown: string,
  preservedRawYaml?: string | null,
): string {
  if (!editorMarkdown || typeof editorMarkdown !== 'string') {
    return sourceMarkdown;
  }

  const editorSplit = splitMarkdownFrontMatter(editorMarkdown);
  if (editorSplit.rawYaml) {
    return `---\n${editorSplit.rawYaml}\n---\n\n${editorSplit.body.trimStart()}`;
  }

  const sourceSplit = splitMarkdownFrontMatter(sourceMarkdown);
  const rawYaml = sourceSplit.rawYaml ?? preservedRawYaml?.trim() ?? null;
  if (!rawYaml) {
    return editorMarkdown;
  }

  const body = editorSplit.body.trimStart() || editorMarkdown.trimStart();
  return `---\n${rawYaml}\n---\n\n${body}`;
}

/** Markdown body for WYSIWYG editors that do not support YAML front matter blocks. */
export function getMarkdownBodyForEditor(content: string): string {
  const { rawYaml, body } = splitMarkdownFrontMatter(content);
  const editorBody = rawYaml ? body : content;
  // Crepe strips fence meta on serialize — move typed ids into body first.
  return canonicalizeTypedMarkdownFences(editorBody);
}

/** Convert camelCase / snake_case keys to readable labels. */
export function formatFrontMatterLabel(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function coerceFrontMatterNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return null;
}

export function formatFrontMatterDurationMs(
  value: unknown,
  precision?: number,
): string | null {
  const duration = coerceFrontMatterNumber(value);
  if (duration == null || duration < 0) {
    return null;
  }
  if (duration < 1000) {
    return `${duration} ms`;
  }

  const totalSeconds = duration / 1000;

  if (typeof precision === 'number' && Number.isFinite(precision) && precision >= 0) {
    if (totalSeconds < 60) {
      return `${totalSeconds.toFixed(precision)} s`;
    }
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const hasFractionalSeconds = seconds >= 10 ** -precision / 2;
    return hasFractionalSeconds
      ? `${minutes}m ${seconds.toFixed(precision)}s`
      : `${minutes}m`;
  }

  if (totalSeconds < 60) {
    return `${totalSeconds.toFixed(totalSeconds >= 10 ? 0 : 1)} s`;
  }
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.round(totalSeconds % 60);
  return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
}

export function formatFrontMatterDate(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatFrontMatterScalar(value: unknown): string {
  if (value == null) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(formatFrontMatterScalar).join(', ');
  return JSON.stringify(value);
}

export function isTestRunFrontMatter(data: YamlFrontMatterData): boolean {
  return (
    typeof data.overallStatus === 'string' &&
    coerceFrontMatterNumber(data.passed) != null &&
    coerceFrontMatterNumber(data.failed) != null
  );
}

/** Compliance / requirements docs: embedded requirement statement panel. */
export function isRequirementFrontMatter(data: YamlFrontMatterData): boolean {
  return (
    typeof data.requirementType === 'string' &&
    typeof data.statement === 'string' &&
    data.statement.trim().length > 0
  );
}

export interface FrontMatterField {
  key: string;
  label: string;
  value: unknown;
  displayValue: string;
}

/** Flatten front matter into display rows, skipping keys handled by the test-run hero layout. */
export function getGenericFrontMatterFields(
  data: YamlFrontMatterData,
  excludeKeys: ReadonlySet<string> = new Set(),
): FrontMatterField[] {
  return Object.entries(data)
    .filter(([key]) => !excludeKeys.has(key))
    .map(([key, value]) => ({
      key,
      label: formatFrontMatterLabel(key),
      value,
      displayValue: formatFrontMatterScalar(value),
    }));
}
