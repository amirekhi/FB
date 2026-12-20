import { normalizeOptionArray } from './option-normalizer';
import {
  getDefaultLanguage,
  resolveDisplayLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';

export type ForceGroupBadgeConfig = {
  id?: string;
  label: string;
  icon?: string;
  color?: string;
};

function resolveLabel(raw: unknown, lang: string, defaultLang: string): string {
  return resolveDisplayLabel(raw, lang, defaultLang).trim();
}

/** Merge stored forceGroup value with optional `_forceGroup_resolved` hydration. */
export function mergeForceGroupValue(
  forceGroup: unknown,
  forceGroupResolved?: unknown,
): unknown {
  const [stored] = normalizeOptionArray(forceGroup);
  const resolved =
    forceGroupResolved && typeof forceGroupResolved === 'object'
      ? (forceGroupResolved as Record<string, unknown>)
      : null;

  if (!stored && !resolved) return forceGroup;

  const lang = useLanguageStore.getState?.()?.language || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  const label =
    resolveLabel(stored?.label, lang, defaultLang) ||
    resolveLabel(resolved?.label ?? resolved?._resolvedLabel, lang, defaultLang) ||
    stored?.id ||
    (typeof resolved?.id === 'string' ? resolved.id : '');

  return [
    {
      ...(resolved ?? {}),
      ...(stored ?? {}),
      id: stored?.id ?? resolved?.id,
      label,
      icon:
        (typeof stored?.icon === 'string' ? stored.icon : undefined) ??
        (typeof resolved?.icon === 'string' ? resolved.icon : undefined),
      color:
        (typeof stored?.color === 'string' ? stored.color : undefined) ??
        (typeof resolved?.color === 'string' ? resolved.color : undefined),
    },
  ];
}

export function resolveForceGroupBadgeConfig(
  forceGroup: unknown,
  forceGroupResolved?: unknown,
): ForceGroupBadgeConfig | null {
  const merged = mergeForceGroupValue(forceGroup, forceGroupResolved);
  const [item] = normalizeOptionArray(merged);
  if (!item) return null;

  const lang = useLanguageStore.getState?.()?.language || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const label = resolveLabel(item.label ?? item.id, lang, defaultLang);
  if (!label) return null;

  return {
    id: item.id,
    label,
    icon: typeof item.icon === 'string' ? item.icon : undefined,
    color: typeof item.color === 'string' ? item.color : undefined,
  };
}

export function getForceIconRowProps(row: Record<string, unknown> | null | undefined) {
  if (!row) return {};
  const lang = useLanguageStore.getState?.()?.language || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const reasonRaw = row.forceReason;
  const forceReason =
    typeof reasonRaw === 'string'
      ? reasonRaw.trim() || undefined
      : resolveLabel(reasonRaw, lang, defaultLang) || undefined;
  return {
    forceReason,
    forceGroup: row.forceGroup,
    forceGroupResolved: row._forceGroup_resolved ?? row.forceGroupResolved,
  };
}
