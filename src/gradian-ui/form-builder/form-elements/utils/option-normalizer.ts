import { resolveDisplayLabel, resolveSchemaOptionLabel, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';

/** Current UI language for resolving translation arrays (e.g. [{ en: "X", fa: "Y" }]). Reacts to language change when caller re-renders after store update. */
function getLabelLanguage(): string {
  try {
    const lang = useLanguageStore.getState?.()?.getLanguage?.();
    if (lang) return lang;
  } catch {
    // ignore
  }
  return getDefaultLanguage();
}

export interface OptionLike {
  id?: string | number;
  value?: string | number;
  label?: string;
  icon?: string;
  color?: string;
  disabled?: boolean;
  [key: string]: any;
}

export type OptionValueInput = OptionLike | string | number | null | undefined;

export interface NormalizedOption extends OptionLike {
  id: string;
  value?: string;
  metadata?: Record<string, any>; // Metadata object for fields with addToReferenceMetadata: true
}

const toStringSafe = (input: string | number): string => String(input);

/** Missing ids and the literal strings produced by stringifying null/undefined. */
export const isBlankStoredId = (input: unknown): boolean => {
  if (input == null) return true;
  const text = String(input).trim();
  return text === '' || text === 'undefined' || text === 'null';
};

export const normalizeOptionId = (input: OptionValueInput): string | undefined => {
  if (input === null || input === undefined) {
    return undefined;
  }

  if (typeof input === 'string' || typeof input === 'number') {
    const id = toStringSafe(input).trim();
    return isBlankStoredId(id) ? undefined : id;
  }

  if (typeof input === 'object') {
    if ('id' in input && !isBlankStoredId(input.id)) {
      return toStringSafe(input.id as string | number).trim();
    }
    if ('value' in input && !isBlankStoredId(input.value)) {
      return toStringSafe(input.value as string | number).trim();
    }
  }

  return undefined;
};

export const normalizeOptionEntry = (input: OptionValueInput): NormalizedOption | undefined => {
  if (input === null || input === undefined) {
    return undefined;
  }

  if (typeof input === 'string' || typeof input === 'number') {
    const id = normalizeOptionId(input);
    if (!id) return undefined;
    return {
      id,
      label: id,
      value: id,
    };
  }

  if (typeof input === 'object') {
    const id = normalizeOptionId(input);
    if (!id) {
      return undefined;
    }

    const value = 'value' in input && input.value !== undefined && input.value !== null
      ? toStringSafe(input.value as string | number)
      : undefined;

    const lang = getLabelLanguage();
    const defaultLang = getDefaultLanguage();
    const usableLabel = (value: unknown): string | undefined => {
      if (value === undefined || value === null) return undefined;
      const resolved = resolveDisplayLabel(value, lang, defaultLang);
      const text = typeof resolved === 'string' ? resolved.trim() : '';
      if (!text || text === 'undefined' || text === 'null') return undefined;
      return text;
    };
    // Prefer option.translations (same as resolveSchemaFieldLabel / resolveSchemaOptionLabel),
    // then plain label — otherwise bilingual catalog options stay stuck on English `label`.
    let label: string | undefined;
    const fromSchemaOption = resolveSchemaOptionLabel(
      input as Parameters<typeof resolveSchemaOptionLabel>[0],
      lang,
      defaultLang,
    );
    if (fromSchemaOption && fromSchemaOption !== id) {
      label = fromSchemaOption;
    }
    // name/title when label + translations are absent (picker / legacy shapes)
    if (label == null || String(label).trim() === '') {
      const rawAlt =
        (input as any).name ?? (input as any).title ?? undefined;
      label = usableLabel(rawAlt);
      if (label != null && String(label).trim() !== '' && label === id) {
        label = undefined;
      }
    }
    // Person-style objects (e.g. assignedTo): build label from firstName + lastName (may be translation arrays)
    if (label == null || String(label).trim() === '') {
      const first = resolveDisplayLabel((input as any).firstName, lang, defaultLang).trim();
      const last = resolveDisplayLabel((input as any).lastName, lang, defaultLang).trim();
      if (first || last) label = [first, last].filter(Boolean).join(' ');
    }
    // Ensure label is always a string (API may return translation arrays; avoid [object Object] in UI)
    const resolvedLabel = usableLabel(label);
    const finalLabel = resolvedLabel && resolvedLabel !== id ? resolvedLabel : id;

    return {
      ...(input ?? {}),
      id,
      value,
      label: finalLabel,
    };
  }

  return undefined;
};

export const normalizeOptionArray = (input: unknown): NormalizedOption[] => {
  const rawArray = Array.isArray(input) ? input : input !== null && input !== undefined ? [input] : [];
  const seen = new Set<string>();
  const out: NormalizedOption[] = [];
  for (const entry of rawArray) {
    const normalized = normalizeOptionEntry(entry as OptionValueInput);
    if (!normalized) continue;
    // Radix SelectItem values/keys must be unique; keep first occurrence.
    if (seen.has(normalized.id)) continue;
    seen.add(normalized.id);
    out.push(normalized);
  }
  return out;
};

export const extractFirstId = (input: unknown): string | undefined => {
  const normalized = normalizeOptionArray(input);
  if (normalized.length > 0) {
    return normalized[0].id;
  }
  return normalizeOptionId(input as OptionValueInput);
};

export const extractIds = (input: unknown): string[] => {
  return normalizeOptionArray(input).map((entry) => entry.id);
};

export const extractLabels = (input: unknown): string[] => {
  return normalizeOptionArray(input)
    .map((entry) => entry.label ?? entry.id)
    .filter((label): label is string => Boolean(label && String(label).length > 0));
};

