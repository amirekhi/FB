'use client';

import React, { useLayoutEffect, useRef } from 'react';
import { cn } from '@/gradian-ui/shared/utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import type {
  FormWizard,
  ContentTypeEditorChromeContext,
  ContentTypeRuleType,
} from '@/gradian-ui/schema-manager/types/form-schema';
import { resolveFromTranslationsArray } from '@/gradian-ui/shared/utils/translation-utils';
import { Button } from '@/components/ui/button';
import { Settings } from 'lucide-react';
import { ContentTypeRulePreviewIcons } from '@/gradian-ui/form-builder/components/ContentTypeRulePreviewIcons';
import {
  FORM_WIZARD_PROGRESS_FILL,
  FORM_WIZARD_PROGRESS_TRACK,
  FORM_WIZARD_STEP_ACTIVE,
  FORM_WIZARD_STEP_IDLE,
} from '../utils/form-chrome-styles';

export interface WizardStepperProps {
  wizards: FormWizard[];
  activeIndex: number;
  onSelect: (index: number) => void;
  wizardHasError: Record<string, boolean>;
  language: string;
  defaultLang: string;
  disabled?: boolean;
  /** When set, steps with index greater than this (and not active) render as locked. */
  maxReachableIndex?: number;
  className?: string;
  contentTypeEditorChrome?: {
    onOpenRuleEditor: (ctx: ContentTypeEditorChromeContext) => void;
  };
  /** Per-wizard: hidden rule and/or explicit rule row for active content type (builder preview). */
  wizardContentTypeHints?: Record<
    string,
    {
      hidden: boolean;
      hasExplicitRule: boolean;
      ruleType?: ContentTypeRuleType;
      ruleRequired?: boolean;
    }
  >;
}

const DEFAULT_ICON = 'Circle';

const STEP_EASE = 'duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]';

function isRtlLanguage(language: string): boolean {
  const code = language.toLowerCase();
  return ['ar', 'fa', 'he', 'ur'].some((rtl) => code === rtl || code.startsWith(`${rtl}-`));
}

export function WizardStepper({
  wizards,
  activeIndex,
  onSelect,
  wizardHasError,
  language,
  defaultLang,
  disabled = false,
  maxReachableIndex,
  className,
  contentTypeEditorChrome,
  wizardContentTypeHints,
}: WizardStepperProps) {
  const tabListRef = useRef<HTMLDivElement>(null);
  const sortedWizards = [...wizards].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const totalSteps = sortedWizards.length;
  const progressPercent = totalSteps > 0 ? ((activeIndex + 1) / totalSteps) * 100 : 0;
  const stepDir = isRtlLanguage(language) ? 'rtl' : 'ltr';

  useLayoutEffect(() => {
    if (totalSteps === 0) return;
    const tabList = tabListRef.current;
    if (!tabList) return;

    const activeTab = tabList.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    activeTab?.scrollIntoView({
      behavior: 'instant',
      inline: 'nearest',
      block: 'nearest',
    });
  }, [activeIndex, totalSteps]);

  if (wizards.length === 0) return null;

  return (
    <div className={cn('flex min-w-0 w-full flex-col items-stretch', className)}>
      <div
        className={FORM_WIZARD_PROGRESS_TRACK}
        role="progressbar"
        aria-valuenow={activeIndex + 1}
        aria-valuemin={1}
        aria-valuemax={totalSteps}
        aria-label="Form progress"
      >
        <div className={FORM_WIZARD_PROGRESS_FILL} style={{ width: `${progressPercent}%` }} />
      </div>

      {/*
        Room for borders + downward shadows inside the scrollport.
        overflow-x-auto forces overflow-y to auto — never rely on overflow-y-visible.
      */}
      <div
        ref={tabListRef}
        role="tablist"
        aria-label="Form steps"
        className={cn(
          'flex w-full min-w-0 items-stretch justify-start gap-1.5 sm:gap-2 md:justify-center',
          'overflow-x-auto px-1.5 pb-3 pt-2',
          'scroll-px-2 [scrollbar-width:thin] scrollbar-thin',
        )}
      >
        {sortedWizards.map((wizard, index) => {
          const isActive = index === activeIndex;
          const isComplete = index < activeIndex;
          const hasError = wizardHasError[wizard.id];
          const isLocked =
            maxReachableIndex != null && index > maxReachableIndex && index !== activeIndex;
          const icon = wizard.icon ?? DEFAULT_ICON;
          const label =
            resolveFromTranslationsArray(wizard.title, language, defaultLang) || wizard.id;
          const showWizardRules = Boolean(contentTypeEditorChrome) && wizard.id !== '__default__';
          const ctHint = wizardContentTypeHints?.[wizard.id];
          const showCtYellowChrome = Boolean(contentTypeEditorChrome);
          const wizardPreviewRuleType: ContentTypeRuleType | undefined = ctHint?.hasExplicitRule
            ? ctHint.ruleType ?? (ctHint.hidden ? 'hidden' : 'editable')
            : undefined;

          return (
            <div
              key={wizard.id}
              className={cn(
                'relative flex shrink-0 items-stretch',
                showCtYellowChrome &&
                  ctHint?.hasExplicitRule &&
                  'rounded-[1.15rem] border border-dashed border-amber-500 p-0.5 dark:border-amber-300/90',
              )}
            >
              {showWizardRules ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute -end-1 -top-1 z-20 h-5 w-5 rounded-full bg-white/95 text-slate-500 shadow-sm ring-1 ring-slate-200/80 hover:text-slate-800 dark:bg-[#1a1a1d] dark:ring-white/10 dark:hover:text-slate-200"
                  disabled={disabled}
                  aria-label="Wizard content-type rules"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    contentTypeEditorChrome?.onOpenRuleEditor({
                      objectType: 'wizard',
                      objectId: wizard.id,
                    });
                  }}
                >
                  <Settings className="h-3 w-3" />
                </Button>
              ) : null}

              <button
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={label}
                tabIndex={isActive ? 0 : -1}
                // Language dir (not auto): step index "01" must not force LTR and park the icon on the wrong edge.
                dir={stepDir}
                onClick={() => !disabled && !isLocked && onSelect(index)}
                disabled={disabled || isLocked}
                className={cn(
                  'group relative isolate flex min-h-10 min-w-[5rem] max-w-[12rem] items-center overflow-hidden rounded-[1.15rem] px-3.5 py-2',
                  'outline-none transition-[background-color,border-color,box-shadow,transform]',
                  STEP_EASE,
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400/50',
                  'active:scale-[0.985]',
                  // Skip active/idle shells when errored — they set transparent/slate borders that win without twMerge.
                  isActive && !hasError && FORM_WIZARD_STEP_ACTIVE,
                  !isActive && !hasError && !disabled && !isLocked && FORM_WIZARD_STEP_IDLE,
                  isComplete &&
                    !isActive &&
                    !hasError &&
                    'border border-violet-200/50 bg-violet-50/40 dark:border-violet-400/15 dark:bg-violet-500/[0.07]',
                  isLocked && 'cursor-not-allowed opacity-40',
                  hasError &&
                    cn(
                      'border border-rose-300/90 bg-gradient-to-br from-rose-50/90 via-white to-white',
                      'shadow-[0_6px_14px_-12px_rgba(244,63,94,0.28)]',
                      'dark:border-rose-400/55 dark:from-rose-500/15 dark:via-[#1a1622] dark:to-[#161618] dark:shadow-none',
                      isActive && 'border-rose-400 dark:border-rose-400/70',
                    ),
                )}
              >
                {/* Soft aurora tip on active (non-error) */}
                {isActive && !hasError ? (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_80%_at_100%_0%,rgba(251,146,60,0.14)_0%,transparent_55%),radial-gradient(80%_70%_at_0%_100%,rgba(139,92,246,0.12)_0%,transparent_50%)] dark:bg-[radial-gradient(90%_80%_at_100%_0%,rgba(251,146,60,0.18)_0%,transparent_55%),radial-gradient(80%_70%_at_0%_100%,rgba(167,139,250,0.2)_0%,transparent_50%)]"
                  />
                ) : null}

                {/* Watermark icon — edge-anchored, masked so label stays crisp */}
                <span
                  aria-hidden
                  className={cn(
                    'pointer-events-none absolute inset-y-0 end-0 flex w-11 items-center justify-end pe-1.5',
                    '[mask-image:linear-gradient(to_left,black_35%,transparent_92%)]',
                    'rtl:[mask-image:linear-gradient(to_right,black_35%,transparent_92%)]',
                    'transition-transform',
                    STEP_EASE,
                    'group-hover:scale-110',
                    isActive && 'scale-110',
                  )}
                >
                  <IconRenderer
                    iconName={icon}
                    className={cn(
                      'h-10 w-10',
                      hasError
                        ? 'text-red-500/35 dark:text-red-400/40'
                        : isActive
                          ? 'text-violet-500/40 dark:text-violet-300/45'
                          : isComplete
                            ? 'text-violet-400/30 dark:text-violet-300/30'
                            : 'text-slate-400/28 dark:text-slate-400/22',
                    )}
                  />
                </span>

                <span
                  className={cn(
                    'relative z-10 inline-flex min-w-0 max-w-full items-center gap-1.5 pe-6 text-start',
                  )}
                >
                  <span
                    className={cn(
                      'shrink-0 font-mono text-[10px] font-semibold tabular-nums tracking-wide',
                      hasError
                        ? 'text-red-500 dark:text-red-400'
                        : isActive
                          ? 'bg-gradient-to-br from-violet-600 to-orange-500 bg-clip-text text-transparent dark:from-violet-300 dark:to-orange-300'
                          : isComplete
                            ? 'text-violet-500/80 dark:text-violet-300/70'
                            : 'text-slate-400 dark:text-slate-500',
                    )}
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  {showCtYellowChrome && wizardPreviewRuleType ? (
                    <ContentTypeRulePreviewIcons
                      ruleType={wizardPreviewRuleType}
                      showRuleRequiredAsterisk={ctHint?.ruleRequired}
                    />
                  ) : null}
                  <span
                    className={cn(
                      'truncate text-[13px] font-semibold tracking-tight',
                      isActive && !hasError && 'text-slate-900 dark:text-slate-50',
                      hasError && 'text-red-600 dark:text-red-400',
                      !isActive &&
                        !hasError &&
                        (isComplete
                          ? 'text-slate-700 dark:text-slate-300'
                          : 'text-slate-500 dark:text-slate-400'),
                    )}
                  >
                    {label}
                  </span>
                </span>

                {isActive ? (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/60 to-transparent dark:via-violet-300/45"
                  />
                ) : null}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
