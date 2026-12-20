'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { Eye, ExternalLink, FileCode, GitCompare, Pencil, Tags } from 'lucide-react';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { Switch } from '@/gradian-ui/form-builder/form-elements/components/Switch';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

import {
  PrintSettingsDialog,
} from '@/gradian-ui/printout/shared/components/PrintSettingsDialog';
import type { SchemaPrintSettings } from '@/gradian-ui/printout/shared/types/schema-print-settings';
import {
  RENDER_PRINT_TOOLBAR_BTN_CLASS,
  RENDER_PRINT_TOOLBAR_ICON_BTN_CLASS,
} from '@/gradian-ui/printout/shared/constants/render-print-toolbar';
import type { MarkdownViewMode } from '../types/entities';
import type { MarkdownDirOverride } from '../utils/markdown-direction';
import { MarkdownDocumentExportControls } from './MarkdownDocumentExportControls';
import { ShareButton } from '@/gradian-ui/layout/components/ShareButton';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import {
  TOOLBAR_ICON_IDLE_HOVER,
  TOOLBAR_ICON_SELECTED_HOVER,
} from '@/gradian-ui/data-display/utils/toolbar-icon-hover';

export interface MarkdownToolboxProps {
  viewMode: MarkdownViewMode;
  onViewModeChange: (value: MarkdownViewMode) => void;
  /** Return `false` when export is deferred (e.g. custom-header dialog opened). */
  onExportPdf?: () => Promise<boolean | void>;
  onExportWord?: () => Promise<boolean | void>;
  showPdfExport?: boolean;
  showWordExport?: boolean;
  showEditor?: boolean;
  /** Show Raw markdown tab. Hidden in form embeds. */
  showRaw?: boolean;
  /** Show diff tab (baseline vs current) when editable */
  showDiff?: boolean;
  /** Compact chrome for form-field embeds (no slab, tighter pills). */
  compact?: boolean;
  /** @deprecated Ignored — use `enableChangeWithAi` on `MarkdownViewer` instead. */
  aiAgentId?: string;
  /** When true, shows the Change with AI toolbox button. */
  showChangeWithAi?: boolean;
  changeWithAiLabel?: string;
  onAiAgentClick?: () => void;
  hasContent?: boolean;
  enableNavigationToggle?: boolean;
  navigationVisible?: boolean;
  onNavigationVisibleChange?: (visible: boolean) => void;
  /** Manual LTR/RTL override; `auto` uses content detection. */
  dirOverride?: MarkdownDirOverride;
  onDirOverrideChange?: (dir: MarkdownDirOverride) => void;
  enableExtractEntities?: boolean;
  /**
   * When set, shows an "Open document" control that opens this URL in a new tab
   * (same source document in another tab).
   */
  documentUrl?: string | null;
  openDocumentLabel?: string;
  printSettings?: SchemaPrintSettings;
  onPrintSettingsChange?: (settings: SchemaPrintSettings) => void;
  /** Fallback company for print logo when settings.companyId is empty (e.g. company store). */
  companyId?: string | number | null;
  defaultDocumentTitle?: string;
  defaultDocumentNumber?: string;
  /** Extra icon controls after print config (e.g. revision history). */
  leadingActions?: React.ReactNode;
}

/** Match {@link ViewSwitcher} track + selected/idle button chrome. */
const VIEW_SWITCHER_TRACK = cn(
  'inline-flex h-8 items-center gap-0.5 rounded-full bg-zinc-100 p-0.5',
  'ring-1 ring-inset ring-slate-200/80 dark:bg-zinc-900 dark:ring-white/10',
);

const VIEW_SWITCHER_BTN_BASE =
  'h-7 w-7 min-h-7 min-w-7 max-h-7 max-w-7 shrink-0 rounded-full p-0 shadow-none box-border';

const VIEW_SWITCHER_BTN_SELECTED = TOOLBAR_ICON_SELECTED_HOVER;
const VIEW_SWITCHER_BTN_IDLE = TOOLBAR_ICON_IDLE_HOVER;

const VIEW_SWITCHER_LABEL_BTN_BASE = cn(
  VIEW_SWITCHER_BTN_BASE,
  'h-7 w-auto min-w-0 max-w-none px-2.5',
);

export function MarkdownToolbox({
  viewMode,
  onViewModeChange,
  onExportPdf,
  onExportWord,
  showPdfExport = true,
  showWordExport = false, // hide Word export for now; re-enable later
  showEditor = false,
  showRaw = true,
  showDiff = false,
  compact = false,
  showChangeWithAi = false,
  changeWithAiLabel,
  onAiAgentClick,
  hasContent = false,
  enableNavigationToggle = false,
  navigationVisible = true,
  onNavigationVisibleChange,
  dirOverride = 'auto',
  onDirOverrideChange,
  enableExtractEntities = false,
  documentUrl = null,
  openDocumentLabel,
  printSettings,
  onPrintSettingsChange,
  companyId,
  defaultDocumentTitle = '',
  defaultDocumentNumber = '',
  leadingActions,
}: MarkdownToolboxProps) {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const t = (key: string) => getT(key, language, defaultLang);

  const resolvedChangeWithAiLabel =
    changeWithAiLabel ?? t(TRANSLATION_KEYS.MARKDOWN_CHANGE_WITH_AI);
  const resolvedOpenDocumentLabel =
    (openDocumentLabel ?? t(TRANSLATION_KEYS.CHAT_OPEN_RESPONSE_PAGE)) ||
    'Open document';
  const trimmedDocumentUrl =
    typeof documentUrl === 'string' ? documentUrl.trim() : '';

  const navigationSwitchConfig = {
    name: 'markdown-navigation-visible',
    label: t(TRANSLATION_KEYS.MARKDOWN_NAVIGATION),
  };

  const exportDisabled =
    viewMode === 'raw' ||
    viewMode === 'editor' ||
    viewMode === 'entities' ||
    viewMode === 'diff';

  const showDocumentSettings =
    Boolean(printSettings && onPrintSettingsChange) &&
    (showPdfExport || showWordExport);

  // Editor mode uses Crepe toolbar AI — do not duplicate in the document header.
  // Still offer Change with AI from preview when enabled.
  const showChangeWithAiButton =
    showChangeWithAi && viewMode === 'preview' && hasContent && Boolean(onAiAgentClick);

  const showLeadingChrome =
    showPdfExport ||
    showWordExport ||
    showDocumentSettings ||
    Boolean(leadingActions) ||
    Boolean(trimmedDocumentUrl);

  const viewModeItems: Array<{
    value: MarkdownViewMode;
    label: string;
    description: string;
    icon: React.ReactNode;
    visible: boolean;
  }> = [
    {
      value: 'editor',
      label: t(TRANSLATION_KEYS.MARKDOWN_TAB_EDITOR),
      description: t(TRANSLATION_KEYS.MARKDOWN_TAB_EDITOR_DESC),
      icon: <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden />,
      visible: showEditor,
    },
    {
      value: 'preview',
      label: t(TRANSLATION_KEYS.MARKDOWN_TAB_PREVIEW),
      description: t(TRANSLATION_KEYS.MARKDOWN_TAB_PREVIEW_DESC),
      icon: <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden />,
      visible: true,
    },
    {
      value: 'raw',
      label: t(TRANSLATION_KEYS.MARKDOWN_TAB_RAW),
      description: t(TRANSLATION_KEYS.MARKDOWN_TAB_RAW_DESC),
      icon: <FileCode className="h-3.5 w-3.5 shrink-0" aria-hidden />,
      visible: showRaw,
    },
    {
      value: 'diff',
      label: t(TRANSLATION_KEYS.MARKDOWN_TAB_DIFF),
      description: t(TRANSLATION_KEYS.MARKDOWN_TAB_DIFF_DESC),
      icon: <GitCompare className="h-3.5 w-3.5 shrink-0" aria-hidden />,
      visible: showDiff,
    },
    {
      value: 'entities',
      label: t(TRANSLATION_KEYS.MARKDOWN_TAB_ENTITIES),
      description: t(TRANSLATION_KEYS.MARKDOWN_TAB_ENTITIES_DESC),
      icon: <Tags className="h-3.5 w-3.5 shrink-0" aria-hidden />,
      visible: enableExtractEntities,
    },
  ];

  const visibleViewModes = viewModeItems.filter((item) => item.visible);

  return (
    <div
      className={cn(
        'no-print',
        compact
          ? 'mb-0'
          : 'mb-4 rounded-2xl border border-slate-200/70 bg-gradient-to-b from-slate-50/90 to-white p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:from-[#141416] dark:to-[#111113] dark:shadow-none sm:p-3',
      )}
    >
      <div
        className={cn(
          'flex flex-wrap items-center gap-2',
          showLeadingChrome ? 'justify-between' : 'justify-start',
        )}
      >
        {showLeadingChrome ? (
          <div className="flex flex-wrap items-center gap-2">
            {(showPdfExport || showWordExport) && (
              <MarkdownDocumentExportControls
                onExportPdf={showPdfExport ? onExportPdf : undefined}
                onExportWord={showWordExport ? onExportWord : undefined}
                disabled={exportDisabled}
              />
            )}
            {showDocumentSettings && (
              <PrintSettingsDialog
                settings={printSettings!}
                onChange={onPrintSettingsChange!}
                companyId={companyId}
                showDocumentHeaderSection
                defaultDocumentTitle={defaultDocumentTitle}
                defaultDocumentNumber={defaultDocumentNumber}
              />
            )}
            {leadingActions ? (
              <div className="flex shrink-0 items-center gap-1">{leadingActions}</div>
            ) : null}
            {trimmedDocumentUrl ? (
              <ShareButton
                value={trimmedDocumentUrl}
                title={t(TRANSLATION_KEYS.TITLE_SHARE_THIS_PAGE)}
                text={t(TRANSLATION_KEYS.TEXT_CHECK_OUT_THIS_PAGE)}
                tooltipLabel={t(TRANSLATION_KEYS.ACTION_SHARE)}
                variant="outline"
                size="md"
                className={RENDER_PRINT_TOOLBAR_ICON_BTN_CLASS}
              />
            ) : null}
            {trimmedDocumentUrl ? (
              <TooltipProvider delayDuration={300}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className={RENDER_PRINT_TOOLBAR_ICON_BTN_CLASS}
                      asChild
                    >
                      <a
                        href={trimmedDocumentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={resolvedOpenDocumentLabel}
                      >
                        <ExternalLink className="h-4 w-4" aria-hidden />
                      </a>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <p className="font-medium">{resolvedOpenDocumentLabel}</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            ) : null}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          {hasContent && onDirOverrideChange && (
            <TooltipProvider delayDuration={300}>
              {/*
                Keep LTR so LTR → Auto → RTL order stays stable in RTL form chrome.
              */}
              <div
                role="group"
                dir="ltr"
                aria-label={t(TRANSLATION_KEYS.MARKDOWN_DIR_AUTO)}
                className={VIEW_SWITCHER_TRACK}
              >
                {(
                  [
                    { value: 'ltr' as const, label: t(TRANSLATION_KEYS.MARKDOWN_DIR_LTR), text: 'LTR' },
                    {
                      value: 'auto' as const,
                      label: t(TRANSLATION_KEYS.MARKDOWN_DIR_AUTO),
                      text: t(TRANSLATION_KEYS.MARKDOWN_DIR_AUTO),
                    },
                    { value: 'rtl' as const, label: t(TRANSLATION_KEYS.MARKDOWN_DIR_RTL), text: 'RTL' },
                  ] as const
                ).map((item) => {
                  const selected = dirOverride === item.value;
                  return (
                    <Tooltip key={item.value}>
                      <TooltipTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={item.label}
                          aria-pressed={selected}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onDirOverrideChange(item.value);
                            (e.currentTarget as HTMLElement).blur();
                          }}
                          className={cn(
                            VIEW_SWITCHER_LABEL_BTN_BASE,
                            selected ? VIEW_SWITCHER_BTN_SELECTED : VIEW_SWITCHER_BTN_IDLE,
                          )}
                        >
                          <span className="text-[11px] font-semibold leading-none tracking-wide">
                            {item.text}
                          </span>
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">
                        <p className="font-medium">{item.label}</p>
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            </TooltipProvider>
          )}
          {enableNavigationToggle &&
            hasContent &&
            onNavigationVisibleChange &&
            viewMode !== 'editor' && (
            <Switch
              config={navigationSwitchConfig}
              value={navigationVisible}
              onChange={onNavigationVisibleChange}
              compact
            />
          )}
          {showChangeWithAiButton ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onAiAgentClick}
              className={cn(
                RENDER_PRINT_TOOLBAR_BTN_CLASS,
                'rounded-2xl border-violet-200/70 bg-white/80 text-violet-600',
                'hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700',
                'dark:border-violet-500/50 dark:bg-slate-900/80 dark:text-violet-200 dark:hover:bg-violet-500/10',
              )}
            >
              <IconRenderer iconName="Sparkles" className="h-4 w-4" />
              <span>{resolvedChangeWithAiLabel}</span>
            </Button>
          ) : null}
          <TooltipProvider delayDuration={300}>
            {/*
              Keep LTR so Edit → View order stays stable in RTL form chrome.
            */}
            <div
              role="group"
              dir="ltr"
              aria-label={t(TRANSLATION_KEYS.MARKDOWN_TAB_EDITOR)}
              className={VIEW_SWITCHER_TRACK}
            >
              {visibleViewModes.map((item) => {
                const selected = viewMode === item.value;
                return (
                  <Tooltip key={item.value}>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={item.label}
                        aria-pressed={selected}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onViewModeChange(item.value);
                          (e.currentTarget as HTMLElement).blur();
                        }}
                        className={cn(
                          VIEW_SWITCHER_BTN_BASE,
                          selected ? VIEW_SWITCHER_BTN_SELECTED : VIEW_SWITCHER_BTN_IDLE,
                        )}
                      >
                        {item.icon}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="max-w-56">
                      <p className="font-medium">{item.label}</p>
                      <p className="text-slate-500 dark:text-slate-400">{item.description}</p>
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          </TooltipProvider>
        </div>
      </div>
    </div>
  );
}

MarkdownToolbox.displayName = 'MarkdownToolbox';
