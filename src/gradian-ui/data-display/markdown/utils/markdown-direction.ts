/** Forced document direction override for viewer + PDF/Word export. */
export type MarkdownDirOverride = 'auto' | 'rtl' | 'ltr';

/** Resolved body direction used by PDF layout CSS. */
export type MarkdownBodyDir = 'rtl' | 'ltr' | 'auto';

/**
 * Map an AI output-language code to a forced document direction.
 * Prefer rtl/ltr over `auto` for agent runs; callers may still allow Auto in the toolbox.
 */
export function resolveMarkdownDirFromLanguage(
  language?: string | null,
): Exclude<MarkdownDirOverride, 'auto'> {
  const code = String(language ?? '')
    .trim()
    .toLowerCase();
  if (!code || code === 'text') return 'ltr';
  // Keep in sync with language-utils RTL_LANGS (ar, fa).
  if (code === 'ar' || code === 'fa' || code === 'he' || code === 'ur') return 'rtl';
  return 'ltr';
}

/**
 * Resolve effective body direction from optional user override + content probe.
 */
export function resolveEffectiveMarkdownBodyDir(
  override: MarkdownDirOverride | undefined,
  detected: 'rtl' | 'auto',
): MarkdownBodyDir {
  if (override === 'rtl' || override === 'ltr') return override;
  return detected;
}

/** Arabic, Hebrew, Persian, and related RTL scripts. */
const RTL_SCRIPT_RE = /[\u0590-\u08FF]/;

/** Strip bidi control marks so they cannot fake the first strong character. */
const BIDI_MARKS_RE = /[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

/** First word: letters or numbers (Unicode-aware). */
const FIRST_WORD_RE = /[\p{L}\p{N}]+/u;

/** Leading ```analytics … ``` fence (LTR YAML — must not drive document direction). */
const LEADING_ANALYTICS_FENCE_RE = /^```analytics[^\n]*\r?\n[\s\S]*?\r?\n```\s*/;

export function containsRtlScript(text: string): boolean {
  return RTL_SCRIPT_RE.test(text);
}

/**
 * Block / line direction from the first word only (not “any RTL in the paragraph”).
 * Skips leading whitespace, punctuation, and bidi marks.
 */
export function resolveDirFromFirstWord(text: string): 'rtl' | 'ltr' {
  const cleaned = text.replace(BIDI_MARKS_RE, '');
  const match = cleaned.match(FIRST_WORD_RE);
  if (!match) return 'ltr';
  return containsRtlScript(match[0]) ? 'rtl' : 'ltr';
}

/**
 * Per hard-newline row: direction from that row’s first word.
 * Soft-wrapped visual lines still share their hard-row base direction.
 */
export function resolveDirFromFirstLineWord(text: string): 'rtl' | 'ltr' {
  const firstLine = text.replace(BIDI_MARKS_RE, '').split(/\r?\n/).find((line) => {
    return FIRST_WORD_RE.test(line);
  });
  return resolveDirFromFirstWord(firstLine ?? '');
}

/** Remove a leading analytics embed fence so prose after it drives RTL detection. */
export function stripLeadingAnalyticsFence(text: string): string {
  return text.trimStart().replace(LEADING_ANALYTICS_FENCE_RE, '');
}

function rtlProbeText(text: string): string {
  const trimmed = text.trimStart();
  if (trimmed.startsWith('```analytics')) {
    return stripLeadingAnalyticsFence(trimmed);
  }
  return text;
}

/** Document / editor direction — explicit RTL when prose contains RTL script. */
export function resolveMarkdownContentDir(text: string): 'rtl' | 'auto' {
  return containsRtlScript(rtlProbeText(text)) ? 'rtl' : 'auto';
}

/** @deprecated Use {@link resolveMarkdownContentDir}. */
export const resolveDocumentDir = resolveMarkdownContentDir;

export function resolveMarkdownContentDirFromParts(
  parts: Array<string | undefined | null>,
): 'rtl' | 'auto' {
  const combined = parts.filter(Boolean).join('\n');
  return resolveMarkdownContentDir(combined);
}

/** @deprecated Use {@link resolveMarkdownContentDirFromParts}. */
export const resolvePdfDocumentDir = resolveMarkdownContentDirFromParts;
