'use client';

/**
 * @author: @kokonutui (adapted for Gradian)
 * @description: AI Text Loading — rotating gradient phrases
 * @website: https://kokonutui.com
 */

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { cn } from '@/lib/utils';
import { useLanguageStore } from '@/stores/language.store';

/** Plain string, translation key, or localized label map. */
export type AITextLoadingItem =
  | string
  | { translationKey: string }
  | { label: string }
  | Record<string, string>;

export type AITextLoadingProps = {
  /** Rotating phrases (strings and/or translated labels). */
  texts?: AITextLoadingItem[];
  /**
   * Translation keys resolved with the active locale.
   * Merged after `texts` when both are provided.
   */
  translationKeys?: string[];
  className?: string;
  /** Outer wrapper class (padding / alignment). */
  containerClassName?: string;
  interval?: number;
  /** Compact size for cards / form embeds. `minimal` = inline start-aligned caption. */
  size?: 'default' | 'compact' | 'minimal';
  /** Allow multi-line phrases instead of single-line truncate. */
  wrapText?: boolean;
};

const DEFAULT_TEXTS = [
  'Thinking...',
  'Processing...',
  'Analyzing...',
  'Computing...',
  'Almost...',
] as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function resolveItem(
  item: AITextLoadingItem,
  language: string,
  defaultLang: string,
): string {
  if (typeof item === 'string') {
    const trimmed = item.trim();
    if (!trimmed) return '';
    // Treat SCREAMING_SNAKE translation keys as lookup keys.
    if (/^[A-Z][A-Z0-9_]+$/.test(trimmed)) {
      const translated = getT(trimmed, language, defaultLang);
      return translated && translated !== trimmed ? translated : trimmed;
    }
    return trimmed;
  }

  if (!isPlainObject(item)) return '';

  // Normalize union members to a loose record so property checks type-check.
  const record = item as Record<string, unknown>;

  const translationKey = record.translationKey;
  if (typeof translationKey === 'string' && translationKey.trim()) {
    return getT(translationKey.trim(), language, defaultLang);
  }

  const label = record.label;
  if (typeof label === 'string' && label.trim()) {
    return label.trim();
  }

  const langHit = record[language];
  if (typeof langHit === 'string' && langHit.trim()) return langHit.trim();

  const defaultHit = record[defaultLang];
  if (typeof defaultHit === 'string' && defaultHit.trim()) return defaultHit.trim();

  const enHit = record.en;
  if (typeof enHit === 'string' && enHit.trim()) return enHit.trim();

  const first = Object.values(record).find(
    (value): value is string => typeof value === 'string' && value.trim().length > 0,
  );
  return first?.trim() ?? '';
}

export function AITextLoading({
  texts,
  translationKeys,
  className,
  containerClassName,
  interval = 1500,
  size = 'default',
  wrapText = false,
}: AITextLoadingProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const reduceMotion = useReducedMotion();

  const resolvedTexts = useMemo(() => {
    const fromTexts = (texts ?? []).map((item) => resolveItem(item, language, defaultLang));
    const fromKeys = (translationKeys ?? []).map((key) =>
      getT(key, language, defaultLang),
    );
    const merged = [...fromTexts, ...fromKeys]
      .map((value) => value.trim())
      .filter(Boolean);
    return merged.length > 0 ? merged : [...DEFAULT_TEXTS];
  }, [texts, translationKeys, language, defaultLang]);

  const [currentTextIndex, setCurrentTextIndex] = useState(0);

  useEffect(() => {
    setCurrentTextIndex(0);
  }, [resolvedTexts.join('\0')]);

  useEffect(() => {
    if (reduceMotion || resolvedTexts.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentTextIndex((prevIndex) => (prevIndex + 1) % resolvedTexts.length);
    }, interval);
    return () => clearInterval(timer);
  }, [interval, resolvedTexts.length, reduceMotion]);

  const safeIndex = currentTextIndex % resolvedTexts.length;

  return (
    <div
      className={cn(
        'flex items-center',
        size === 'default' && 'justify-center p-8',
        size === 'compact' && 'justify-center p-3',
        size === 'minimal' && 'justify-start p-0',
        containerClassName,
      )}
      role="status"
      aria-live="polite"
      aria-label={resolvedTexts[safeIndex]}
    >
      <motion.div
        animate={{ opacity: 1 }}
        className={cn(
          'relative',
          size === 'minimal' ? 'w-auto px-0 py-0' : 'w-full px-2 py-1 sm:px-4 sm:py-2',
        )}
        initial={{ opacity: 0 }}
        transition={{ duration: 0.4 }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            animate={{
              opacity: 1,
              y: 0,
              ...(reduceMotion
                ? {}
                : { backgroundPosition: ['200% center', '-200% center'] }),
            }}
            className={cn(
              'flex min-w-0 max-w-full bg-[length:200%_100%] bg-gradient-to-r bg-clip-text font-medium text-transparent',
              wrapText ? 'whitespace-normal' : 'whitespace-nowrap',
              'from-violet-950 via-fuchsia-500 to-violet-950 dark:from-white dark:via-violet-300 dark:to-white',
              size === 'default' && 'mx-auto justify-center text-center text-2xl font-bold sm:text-3xl',
              size === 'compact' && 'mx-auto justify-center text-center text-sm font-semibold sm:text-base',
              size === 'minimal' && 'justify-start text-start text-xs font-medium sm:text-[13px]',
              className,
            )}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: size === 'minimal' ? -8 : -20 }}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: size === 'minimal' ? 8 : 20 }}
            key={safeIndex}
            transition={{
              opacity: { duration: 0.25 },
              y: { duration: 0.25 },
              backgroundPosition: {
                duration: 2.5,
                ease: 'linear',
                repeat: Number.POSITIVE_INFINITY,
              },
            }}
          >
            <span className={cn(wrapText ? 'line-clamp-3 text-balance' : 'truncate')} dir="auto">
              {resolvedTexts[safeIndex]}
            </span>
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

export default AITextLoading;
