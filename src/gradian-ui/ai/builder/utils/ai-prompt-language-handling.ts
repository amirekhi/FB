/** Single canonical form/body key for AI output language. */
export const OUTPUT_LANGUAGE_FIELD_KEY = 'outputLanguage';

/** Legacy aliases accepted when reading old/imported payloads; never written by the app. */
const LEGACY_OUTPUT_LANGUAGE_FIELD_NAMES = [
  'output-language',
  'output_language',
  'outputLanguageCode',
] as const;

/** @deprecated Prefer OUTPUT_LANGUAGE_FIELD_KEY. */
export const CANONICAL_OUTPUT_LANGUAGE_FIELD_NAMES = [OUTPUT_LANGUAGE_FIELD_KEY] as const;

/** @deprecated Prefer OUTPUT_LANGUAGE_FIELD_KEY. */
export const OUTPUT_LANGUAGE_FIELD_NAMES = CANONICAL_OUTPUT_LANGUAGE_FIELD_NAMES;

/** Generic language fields (fallback only — may be input/transcription language). */
export const FALLBACK_LANGUAGE_FIELD_NAMES = ['language', 'lang'] as const;

/** @deprecated Prefer OUTPUT_LANGUAGE_FIELD_KEY; kept for callers that iterate all keys. */
export const LANGUAGE_FIELD_NAMES = [
  OUTPUT_LANGUAGE_FIELD_KEY,
  ...LEGACY_OUTPUT_LANGUAGE_FIELD_NAMES,
  ...FALLBACK_LANGUAGE_FIELD_NAMES,
] as const;

const LANGUAGE_MAP: Record<string, string> = {
  en: 'English',
  fa: 'Persian (Farsi)',
  ar: 'Arabic',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  it: 'Italian',
  pt: 'Portuguese',
  ru: 'Russian',
  tr: 'Turkish',
  nl: 'Dutch',
  pl: 'Polish',
  cs: 'Czech',
  hu: 'Hungarian',
  ro: 'Romanian',
  bg: 'Bulgarian',
  hr: 'Croatian',
  sk: 'Slovak',
  sl: 'Slovenian',
  et: 'Estonian',
  lv: 'Latvian',
  lt: 'Lithuanian',
};

function readLanguageCode(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}

/** Shallow-merge prompt field sources (body, extra_body, formValues). Later sources win. */
export function mergePromptFieldSources(
  ...sources: Array<Record<string, any> | undefined>
): Record<string, any> {
  const merged: Record<string, any> = {};
  for (const source of sources) {
    if (source && typeof source === 'object' && !Array.isArray(source)) {
      Object.assign(merged, source);
    }
  }
  return merged;
}

function findLanguageInValues(
  values: Record<string, any>,
  fieldNames: readonly string[],
): string | undefined {
  for (const fieldName of fieldNames) {
    const code = readLanguageCode(values[fieldName]);
    if (code) return code;
  }
  return undefined;
}

/**
 * Resolve output language from form/body values.
 * Pass merged `{ ...body, ...formValues }` when both may carry `outputLanguage`.
 */
export function getOutputLanguageFromValues(
  values?: Record<string, any>,
  fallbackLanguage?: string,
  ...additionalSources: Array<Record<string, any> | undefined>
): string | undefined {
  const sources = [values, ...additionalSources].filter(
    (s): s is Record<string, any> => Boolean(s && typeof s === 'object' && !Array.isArray(s)),
  );

  for (const source of sources) {
    const code = readLanguageCode(source[OUTPUT_LANGUAGE_FIELD_KEY]);
    if (code) return code;
  }

  for (const source of sources) {
    const fromLegacy = findLanguageInValues(source, LEGACY_OUTPUT_LANGUAGE_FIELD_NAMES);
    if (fromLegacy) return fromLegacy;
  }

  for (const source of sources) {
    const fromFallback = findLanguageInValues(source, FALLBACK_LANGUAGE_FIELD_NAMES);
    if (fromFallback) return fromFallback;
  }

  return readLanguageCode(fallbackLanguage);
}

/** True when an explicit output language code should be injected into the prompt. */
export function shouldApplyOutputLanguage(language?: string): boolean {
  if (!language || typeof language !== 'string') return false;
  const normalized = language.trim().toLowerCase();
  if (!normalized || normalized === 'text') return false;
  return true;
}

export function getLanguageName(languageCode: string): string {
  return LANGUAGE_MAP[languageCode.toLowerCase()] || languageCode.toUpperCase();
}

export function buildLanguageInstruction(
  languageCode: string,
  includeTechnicalTermGuidance: boolean = true
): string {
  const normalized = languageCode.trim().toLowerCase();
  const languageName = getLanguageName(normalized);
  const base = `\n\nIMPORTANT OUTPUT LANGUAGE REQUIREMENT:
The user may provide input, questions, or context in a different language. You MUST still write your entire response in ${languageName} (${normalized.toUpperCase()}).
Do NOT match the input language unless it is the same as the required output language.
All output must be in ${languageName} (${normalized.toUpperCase()}).`;

  if (!includeTechnicalTermGuidance) {
    return base;
  }

  return `${base} This includes:
- All titles, subtitles, and headings
- All body text and descriptions
- All user-facing content

However, keep the following in English:
- Professional and technical abbreviations (e.g., API, JSON, HTTP, CSS, HTML, SQL, UUID, ID, URL)
- Industry-standard terms and acronyms (e.g., SEO, CRM, UX, UI, SDK, IDE, CLI, GMP, GLP, GDP, etc)
- Programming language keywords and syntax
- Technical specification names and standards
- Brand names and product names that are internationally recognized
- Scientific and medical terminology abbreviations

Ensure natural, fluent ${languageName} while preserving essential English technical terms.`;
}

export function appendLanguageInstructionIfNeeded(
  prompt: string,
  language?: string,
  includeTechnicalTermGuidance: boolean = true
): string {
  if (!prompt || !prompt.trim()) return prompt;
  if (!shouldApplyOutputLanguage(language)) return prompt;
  if (/IMPORTANT OUTPUT LANGUAGE REQUIREMENT/i.test(prompt)) return prompt;
  return `${prompt}${buildLanguageInstruction(language!, includeTechnicalTermGuidance)}`;
}

/** Set the canonical output language on formValues (mutates and returns `formValues`). */
export function applyOutputLanguageToFormValues(
  formValues: Record<string, any>,
  language?: string,
): Record<string, any> {
  const keysToClear = [OUTPUT_LANGUAGE_FIELD_KEY, ...LEGACY_OUTPUT_LANGUAGE_FIELD_NAMES];
  if (!shouldApplyOutputLanguage(language)) {
    for (const key of keysToClear) {
      delete formValues[key];
    }
    return formValues;
  }
  formValues[OUTPUT_LANGUAGE_FIELD_KEY] = language!.trim();
  for (const key of LEGACY_OUTPUT_LANGUAGE_FIELD_NAMES) {
    delete formValues[key];
  }
  return formValues;
}

export function buildOutputLanguagePayload(language?: string): Record<string, string> {
  if (!shouldApplyOutputLanguage(language)) return {};
  return { [OUTPUT_LANGUAGE_FIELD_KEY]: language!.trim() };
}

/** Merge outputLanguage into every todo step body before orchestration plan sync/execute. */
export function applyOutputLanguageToTodos<T extends { input?: unknown }>(
  todos: T[],
  language?: string,
): T[] {
  const langBody = buildOutputLanguagePayload(language);
  if (!Object.keys(langBody).length) return todos;

  return todos.map((todo) => {
    const input =
      todo.input && typeof todo.input === 'object' && !Array.isArray(todo.input)
        ? (todo.input as Record<string, unknown>)
        : {};
    const existingBody =
      input.body && typeof input.body === 'object' && !Array.isArray(input.body)
        ? (input.body as Record<string, unknown>)
        : {};
    return {
      ...todo,
      input: {
        ...input,
        body: { ...existingBody, ...langBody },
      },
    };
  });
}

/** Form values for orchestration / chat todo runs (always includes code when set). */
export function buildOrchestrationOutputLanguageFormValues(
  language?: string,
): Record<string, string> | undefined {
  const code = typeof language === 'string' ? language.trim() : '';
  if (!code) return undefined;
  const formValues: Record<string, string> = {};
  applyOutputLanguageToFormValues(formValues, code);
  return formValues;
}

type WithChatOutputLanguage<T extends Record<string, unknown>> = T & {
  language?: string;
  formValues?: Record<string, unknown>;
  body?: Record<string, unknown>;
};

/** Attach output language to chat/orchestrator/builder BFF request payloads. */
export function withChatOutputLanguage<T extends Record<string, unknown>>(
  request: T,
  language?: string,
): WithChatOutputLanguage<T> {
  const resolved = getOutputLanguageFromValues(
    request.formValues as Record<string, unknown> | undefined,
    language,
    request.body as Record<string, unknown> | undefined,
  );
  if (!shouldApplyOutputLanguage(resolved)) {
    return request;
  }

  const langFormValues = buildOrchestrationOutputLanguageFormValues(resolved) ?? {};
  const existingFormValues =
    request.formValues && typeof request.formValues === 'object' && !Array.isArray(request.formValues)
      ? (request.formValues as Record<string, unknown>)
      : {};
  const existingBody =
    request.body && typeof request.body === 'object' && !Array.isArray(request.body)
      ? (request.body as Record<string, unknown>)
      : {};

  return {
    ...request,
    language: resolved,
    formValues: { ...existingFormValues, ...langFormValues },
    body: { ...existingBody, ...buildOutputLanguagePayload(resolved) },
  } as WithChatOutputLanguage<T>;
}

export function extractOutputLanguageFromPrompt(prompt?: string): string | undefined {
  if (!prompt) return undefined;
  const languageInstructionPattern = /IMPORTANT OUTPUT LANGUAGE REQUIREMENT:[\s\S]*$/;
  const match = prompt.match(languageInstructionPattern);
  if (!match) return undefined;
  const languageCodeMatch = match[0].match(/\(([A-Z]{2})\)/);
  return languageCodeMatch?.[1]?.toLowerCase();
}
