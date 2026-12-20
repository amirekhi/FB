'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useLanguageStore } from '@/stores/language.store';
import { isRTL } from '../utils/translation-utils';

/** Horizontal nav icons that should mirror in RTL (back/forward, chevrons). */
const RTL_DIRECTIONAL_ICON_FLIP: Record<string, string> = {
  ArrowLeft: 'ArrowRight',
  ArrowRight: 'ArrowLeft',
  ChevronLeft: 'ChevronRight',
  ChevronRight: 'ChevronLeft',
  'arrow-left': 'arrow-right',
  'arrow-right': 'arrow-left',
  'chevron-left': 'chevron-right',
  'chevron-right': 'chevron-left',
};

/**
 * Mirrors LTR-oriented directional icon names for RTL layouts.
 * Schema custom buttons often store `ArrowLeft` for “back”; in RTL that should render as ArrowRight.
 */
export function resolveRtlDirectionalIconName(
  iconName: string | undefined,
  rtl: boolean,
): string | undefined {
  if (!iconName || !rtl) return iconName;
  return RTL_DIRECTIONAL_ICON_FLIP[iconName] ?? iconName;
}

/** Returns the correct back navigation icon for the current language (ArrowRight in RTL, ArrowLeft in LTR). */
export function useBackIcon(): typeof ArrowLeft {
  const language = useLanguageStore((s) => s.language);
  return isRTL(language || 'en') ? ArrowRight : ArrowLeft;
}
