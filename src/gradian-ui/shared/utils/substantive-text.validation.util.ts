/**
 * Substantive text validation: length/word counts that cannot be gamed with
 * spaces/tabs/punctuation padding or copy-pasted repeated sentences.
 */

export type SubstantiveTextValidationOptions = {
  minWords?: number;
  /** Fail when the same sentence (normalized) is repeated this many times. Default 2. */
  maxSentenceRepeats?: number;
  /** Fail when unique-token / total-token ratio is below this (default 0.35). */
  minUniqueWordRatio?: number;
  /** Fail when punctuation+whitespace share of raw length exceeds this (default 0.45). */
  maxNonWordCharRatio?: number;
  /** Minimum length of a sentence (in words) to count toward repetition. Default 4. */
  minSentenceWordsForRepeat?: number;
  /** When true, skip uniqueness / repetition / padding ratio checks. */
  skipAntiPadChecks?: boolean;
};

export type SubstantiveTextValidationResult = {
  isValid: boolean;
  error?: string;
  wordCount: number;
  uniqueWordCount: number;
  charCount: number;
};

const WORD_RE = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu;
const LETTER_OR_DIGIT_RE = /[\p{L}\p{N}]/gu;

/** Count only letters and digits — spaces, tabs, and punctuation do not count. */
export function substantiveCharLength(value: unknown): number {
  const text = value == null ? '' : String(value);
  if (!text) return 0;
  return (text.match(LETTER_OR_DIGIT_RE) ?? []).length;
}

export function extractSubstantiveWords(text: string): string[] {
  if (!text) return [];
  const matches = text.match(WORD_RE) ?? [];
  return matches
    .map((w) => w.toLowerCase().replace(/^['’-]+|['’-]+$/g, ''))
    .filter((w) => w.length > 0);
}

export function splitNormalizedSentences(text: string): string[] {
  const parts = String(text || '')
    .split(/[.!?؟۔…\n\r;؛]+/u)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts
    .map((s) => extractSubstantiveWords(s).join(' '))
    .filter((s) => s.length > 0);
}

/** Share of raw length that is not a letter/digit (spaces, tabs, punctuation). */
export function nonWordCharRatio(text: string): number {
  const raw = String(text || '');
  if (!raw.length) return 1;
  const substantive = substantiveCharLength(raw);
  return Math.max(0, raw.length - substantive) / raw.length;
}

export function validateSubstantiveText(
  value: unknown,
  options: SubstantiveTextValidationOptions = {},
): SubstantiveTextValidationResult {
  const minWords = options.minWords;
  const maxSentenceRepeats = options.maxSentenceRepeats ?? 2;
  const minUniqueWordRatio = options.minUniqueWordRatio ?? 0.35;
  const maxNonWordCharRatio = options.maxNonWordCharRatio ?? 0.45;
  const minSentenceWordsForRepeat = options.minSentenceWordsForRepeat ?? 4;
  const skipAntiPad = options.skipAntiPadChecks === true;

  const text = value == null ? '' : String(value);
  const words = extractSubstantiveWords(text);
  const wordCount = words.length;
  const uniqueWordCount = new Set(words).size;
  const charCount = substantiveCharLength(text);

  if (typeof minWords === 'number' && wordCount < minWords) {
    return {
      isValid: false,
      wordCount,
      uniqueWordCount,
      charCount,
      error: `Please write at least ${minWords} real words (spaces, tabs, and punctuation do not count). Currently: ${wordCount}.`,
    };
  }

  if (!skipAntiPad && text.length > 0 && nonWordCharRatio(text) > maxNonWordCharRatio) {
    return {
      isValid: false,
      wordCount,
      uniqueWordCount,
      charCount,
      error:
        'Too much padding with spaces, tabs, or punctuation. Please write substantive text.',
    };
  }

  if (skipAntiPad) {
    return { isValid: true, wordCount, uniqueWordCount, charCount };
  }

  const uniqueRatio = uniqueWordCount / Math.max(wordCount, 1);
  if (wordCount >= 8 && uniqueRatio < minUniqueWordRatio) {
    return {
      isValid: false,
      wordCount,
      uniqueWordCount,
      charCount,
      error:
        'Text looks repetitive (same words reused too often). Please describe requirements in your own varied wording.',
    };
  }

  const sentences = splitNormalizedSentences(text);
  const sentenceCounts = new Map<string, number>();
  for (const sentence of sentences) {
    const sentenceWordCount = sentence.split(/\s+/).filter(Boolean).length;
    if (sentenceWordCount < minSentenceWordsForRepeat) continue;
    sentenceCounts.set(sentence, (sentenceCounts.get(sentence) ?? 0) + 1);
  }
  for (const [, count] of sentenceCounts) {
    if (count > maxSentenceRepeats) {
      return {
        isValid: false,
        wordCount,
        uniqueWordCount,
        charCount,
        error:
          'Do not copy the same sentence repeatedly to meet the word count. Please add distinct details.',
      };
    }
  }

  if (words.length >= 15) {
    const n = 5;
    const gramCounts = new Map<string, number>();
    for (let i = 0; i <= words.length - n; i++) {
      const gram = words.slice(i, i + n).join(' ');
      gramCounts.set(gram, (gramCounts.get(gram) ?? 0) + 1);
    }
    for (const count of gramCounts.values()) {
      if (count >= 3) {
        return {
          isValid: false,
          wordCount,
          uniqueWordCount,
          charCount,
          error:
            'Repeated phrases detected. Avoid pasting the same clause multiple times.',
        };
      }
    }
  }

  return { isValid: true, wordCount, uniqueWordCount, charCount };
}
