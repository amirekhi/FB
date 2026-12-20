import type {
  SerializationCalendar,
  SerializationPatternSegment,
  SerializationPatternTokenId,
  SerializationResetTokenId,
  SerializationStrategy,
} from '../types/form-schema';
import { resolveFromTranslationsArray } from '@/gradian-ui/shared/utils/translation-utils';

/** Schema codes are always derived from the English singular label. */
export const SCHEMA_CODE_LABEL_LANG = 'en';

export const DEFAULT_SEQ_LENGTH = 4;

export const SERIALIZATION_PATTERN_TOKENS: Array<{
  id: SerializationPatternTokenId;
  label: string;
  description?: string;
}> = [
  { id: 'companyCode', label: 'Company Code', description: '{companyCode}' },
  { id: 'schemaCode', label: 'Schema Code', description: '{schemaCode}' },
  { id: 'entityTypeCode', label: 'Entity Type Code', description: '{entityTypeCode}' },
  { id: 'yearLetter', label: 'Year Letter', description: '{yearLetter}' },
  { id: 'yearCode', label: 'Year Code', description: '{yearCode} (alias of yearLetter)' },
  { id: 'year', label: 'Year', description: '{year}' },
  { id: 'year2', label: 'Year (2-digit)', description: '{year2}' },
  { id: 'month', label: 'Month', description: '{month}' },
  { id: 'day', label: 'Day', description: '{day}' },
  { id: 'dayOfYear', label: 'Day of Year', description: '{dayOfYear} (001–366, shamsi or gregorian)' },
  { id: 'seq', label: 'Sequence', description: '{seq:N}' },
];

export const SERIALIZATION_RESET_TOKENS: Array<{
  id: SerializationResetTokenId;
  label: string;
}> = [
  { id: 'company', label: 'Company Code' },
  { id: 'year', label: 'Year' },
  { id: 'month', label: 'Month' },
  { id: 'day', label: 'Day' },
];

/** Unified draggable palette — each item may target pattern, reset, or both. */
export const SERIALIZATION_PALETTE_ITEMS: Array<{
  id: string;
  label: string;
  patternToken?: SerializationPatternTokenId;
  resetToken?: SerializationResetTokenId;
}> = [
  { id: 'companyCode', label: 'Company Code', patternToken: 'companyCode', resetToken: 'company' },
  { id: 'schemaCode', label: 'Schema Code', patternToken: 'schemaCode' },
  { id: 'entityTypeCode', label: 'Entity Type Code', patternToken: 'entityTypeCode' },
  { id: 'yearLetter', label: 'Year Letter', patternToken: 'yearLetter' },
  { id: 'yearCode', label: 'Year Code', patternToken: 'yearCode' },
  { id: 'year', label: 'Year', patternToken: 'year', resetToken: 'year' },
  { id: 'year2', label: 'Year (2-digit)', patternToken: 'year2' },
  { id: 'month', label: 'Month', patternToken: 'month', resetToken: 'month' },
  { id: 'day', label: 'Day', patternToken: 'day', resetToken: 'day' },
  { id: 'dayOfYear', label: 'Day of Year', patternToken: 'dayOfYear' },
  { id: 'seq', label: 'Sequence', patternToken: 'seq' },
];

export function paletteItemDragId(itemId: string): string {
  return `palette:${itemId}`;
}

export function parsePaletteDragId(
  activeId: string,
): (typeof SERIALIZATION_PALETTE_ITEMS)[number] | null {
  if (!activeId.startsWith('palette:')) return null;
  const itemId = activeId.slice('palette:'.length);
  return SERIALIZATION_PALETTE_ITEMS.find((item) => item.id === itemId) ?? null;
}

const PATTERN_TOKEN_IDS = new Set<string>(SERIALIZATION_PATTERN_TOKENS.map((t) => t.id));
const RESET_TOKEN_IDS = new Set<string>(SERIALIZATION_RESET_TOKENS.map((t) => t.id));

export const DEFAULT_SERIALIZATION_STRATEGY: SerializationStrategy = {
  companyIdFree: false,
  pattern: '{schemaCode}-{yearLetter}-{seq:4}',
  calendar: 'gregorian',
  resetStrategy: ['company', 'year'],
};

function wordToCodePart(word: string): string {
  const parts = word.split(/(?=[A-Z])/).filter((p) => p.length > 0);
  if (parts.length > 1) {
    return parts.map((p) => (p[0] ?? '').toUpperCase()).join('');
  }
  const caps = [...word].filter((c) => c >= 'A' && c <= 'Z');
  if (caps.length > 1) return caps.join('');
  return (word[0] ?? '').toUpperCase();
}

/** Uppercase acronym from a human-readable label, clamped to 2–4 chars. */
export function generateUppercaseAcronym(label: string | null | undefined): string {
  const cleaned = String(label ?? '').trim();
  if (!cleaned) return '';

  const words = cleaned.split(/[\s_-]+/).filter(Boolean);
  let code = words.map(wordToCodePart).join('');

  if (code.length < 2) {
    code = cleaned.replace(/[^a-zA-Z]/g, '').toUpperCase();
  }
  if (code.length < 2 && code.length === 1) {
    code = `${code}${code}`;
  }
  return code.slice(0, 4);
}

export const generateSchemaCodeFromSingularName = generateUppercaseAcronym;

/** Resolve singular name for schema code — always English, never the active UI language. */
export function resolveSingularNameForSchemaCode(
  singularName: string | undefined,
  singularNameTranslations?: Array<Record<string, string>>,
): string {
  const fromEnglish = resolveFromTranslationsArray(
    singularNameTranslations,
    SCHEMA_CODE_LABEL_LANG,
    SCHEMA_CODE_LABEL_LANG,
  );
  if (fromEnglish) return fromEnglish;
  return String(singularName ?? '').trim();
}

export function generateSchemaCodeFromSchemaSingularName(
  singularName: string | undefined,
  singularNameTranslations?: Array<Record<string, string>>,
): string {
  return generateSchemaCodeFromSingularName(
    resolveSingularNameForSchemaCode(singularName, singularNameTranslations),
  );
}

function normalizePatternBraces(pattern: string): string {
  return pattern
    .replace(/\{\{(\w+):(\d+)\}\}/g, '{$1:$2}')
    .replace(/\{\{(\w+)\}\}/g, '{$1}');
}

function formatTokenSegment(token: SerializationPatternTokenId, seqLength?: number): string {
  if (token === 'seq') {
    const n = seqLength ?? DEFAULT_SEQ_LENGTH;
    return `{seq:${n}}`;
  }
  if (token === 'dayOfYear' && seqLength != null) {
    return `{dayOfYear:${seqLength}}`;
  }
  return `{${token}}`;
}

export function compilePatternSegments(
  segments: SerializationPatternSegment[],
  defaultSeqLength: number = DEFAULT_SEQ_LENGTH,
): string {
  return segments
    .map((seg) => {
      if (seg.type === 'text') return seg.value;
      const length =
        seg.seqLength != null
          ? seg.seqLength
          : seg.token === 'seq'
            ? defaultSeqLength
            : undefined;
      return formatTokenSegment(seg.token, length);
    })
    .join('');
}

const TOKEN_REGEX = /\{(\w+)(?::(\d+))?\}/g;

export function parsePatternString(pattern: string): SerializationPatternSegment[] {
  const normalized = normalizePatternBraces(pattern);
  const segments: SerializationPatternSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const re = new RegExp(TOKEN_REGEX.source, 'g');
  while ((match = re.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: normalized.slice(lastIndex, match.index) });
    }
    const rawId = match[1];
    const seqLen = match[2] ? Number(match[2]) : undefined;
    if (PATTERN_TOKEN_IDS.has(rawId)) {
      const token = rawId as SerializationPatternTokenId;
      segments.push({
        type: 'token',
        token,
        ...((token === 'seq' || token === 'dayOfYear') && seqLen != null
          ? { seqLength: seqLen }
          : {}),
      });
    } else {
      segments.push({ type: 'text', value: match[0] });
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < normalized.length) {
    segments.push({ type: 'text', value: normalized.slice(lastIndex) });
  }

  if (segments.length === 0 && normalized) {
    segments.push({ type: 'text', value: normalized });
  }

  return segments;
}

export function normalizeSerializationStrategy(raw: unknown): SerializationStrategy {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SERIALIZATION_STRATEGY };
  }

  const obj = raw as Record<string, unknown>;
  let pattern = typeof obj.pattern === 'string' ? normalizePatternBraces(obj.pattern) : DEFAULT_SERIALIZATION_STRATEGY.pattern;

  if (!pattern && Array.isArray(obj.patternSegments)) {
    pattern = compilePatternSegments(obj.patternSegments as SerializationPatternSegment[]);
  }

  const calendar: SerializationCalendar =
    obj.calendar === 'shamsi' ? 'shamsi' : 'gregorian';

  const resetStrategy = Array.isArray(obj.resetStrategy)
    ? obj.resetStrategy.filter(
        (t): t is SerializationResetTokenId =>
          typeof t === 'string' && RESET_TOKEN_IDS.has(t),
      )
    : [...DEFAULT_SERIALIZATION_STRATEGY.resetStrategy];

  return {
    companyIdFree: obj.companyIdFree === true,
    pattern: pattern || DEFAULT_SERIALIZATION_STRATEGY.pattern,
    calendar,
    resetStrategy,
  };
}

export function patternHasSeqToken(pattern: string): boolean {
  const normalized = normalizePatternBraces(pattern);
  return /\{seq(?::\d+)?\}/.test(normalized);
}

export function getDefaultSeqLengthFromPattern(pattern: string): number {
  const normalized = normalizePatternBraces(pattern);
  const match = normalized.match(/\{seq:(\d+)\}/);
  if (match) return Number(match[1]) || DEFAULT_SEQ_LENGTH;
  if (/\{seq\}/.test(normalized)) return DEFAULT_SEQ_LENGTH;
  return DEFAULT_SEQ_LENGTH;
}

export function buildSerializationStrategyForSave(draft: {
  companyIdFree: boolean;
  calendar: SerializationCalendar;
  resetStrategy: SerializationResetTokenId[];
  patternSegments: SerializationPatternSegment[];
  defaultSeqLength?: number;
}): SerializationStrategy {
  return {
    companyIdFree: draft.companyIdFree,
    calendar: draft.calendar,
    resetStrategy: draft.resetStrategy,
    pattern: compilePatternSegments(
      draft.patternSegments,
      draft.defaultSeqLength ?? DEFAULT_SEQ_LENGTH,
    ),
  };
}

export function createSegmentId(): string {
  return `seg-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
