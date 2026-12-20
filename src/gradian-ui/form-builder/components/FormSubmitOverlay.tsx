'use client';

import * as React from 'react';
import { useTheme } from 'next-themes';
import { LogoAnimation } from '@/gradian-ui/layout/logo';
import { cn } from '@/lib/utils';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  FORM_SUBMIT_OVERLAY,
  FORM_SUBMIT_OVERLAY_STAGE,
} from '@/gradian-ui/form-builder/utils/form-chrome-styles';

export type FormSubmitOverlayProps = {
  /** Edit mode shows “Updating…”, otherwise “Save…”. */
  isEdit?: boolean;
  /** Optional status label override (already localized). */
  label?: string;
  className?: string;
};

/**
 * Brand-forward form submit state: theme-aware liquid-glass logo reveal + quiet status.
 */
export function FormSubmitOverlay({ isEdit = false, label, className }: FormSubmitOverlayProps) {
  const { theme, systemTheme } = useTheme();
  const { language } = useLanguageStore();
  const defaultLang = getDefaultLanguage();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted
    ? (theme === 'system' ? systemTheme : theme) === 'dark'
    : false;

  const status =
    label ??
    (isEdit
      ? `${getT(TRANSLATION_KEYS.MESSAGE_UPDATING, language, defaultLang)}…`
      : `${getT(TRANSLATION_KEYS.BUTTON_SAVE, language, defaultLang)}…`);

  return (
    <div
      className={cn(FORM_SUBMIT_OVERLAY, className)}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className={FORM_SUBMIT_OVERLAY_STAGE}>
        <LogoAnimation
          look={isDark ? 'dark' : 'light'}
          interactive={false}
          originalColors
          loop
          hold={0.55}
          speed={1.08}
          logoScale={0.72}
          finalScale={0.88}
          tileSize={180}
          background={isDark ? '#111113' : '#ffffff'}
          plateColor={isDark ? '#161618' : '#f8fafc'}
          className="h-[10.5rem] w-[10.5rem] min-h-0 overflow-hidden rounded-[1.35rem]"
          tuning={{
            present: 1.85,
            glide: 1.65,
            startZoom: 2.1,
            dispersion: isDark ? 0.85 : 1.35,
            sheen: 0.85,
            ripple: isDark ? 0.35 : 0.75,
          }}
          aria-hidden
        />
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-slate-500 dark:text-slate-400">
          {status}
        </p>
      </div>
    </div>
  );
}

FormSubmitOverlay.displayName = 'FormSubmitOverlay';
