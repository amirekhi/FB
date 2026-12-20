'use client';

import React from 'react';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { DIALOG_PORTAL_OVERLAY_Z } from '@/components/ui/dialog';
import { cn } from '@/gradian-ui/shared/utils';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

export interface TestDataIconProps {
  isTestData?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  tooltipText?: string;
}

const sizeMap = {
  sm: 'h-3 w-3',
  md: 'h-4 w-4',
  lg: 'h-5 w-5',
};

/**
 * Compact badge for CRM/flow rows marked as view-as test data.
 * Visible to system admins who receive these rows from Genora.
 */
export const TestDataIcon: React.FC<TestDataIconProps> = ({
  isTestData = false,
  size = 'md',
  className,
  tooltipText,
}) => {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const label =
    getT(TRANSLATION_KEYS.LABEL_TEST_DATA, language, defaultLang) || 'Test data';
  const description =
    tooltipText ||
    getT(TRANSLATION_KEYS.DESC_TEST_DATA, language, defaultLang) ||
    'This record is marked as test data';

  if (!isTestData) {
    return null;
  }

  const iconSize = sizeMap[size];

  const stopCardClick = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <TooltipProvider delayDuration={150} skipDelayDuration={0}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className={cn(
              'pointer-events-auto inline-flex shrink-0 items-center justify-center rounded-md',
              'cursor-help outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70',
              className,
            )}
            aria-label={label}
            data-tooltip-trigger="true"
            data-stop-card-click="true"
            onClick={stopCardClick}
            onMouseDown={stopCardClick}
            onMouseUp={stopCardClick}
            onPointerDown={stopCardClick}
            onKeyDown={stopCardClick}
          >
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full border border-amber-300/80 bg-amber-50 px-1.5 py-0.5',
                'text-[10px] font-semibold uppercase tracking-wide text-amber-800',
                'dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-100',
              )}
            >
              <IconRenderer
                iconName="FlaskConical"
                className={cn(iconSize, 'text-amber-700 dark:text-amber-300')}
              />
              <span className="leading-none">{label}</span>
            </span>
          </button>
        </TooltipTrigger>
        <TooltipContent
          side="bottom"
          align="start"
          sideOffset={8}
          style={{ zIndex: DIALOG_PORTAL_OVERLAY_Z }}
          className="z-10150 max-w-xs rounded-xl border-amber-200/90 bg-white px-3 py-2 text-xs text-slate-700 shadow-md dark:border-amber-900/70 dark:bg-slate-900 dark:text-slate-200"
          onClick={stopCardClick}
          onPointerDown={stopCardClick}
        >
          {description}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

TestDataIcon.displayName = 'TestDataIcon';
