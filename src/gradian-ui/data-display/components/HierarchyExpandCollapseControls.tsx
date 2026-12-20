'use client';

import React from 'react';
import { ChevronsDown, ChevronsUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  TOOLBAR_ICON_IDLE_HOVER,
  TOOLBAR_ICON_MOTION,
} from '@/gradian-ui/data-display/utils/toolbar-icon-hover';

export interface ExpandCollapseControlsProps {
  onExpandAll?: () => void;
  onCollapseAll?: () => void;
  expandDisabled?: boolean;
  collapseDisabled?: boolean;
  // 'nobackground' is a semantic alias we can map to a ghost-style button
  variant?: 'default' | 'outline' | 'ghost' | 'nobackground';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  className?: string;
  showLabels?: boolean;
  orientation?: 'horizontal' | 'vertical';
  showBorder?: boolean;
}

/** Idle chip hover — same solid lift as ViewSwitcher (not a faint violet wash). */
const trayIconIdleHover = cn(
  TOOLBAR_ICON_IDLE_HOVER,
  'disabled:pointer-events-none disabled:opacity-40',
);

export const ExpandCollapseControls: React.FC<ExpandCollapseControlsProps> = ({
  onExpandAll,
  onCollapseAll,
  expandDisabled = false,
  collapseDisabled = false,
  variant = 'outline',
  size = 'icon',
  className,
  showLabels = false,
  orientation = 'horizontal',
  showBorder = false,
}) => {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const expandLabel = getT(TRANSLATION_KEYS.ARIA_EXPAND_ALL, language ?? defaultLang, defaultLang);
  const collapseLabel = getT(TRANSLATION_KEYS.ARIA_COLLAPSE_ALL, language ?? defaultLang, defaultLang);

  // If neither callback is provided, don't render
  if (!onExpandAll && !onCollapseAll) {
    return null;
  }

  const containerClasses = cn(
    'flex h-full items-center',
    orientation === 'horizontal' ? 'flex-row gap-0.5' : 'flex-col gap-0.5',
    showBorder && 'border-s border-slate-300 dark:border-slate-600 ps-1.5 sm:ps-2 ms-1.5 sm:ms-2',
    className,
  );

  const buttonSize = size === 'icon' ? 'icon' : size;
  const buttonVariant = variant === 'nobackground' ? 'ghost' : variant;
  const isTrayChrome = variant === 'ghost' || variant === 'nobackground';

  // Match ViewSwitcher button dimensions/roundness when using tray chrome.
  const buttonClassName =
    size === 'icon' && isTrayChrome
      ? 'h-8 w-8 min-h-8 min-w-8 max-h-8 max-w-8 p-0 rounded-full box-border sm:h-9 sm:w-9 sm:min-h-9 sm:min-w-9 sm:max-h-9 sm:max-w-9'
      : size === 'icon'
        ? 'h-9 w-9 p-0 rounded-full box-border sm:h-10 sm:w-10'
        : size === 'sm'
          ? 'h-8 rounded-full'
          : size === 'lg'
            ? 'h-12 rounded-full'
            : 'h-10 rounded-full';

  const idleButtonClass = cn(
    buttonClassName,
    isTrayChrome
      ? trayIconIdleHover
      : cn(
          TOOLBAR_ICON_MOTION,
          'text-slate-600 hover:bg-slate-100 hover:text-slate-900 hover:shadow-sm',
          'dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white',
        ),
    showLabels && 'gap-2',
  );

  return (
    <TooltipProvider delayDuration={300}>
      <div className={containerClasses}>
        {onCollapseAll && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex">
                <Button
                  type="button"
                  variant={buttonVariant}
                  size={buttonSize}
                  className={idleButtonClass}
                  onClick={onCollapseAll}
                  disabled={collapseDisabled}
                  aria-label={collapseLabel}
                >
                  <ChevronsUp className="h-4 w-4" />
                  {showLabels && <span className="hidden md:inline">{collapseLabel}</span>}
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent side="bottom">{collapseLabel}</TooltipContent>
          </Tooltip>
        )}
        {onExpandAll && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex">
                <Button
                  type="button"
                  variant={buttonVariant}
                  size={buttonSize}
                  className={idleButtonClass}
                  onClick={onExpandAll}
                  disabled={expandDisabled}
                  aria-label={expandLabel}
                >
                  <ChevronsDown className="h-4 w-4" />
                  {showLabels && <span className="hidden md:inline">{expandLabel}</span>}
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent side="bottom">{expandLabel}</TooltipContent>
          </Tooltip>
        )}
      </div>
    </TooltipProvider>
  );
};

ExpandCollapseControls.displayName = 'ExpandCollapseControls';

// Export with old name for backward compatibility
export const HierarchyExpandCollapseControls = ExpandCollapseControls;
