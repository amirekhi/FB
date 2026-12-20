'use client';

import React from 'react';
import { BetweenHorizontalStart, LayoutPanelTop } from 'lucide-react';
import { cn } from '@/gradian-ui/shared/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

export type WizardViewMode = 'wizard' | 'all';

export interface WizardViewSwitcherProps {
  value: WizardViewMode;
  onChange: (next: WizardViewMode) => void;
  disabled?: boolean;
  className?: string;
  wizardLabel?: string;
  allInOneLabel?: string;
}

export function WizardViewSwitcher({
  value,
  onChange,
  disabled = false,
  className,
  wizardLabel = 'Wizard',
  allInOneLabel = 'All in one',
}: WizardViewSwitcherProps) {
  const options: Array<{ mode: WizardViewMode; icon: React.ReactNode; label: string }> = [
    { mode: 'wizard', icon: <LayoutPanelTop className="h-3.5 w-3.5" />, label: wizardLabel },
    { mode: 'all', icon: <BetweenHorizontalStart className="h-3.5 w-3.5" />, label: allInOneLabel },
  ];

  return (
    <TooltipProvider>
      <div
        className={cn(
          'inline-flex h-8 items-center rounded-full border border-slate-200/75 bg-slate-100/90 p-0.5',
          'dark:border-white/[0.08] dark:bg-white/[0.04]',
          disabled && 'pointer-events-none opacity-50',
          className,
        )}
        role="group"
        aria-label="Wizard view switcher"
      >
        {options.map(({ mode, icon, label }) => {
          const active = value === mode;
          return (
            <Tooltip key={mode}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  aria-label={label}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onChange(mode);
                  }}
                  className={cn(
                    'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors',
                    active
                      ? 'bg-slate-900 text-white shadow-none dark:bg-violet-600/85 dark:text-white'
                      : 'text-slate-500 hover:bg-white/80 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-slate-200',
                  )}
                >
                  {icon}
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <span>{label}</span>
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </TooltipProvider>
  );
}

WizardViewSwitcher.displayName = 'WizardViewSwitcher';
