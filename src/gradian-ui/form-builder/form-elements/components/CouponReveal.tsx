'use client';

import React from 'react';
import {
  CouponRevealButton,
  type CouponRevealButtonProps,
} from '@/components/ui/coupon-reveal-button';
import { cn } from '../../../shared/utils';
import {
  getDefaultLanguage,
  getT,
  resolveDisplayLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';

export interface CouponRevealConfig {
  name?: string;
  label?: string | Array<Record<string, string>>;
  /** Cover sticker text before peel. */
  frontText?: string | Array<Record<string, string>>;
  /** Hint under the sticker before hover/peel. */
  backText?: string | Array<Record<string, string>>;
  /** Fallback coupon code when `value` is empty. */
  couponCode?: string;
  /** Alias for couponCode / defaultValue. */
  defaultValue?: string;
}

export interface CouponRevealProps {
  config?: CouponRevealConfig;
  value?: string | null;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  language?: string;
  defaultLanguage?: string;
}

function resolveText(
  value: string | Array<Record<string, string>> | undefined,
  language?: string,
  defaultLanguage?: string,
  fallback = '',
): string {
  if (value == null) return fallback;
  if (typeof value === 'string') return value || fallback;
  const resolved = resolveDisplayLabel(value, language, defaultLanguage);
  return resolved || fallback;
}

export const CouponReveal: React.FC<CouponRevealProps> = ({
  config,
  value,
  onChange,
  onBlur,
  onFocus,
  disabled,
  className,
  language: languageProp,
  defaultLanguage: defaultLanguageProp,
}) => {
  const storeLanguage = useLanguageStore((s) => s.language);
  const language = languageProp || storeLanguage || getDefaultLanguage();
  const defaultLanguage = defaultLanguageProp || getDefaultLanguage();

  const defaultFrontText =
    getT(TRANSLATION_KEYS.COUPON_REVEAL_FRONT_TEXT, language, defaultLanguage) ||
    'Reveal Coupon Code';
  const defaultBackText =
    getT(TRANSLATION_KEYS.COUPON_REVEAL_BACK_TEXT, language, defaultLanguage) ||
    "Here's your coupon code!";
  const copiedText =
    getT(TRANSLATION_KEYS.COUPON_COPIED_TO_CLIPBOARD, language, defaultLanguage) ||
    'Copied to Clipboard!';

  const couponCode =
    (typeof value === 'string' && value.trim() ? value.trim() : '') ||
    (typeof config?.couponCode === 'string' ? config.couponCode.trim() : '') ||
    (typeof config?.defaultValue === 'string' ? config.defaultValue.trim() : '') ||
    'GRADIAN20';

  const frontText = resolveText(
    config?.frontText,
    language,
    defaultLanguage,
    defaultFrontText,
  );
  const backText = resolveText(
    config?.backText,
    language,
    defaultLanguage,
    defaultBackText,
  );

  const handleReveal = () => {
    onChange?.(couponCode);
    onFocus?.();
  };

  const handleClick: CouponRevealButtonProps['onClick'] = () => {
    onFocus?.();
  };

  return (
    <div className={cn('w-full', className)} onBlur={onBlur}>
      <CouponRevealButton
        frontText={frontText}
        backText={backText}
        couponCode={couponCode}
        copiedText={copiedText}
        onReveal={handleReveal}
        onClick={handleClick}
        disabled={disabled}
        className="cursor-pointer"
        aria-label={resolveText(config?.label, language, defaultLanguage, frontText)}
      />
    </div>
  );
};

CouponReveal.displayName = 'CouponReveal';

export default CouponReveal;
