'use client';

import React, { useState, useMemo, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { useLatestRef } from '@/gradian-ui/shared/hooks/use-latest-ref';
import ReactMarkdown from 'react-markdown';
import 'katex/dist/katex.min.css'; // KaTeX styles for math rendering
import {
  MARKDOWN_REHYPE_PLUGINS,
  MARKDOWN_REMARK_PLUGINS,
} from '../utils/markdown-react-plugins';
import { CodeViewer } from '@/gradian-ui/shared/components/CodeViewer';
import { EndLine } from '@/gradian-ui/layout/end-line/components/EndLine';
import { StreamingDotPulse } from '@/gradian-ui/shared/components/StreamingDotPulse';
import {
  createMarkdownComponents,
  getMarkdownPreviewParts,
  YamlFrontMatterPanel,
} from './MarkdownComponents';
import { MarkdownBodyWithPanels } from './MarkdownBodyWithPanels';
import { markdownUrlTransform } from '@/gradian-ui/shared/utils/sanitize-markdown-image-src.util';
import { MarkdownToolbox } from './MarkdownToolbox';
import { MarkdownExtractedEntitiesToolbox } from './MarkdownExtractedEntitiesToolbox';
import { MarkdownNavigation } from './MarkdownNavigation';
import { MarkdownEntityView } from './MarkdownEntityView';
import { ConfirmationMessage } from '@/gradian-ui/form-builder/form-elements/components/ConfirmationMessage';
import dynamic from 'next/dynamic';
import type { MarkdownEditorHandle } from './MarkdownEditor';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage, getTranslationsArray, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  DEFAULT_ENTITY_LABELS,
  DEFAULT_ENTITY_THRESHOLD,
  type ExtractedEntity,
  type MarkdownViewMode,
} from '../types/entities';
import { toast } from '@/components/ui/sonner';
import { extractHeadings } from '../utils/headingExtractor';
import { queryElementByHeadingId } from '../utils/query-element-by-heading-id.util';
import { useMarkdownScrollSpy } from '../hooks/useMarkdownScrollSpy';
import { MarkdownViewerProps } from '../types';
import {
  exportMarkdownToPdf,
  fetchMarkdownPdfBlob,
  PdfExportError,
} from '../utils/pdf-export.client';
import { exportMarkdownToWord } from '../utils/word-export.client';
import { buildMarkdownExportPrintConfig } from '../utils/build-markdown-export-print-config';
import { printPdfBlob } from '../utils/print-pdf-blob.client';
import { buildGradianPdfFilename, buildGradianWordFilename } from '../utils/build-gradian-pdf-filename';
import type { MarkdownDocumentExportFormat } from './MarkdownDocumentExportControls';
import { resolveMarkdownPdfDocumentTitle } from '../utils/extract-markdown-document-title';
import type { PrintHeaderConfig } from '@/gradian-ui/shared/types/print-management';
import {
  cleanMarkdownContent,
  isMarkdownContentEquivalent,
} from '../utils/clean-markdown-content';
import { markdownNeedsHtmlPdfForReactEmbeds } from '../utils/markdown-has-visual-embed-blocks';
import { ProfessionalWritingModal } from '@/gradian-ui/communication/professional-writing';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { cn } from '@/lib/utils';
import { PrintAreaWrapper } from '@/gradian-ui/printout/shared/components/PrintAreaWrapper';
import type { PrintAreaControls } from '@/gradian-ui/printout/shared/components/PrintAreaWrapper';
import {
  DEFAULT_SCHEMA_PRINT_SETTINGS,
} from '@/gradian-ui/printout/shared/components/PrintSettingsDialog';
import {
  PRINT_HEADER_LOGO_COMPACT_CLASS,
  type SchemaPrintSettings,
} from '@/gradian-ui/printout/shared/types/schema-print-settings';
import { waitForMarkdownPreviewReady } from '@/gradian-ui/printout/shared/utils/wait-for-markdown-preview-ready';
import { MarkdownAnalyticsFenceProvider } from '@/gradian-ui/analytics/analytics-embed/MarkdownAnalyticsFenceContext';
import { patchAnalyticsFenceInMarkdown } from '@/gradian-ui/analytics/analytics-embed/patch-analytics-fence-in-markdown.util';
import { patchDashboardFenceInMarkdown } from '@/gradian-ui/analytics/analytics-embed/patch-dashboard-fence-in-markdown.util';
import {
  exportPrintAreaHtmlToPdf,
  fetchPrintAreaHtmlPdfBlob,
} from '@/gradian-ui/printout/shared/utils/html-pdf-export.client';
import { useCompanyStore } from '@/stores/company.store';
import {
  isSafePrintLogoUrl,
  useCompanyPrintLogo,
} from '@/gradian-ui/printout/shared/hooks/use-company-print-logo';
import { useSeedPrintCompanyFromStore } from '@/gradian-ui/printout/shared/hooks/use-seed-print-company-from-store';
import { resolvePrintCompanyIdForPicker } from '@/gradian-ui/printout/shared/utils/resolve-print-company-id';
import { useGradianEntityLinkLabels } from '../utils/gradian-entity-link/use-gradian-entity-link-labels';
import { replaceGradianLinksWithPlainLabels } from '../utils/gradian-entity-link/gradian-entity-link.util';
import { GradianEntityLinkLabelsProvider } from './gradian-entity-link/GradianEntityLinkLabelsContext';
import { GradianEntityLinkSummaryStrip } from './gradian-entity-link/GradianEntityLinkSummaryStrip';
import { resolveMarkdownContentDirFromParts, resolveEffectiveMarkdownBodyDir, resolveMarkdownDirFromLanguage, type MarkdownDirOverride } from '../utils/markdown-direction';
import { applyMarkdownRowDirections } from '../utils/apply-markdown-row-directions';
import { MarkdownDirProvider } from './MarkdownDirContext';

const MarkdownEditor = dynamic(
  () => import('./MarkdownEditor').then((m) => ({ default: m.MarkdownEditor })),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[220px] items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-xs text-slate-500 dark:border-white/[0.08] dark:bg-background dark:text-slate-400">
        Loading editor…
      </div>
    ),
  },
);

/** Milkdown diff stack — only needed in diff view mode. */
const MarkdownDiffReview = dynamic(
  () => import('./MarkdownDiffReview').then((m) => ({ default: m.MarkdownDiffReview })),
  { ssr: false },
);

export function MarkdownViewer({ 
  content,
  contentRevision,
  showToggle = true,
  embedded = false,
  defaultViewMode = 'preview',
  viewMode: viewModeProp,
  onViewModeChange,
  editorRemountKey = 0,
  isEditable = false,
  onChange,
  stickyHeadings = [],
  navigationHeadingLevels = [],
  onNavigationData,
  enableChangeWithAi,
  changeWithAiLabel,
  changeWithAiConfirmBeforeApply,
  changeWithAiConfirmTitle = [
    { en: 'Replace content?' },
    { fa: 'جایگزینی محتوا؟' },
  ],
  changeWithAiConfirmMessage = [
    {
      en: 'Replace the current content with the AI-generated text? You can still review and save later.',
    },
    {
      fa: 'محتوای فعلی با متن تولیدشده توسط هوش مصنوعی جایگزین شود؟ می‌توانید بعداً بررسی و ذخیره کنید.',
    },
  ],
  changeWithAiSuccessTitle = [
    { en: 'Content updated' },
    { fa: 'محتوا به‌روزرسانی شد' },
  ],
  changeWithAiSuccessDescription,
  onChangeWithAiApplied,
  showEndLine = true,
  enablePrint = false,
  documentUrl = null,
  openDocumentLabel,
  showPdfExport = true,
  preferMarkdownPdfExport = false,
  printQrHref,
  printQrSize,
  initialPrintSettings,
  showPrintLogo = true,
  showDocumentHeader = true,
  prependContent,
  isolatePrint = false,
  printConfig,
  pdfDocumentTitle,
  pdfAgentId,
  documentSubtitle: documentSubtitleProp,
  deferMermaid = false,
  deferInfographic = false,
  deferGenoraForm = false,
  deferAnalytics = false,
  isStreaming = false,
  enableNavigationToggle = false,
  defaultNavigationVisible = true,
  navigationVisible: navigationVisibleProp,
  onNavigationVisibleChange,
  enableExtractEntities = false,
  onEntitiesChange,
  contentRootRef,
  appendMarkdown,
  appendMarkdownCodePrintMode = 'prose-wrap',
  onHostClose,
  defaultDirOverride,
  componentsPatch,
  proseSize = 'lg',
  toolboxLeadingActions,
}: MarkdownViewerProps) {
  const [viewModeUncontrolled, setViewModeUncontrolled] =
    useState<MarkdownViewMode>(defaultViewMode);
  const viewMode = viewModeProp ?? viewModeUncontrolled;
  const setViewMode = useCallback(
    (mode: MarkdownViewMode) => {
      onViewModeChange?.(mode);
      if (viewModeProp === undefined) {
        setViewModeUncontrolled(mode);
      }
    },
    [viewModeProp, onViewModeChange],
  );
  const [navigationVisibleUncontrolled, setNavigationVisibleUncontrolled] = useState(
    defaultNavigationVisible,
  );
  const navigationVisible =
    navigationVisibleProp !== undefined ? navigationVisibleProp : navigationVisibleUncontrolled;
  const setNavigationVisible = useCallback(
    (visible: boolean) => {
      onNavigationVisibleChange?.(visible);
      if (navigationVisibleProp === undefined) {
        setNavigationVisibleUncontrolled(visible);
      }
    },
    [navigationVisibleProp, onNavigationVisibleChange],
  );
  const [entityLabels, setEntityLabels] = useState<string[]>([...DEFAULT_ENTITY_LABELS]);
  const [entityThreshold, setEntityThreshold] = useState(DEFAULT_ENTITY_THRESHOLD);
  const [entities, setEntities] = useState<ExtractedEntity[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const extractAbortRef = useRef<AbortController | null>(null);
  const [headings, setHeadings] = useState<Array<{ id: string; text: string; level: number }>>([]);
  const lastSentContentRef = useRef<string>(content);
  const hasLocalEditsRef = useRef(false);
  const prevContentRevisionRef = useRef<string | undefined>(contentRevision);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const changeWithAiEnabled =
    enableChangeWithAi !== undefined ? enableChangeWithAi : isEditable;
  const changeWithAiConfirm =
    changeWithAiConfirmBeforeApply ?? isEditable;
  const [isDocumentExporting, setIsDocumentExporting] = useState(false);
  const [isPdfPrinting, setIsPdfPrinting] = useState(false);
  const [printControls, setPrintControls] = useState<PrintAreaControls | null>(null);
  const [printSettings, setPrintSettings] = useState<SchemaPrintSettings>(() => ({
    ...DEFAULT_SCHEMA_PRINT_SETTINGS,
    logoMode: 'company',
    showQr: false,
    showEntityId: false,
    showSchemaAndId: true,
    documentNumber: printConfig?.documentNumber?.trim() ?? '',
    referenceDocumentNumber: printConfig?.referenceDocumentNumber?.trim() ?? '',
    companyId: resolvePrintCompanyIdForPicker(
      '',
      useCompanyStore.getState().selectedCompany?.id,
    ),
    ...initialPrintSettings,
  }));
  const { selectedCompanyId } = useSeedPrintCompanyFromStore(setPrintSettings);
  const pendingPrintRef = useRef(false);
  const trimmedCustomCompanyLogo = printSettings.customCompanyLogoUrl.trim();
  const hasValidCustomCompanyLogo =
    printSettings.useCustomCompanyLogo &&
    trimmedCustomCompanyLogo !== '' &&
    isSafePrintLogoUrl(trimmedCustomCompanyLogo);
  const effectivePrintCompanyId = resolvePrintCompanyIdForPicker(
    printSettings.companyId,
    selectedCompanyId,
  );
  const { logoUrl: companyPrintLogoUrl, isLoading: isCompanyPrintLogoLoading } =
    useCompanyPrintLogo(
      effectivePrintCompanyId,
      enablePrint &&
        printSettings.logoMode === 'company' &&
        !hasValidCustomCompanyLogo &&
        effectivePrintCompanyId !== '',
    );
  /** Single source for preview, raw, entities, PDF — updated on explicit save */
  const [committedContent, setCommittedContent] = useState(content);
  /** Initial document at load / history pick — reset target and diff baseline (not updated on Save) */
  const [baselineContent, setBaselineContent] = useState(content);
  /** Latest markdown for diff (editor draft or last committed save) */
  const [compareMarkdown, setCompareMarkdown] = useState(content);
  const [diffSessionId, setDiffSessionId] = useState(0);
  const editorRef = useRef<MarkdownEditorHandle | null>(null);
  const [viewSwitchConfirmOpen, setViewSwitchConfirmOpen] = useState(false);
  const [pendingViewMode, setPendingViewMode] = useState<MarkdownViewMode | null>(null);
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  /** Prefer explicit prop (e.g. agent output language); otherwise UI language store direction. */
  const languageDirDefault = useMemo(
    () => resolveMarkdownDirFromLanguage(language ?? defaultLang),
    [language, defaultLang],
  );
  const effectiveDefaultDirOverride = defaultDirOverride ?? languageDirDefault;
  const [dirOverride, setDirOverride] = useState<MarkdownDirOverride>(
    () =>
      defaultDirOverride ??
      resolveMarkdownDirFromLanguage(
        useLanguageStore.getState().language ?? getDefaultLanguage(),
      ),
  );
  const defaultDirOverrideRef = useLatestRef(effectiveDefaultDirOverride);

  // Keep document direction in sync when language default / prop changes
  // (toolbox can still override afterward until the next language or content revision).
  useEffect(() => {
    setDirOverride(effectiveDefaultDirOverride);
  }, [effectiveDefaultDirOverride]);

  const contentPropRef = useLatestRef(content);
  const committedContentRef = useLatestRef(committedContent);

  // New upstream response (e.g. AI apply, history pick) — drop local draft and sync editor.
  // Depend only on contentRevision so store-save id churn does not re-enter this path.
  // Do not reset baseline here: baseline stays the pre-change document for diff review.
  useLayoutEffect(() => {
    if (contentRevision === undefined) return;
    const prev = prevContentRevisionRef.current;
    prevContentRevisionRef.current = contentRevision;
    if (prev === undefined || prev === contentRevision) return;

    const next = contentPropRef.current;
    hasLocalEditsRef.current = false;
    lastSentContentRef.current = next;
    setCommittedContent((prevContent) =>
      isMarkdownContentEquivalent(prevContent, next) ? prevContent : next,
    );
    setCompareMarkdown((prevCompare) =>
      isMarkdownContentEquivalent(prevCompare, next) ? prevCompare : next,
    );
    // New agent run / response identity — re-apply language-based dir (user may override after).
    setDirOverride(defaultDirOverrideRef.current);
    editorRef.current?.resetToContent(next);
  }, [contentRevision]);

  // Apply output-language direction as soon as a stream starts (toolbox is hidden while streaming).
  useEffect(() => {
    if (!isStreaming) return;
    setDirOverride(defaultDirOverrideRef.current);
  }, [isStreaming]);

  // Sync from parent when content changes externally (new AI response, not our own edit echo).
  // While streaming, render from the live `content` prop — do not setState per token
  // (that caused React #185 / max update depth). Do not advance lastSentContentRef here
  // so the final buffer is committed when isStreaming flips to false.
  useEffect(() => {
    if (isStreaming) {
      return;
    }

    if (content === lastSentContentRef.current) {
      return;
    }
    if (isMarkdownContentEquivalent(content, lastSentContentRef.current)) {
      hasLocalEditsRef.current = false;
      lastSentContentRef.current = content;
      return;
    }
    // Local editor/save is ahead of stale parent prop until store echoes our content
    if (hasLocalEditsRef.current && lastSentContentRef.current.trim()) {
      return;
    }
    // Do not clobber a local save with stale/empty parent content (store lag or failed persist)
    if (!content.trim() && lastSentContentRef.current.trim()) {
      return;
    }
    // Already showing this document — avoid setState storms when parent re-sends equivalents
    if (isMarkdownContentEquivalent(content, committedContentRef.current)) {
      lastSentContentRef.current = content;
      return;
    }

    lastSentContentRef.current = content;
    setCommittedContent((prev) =>
      isMarkdownContentEquivalent(prev, content) ? prev : content,
    );
    if (!hasLocalEditsRef.current) {
      setBaselineContent((prev) =>
        isMarkdownContentEquivalent(prev, content) ? prev : content,
      );
      setCompareMarkdown((prev) =>
        isMarkdownContentEquivalent(prev, content) ? prev : content,
      );
    }
  }, [content, isStreaming]);
  const hasCommittedChangesFromBaseline = useMemo(
    () => !isMarkdownContentEquivalent(committedContent, baselineContent),
    [committedContent, baselineContent],
  );

  const hasEditorUnsavedChanges = useCallback(() => {
    if (viewMode !== 'editor' || !isEditable) return false;
    return editorRef.current?.hasUnsavedChanges() ?? false;
  }, [viewMode, isEditable]);

  const handleContentChange = useCallback(
    async (newContent: string, options?: { immediate?: boolean }) => {
      hasLocalEditsRef.current = true;
      lastSentContentRef.current = newContent;
      setCommittedContent(newContent);
      await onChange?.(newContent, options);
    },
    [onChange],
  );

  const markdownAnalyticsEditable = isEditable && viewMode === 'preview';

  const handleAnalyticsFenceSourceChange = useCallback(
    (fenceIndex: number, nextYamlBody: string) => {
      void handleContentChange(
        patchAnalyticsFenceInMarkdown(committedContentRef.current, fenceIndex, nextYamlBody),
        { immediate: true },
      );
    },
    [handleContentChange],
  );

  const handleDashboardFenceSourceChange = useCallback(
    (fenceIndex: number, nextBody: string) => {
      void handleContentChange(
        patchDashboardFenceInMarkdown(committedContentRef.current, fenceIndex, nextBody),
        { immediate: true },
      );
    },
    [handleContentChange],
  );

  const handleEditorSave = useCallback(
    async (savedContent: string) => {
      if (!savedContent.trim() && committedContent.trim()) {
        toast.error('Could not read editor content. Try again or switch tabs and back.');
        // Throw so MarkdownEditor does not treat this as a successful save.
        throw new Error('Could not read editor content');
      }
      await handleContentChange(savedContent, { immediate: true });
      setCompareMarkdown(savedContent);
      setEntities([]);
      onEntitiesChange?.([]);
    },
    [committedContent, handleContentChange, onEntitiesChange],
  );

  const handleResetToBaseline = useCallback(() => {
    editorRef.current?.resetToContent(baselineContent);
    hasLocalEditsRef.current = false;
    lastSentContentRef.current = baselineContent;
    setCommittedContent(baselineContent);
    setCompareMarkdown(baselineContent);
    setEntities([]);
    onEntitiesChange?.([]);
  }, [baselineContent, onEntitiesChange]);

  const applyViewMode = useCallback(
    (mode: MarkdownViewMode) => {
      if (mode === 'diff') {
        const latest = editorRef.current?.getMarkdown() ?? committedContent;
        setCompareMarkdown(latest);
        setDiffSessionId((id) => id + 1);
      }
      setViewMode(mode);
      setPendingViewMode(null);
      setViewSwitchConfirmOpen(false);
    },
    [committedContent],
  );

  const handleEditorSaveSuccess = useCallback(() => {
    applyViewMode('preview');
  }, [applyViewMode]);

  const handleEditorEscapeConfirm = useCallback(() => {
    applyViewMode('preview');
    onHostClose?.();
  }, [applyViewMode, onHostClose]);

  const handleEditorDraftChange = useCallback(
    (markdown: string) => {
      setCompareMarkdown(markdown);
      // Embedded form fields: push draft into parent form state (form Save persists).
      // Do not setCommittedContent here — that would echo into MarkdownEditor.content
      // and replaceAll mid-typing (cursor jump).
      if (embedded && onChange) {
        hasLocalEditsRef.current = true;
        lastSentContentRef.current = markdown;
        void onChange(markdown);
      }
    },
    [embedded, onChange],
  );

  const syncEditorDraftToCommitted = useCallback(
    async (persist = false) => {
      if (!isEditable) return committedContent;
      const live = editorRef.current?.getMarkdown() ?? committedContent;
      if (!live.trim() || isMarkdownContentEquivalent(live, committedContent)) {
        return live;
      }

      hasLocalEditsRef.current = true;
      lastSentContentRef.current = live;
      setCommittedContent(live);
      setCompareMarkdown(live);
      await onChange?.(live, persist ? { immediate: true } : undefined);
      return live;
    },
    [isEditable, committedContent, onChange],
  );

  const syncEditorDraftToCommittedRef = useLatestRef(syncEditorDraftToCommitted);

  const prevViewModeRef = useRef(viewMode);
  useEffect(() => {
    const previous = prevViewModeRef.current;
    prevViewModeRef.current = viewMode;
    if (previous === 'editor' && viewMode === 'preview' && isEditable) {
      void syncEditorDraftToCommittedRef.current(true);
    }
  }, [viewMode, isEditable]);

  const handleViewModeChange = useCallback(
    (next: MarkdownViewMode) => {
      if (next === viewMode) return;

      const leavingEditor = viewMode === 'editor' && next !== 'editor';

      if (leavingEditor && next === 'preview' && isEditable) {
        void syncEditorDraftToCommitted(true).then(() => applyViewMode(next));
        return;
      }

      const editorUnsaved = leavingEditor && hasEditorUnsavedChanges();

      if (
        isEditable &&
        (editorUnsaved || (leavingEditor && hasCommittedChangesFromBaseline))
      ) {
        setPendingViewMode(next);
        setViewSwitchConfirmOpen(true);
        return;
      }

      applyViewMode(next);
    },
    [
      viewMode,
      isEditable,
      hasEditorUnsavedChanges,
      hasCommittedChangesFromBaseline,
      applyViewMode,
      syncEditorDraftToCommitted,
    ],
  );

  const handleViewSwitchSave = useCallback(async () => {
    const next = pendingViewMode;
    if (!next) return;
    try {
      if (viewMode === 'editor') {
        await editorRef.current?.save();
      }
      applyViewMode(next);
    } catch {
      // save handler shows toast
    }
  }, [pendingViewMode, viewMode, applyViewMode]);

  const handleViewSwitchDiscard = useCallback(() => {
    const next = pendingViewMode;
    if (!next) return;
    if (viewMode === 'editor') {
      editorRef.current?.resetToContent(committedContent);
    }
    applyViewMode(next);
  }, [pendingViewMode, viewMode, committedContent, applyViewMode]);

  const liveCleanContent = useMemo(() => {
    // Live prop while streaming — avoids committing every token into state.
    const source = isStreaming ? content : committedContent;
    return cleanMarkdownContent(source, { streaming: isStreaming });
  }, [isStreaming, content, committedContent]);

  // Coalesce ReactMarkdown remounts while streaming (~10–12 fps). Token props can
  // arrive faster than the remark pipeline can keep up on long documents.
  const [paintedStreamingContent, setPaintedStreamingContent] = useState(liveCleanContent);
  const paintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPaintAtRef = useRef(0);
  const latestStreamContentRef = useLatestRef(liveCleanContent);

  useEffect(() => {
    if (!isStreaming) {
      if (paintTimerRef.current !== null) {
        clearTimeout(paintTimerRef.current);
        paintTimerRef.current = null;
      }
      lastPaintAtRef.current = 0;
      setPaintedStreamingContent(liveCleanContent);
      return;
    }

    const STREAM_PAINT_MS = 90;
    const paintNow = () => {
      lastPaintAtRef.current = Date.now();
      setPaintedStreamingContent(latestStreamContentRef.current);
    };

    const elapsed = Date.now() - lastPaintAtRef.current;
    if (lastPaintAtRef.current === 0 || elapsed >= STREAM_PAINT_MS) {
      if (paintTimerRef.current !== null) {
        clearTimeout(paintTimerRef.current);
        paintTimerRef.current = null;
      }
      paintNow();
      return;
    }

    if (paintTimerRef.current !== null) return;
    paintTimerRef.current = setTimeout(() => {
      paintTimerRef.current = null;
      paintNow();
    }, STREAM_PAINT_MS - elapsed);
  }, [isStreaming, liveCleanContent]);

  const displayContent = isStreaming ? paintedStreamingContent : liveCleanContent;

  const {
    bySchema: gradianLinkBySchema,
    labels: gradianLinkLabels,
    getLabel: getGradianLinkLabel,
    reload: reloadGradianLinkLabels,
  } = useGradianEntityLinkLabels(isStreaming ? '' : displayContent);

  const gradianLinkLabelsContextValue = useMemo(
    () => ({
      labels: gradianLinkLabels,
      reload: reloadGradianLinkLabels,
      getLabel: getGradianLinkLabel,
    }),
    [gradianLinkLabels, reloadGradianLinkLabels, getGradianLinkLabel],
  );

  /** Markdown with gradian links flattened to `Schema: Title` for PDF/Word/print pipelines. */
  const printFlatContent = useMemo(
    () =>
      replaceGradianLinksWithPlainLabels(displayContent, gradianLinkLabels, {
        origin: typeof window !== 'undefined' ? window.location.origin : undefined,
      }),
    [displayContent, gradianLinkLabels],
  );

  const markdownPreviewParts = useMemo(
    () => getMarkdownPreviewParts(displayContent),
    [displayContent],
  );
  
  // Memoize navigationHeadingLevels array to prevent unnecessary re-renders
  const navigationLevelsKey = useMemo(() => {
    if (!navigationHeadingLevels || navigationHeadingLevels.length === 0) return '';
    return JSON.stringify([...navigationHeadingLevels].sort());
  }, [navigationHeadingLevels]);
  
  // Memoize content key to detect actual content changes
  const contentKey = useMemo(() => {
    return displayContent || '';
  }, [displayContent]);

  const markdownContentRef = useRef<HTMLDivElement>(null);
  const articleRef = contentRootRef ?? markdownContentRef;
  
  // Track previous values to prevent unnecessary state updates
  const prevContentKeyRef = useRef<string>('');
  const prevNavigationLevelsKeyRef = useRef<string>('');
  
  // Extract headings for navigation using remark parser
  useEffect(() => {
    // Skip while streaming — full remark heading passes fight the token paint loop.
    if (isStreaming) {
      return;
    }

    // Check if we actually need to extract headings
    if (!navigationLevelsKey || !contentKey) {
      setHeadings((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    
    // Skip if content and navigation levels haven't changed
    if (contentKey === prevContentKeyRef.current && navigationLevelsKey === prevNavigationLevelsKeyRef.current) {
      return;
    }
    
    // Update refs
    prevContentKeyRef.current = contentKey;
    prevNavigationLevelsKeyRef.current = navigationLevelsKey;
    
    let cancelled = false;
    
    // Parse navigationHeadingLevels from the stable key
    const levels = navigationLevelsKey ? JSON.parse(navigationLevelsKey) : [];
    
    // Extract headings asynchronously using remark
    extractHeadings(contentKey, levels)
      .then((extracted) => {
        if (!cancelled) {
          loggingCustom(LogType.CLIENT_LOG, 'log', `✅ Extracted headings: ${extracted.length} headings`);
          loggingCustom(LogType.CLIENT_LOG, 'log', `Extracted heading IDs: ${extracted.map(h => `#${h.id}`).join(', ')}`);
          
          // Only update if headings actually changed
          setHeadings((prevHeadings) => {
            const prevKey = JSON.stringify(prevHeadings.map(h => h.id));
            const newKey = JSON.stringify(extracted.map(h => h.id));
            if (prevKey === newKey) {
              return prevHeadings;
            }
            return extracted;
          });
          
          // Verify headings exist in preview article after render (skip when side nav owns heading ids)
          if (!enableNavigationToggle) {
            setTimeout(() => {
              if (!cancelled) {
                const root = articleRef.current ?? document.querySelector<HTMLElement>('article.prose');
                const found = extracted.map(({ id }) => {
                  if (!root || !id?.trim()) return { id, found: false };
                  const element = queryElementByHeadingId(root, id);
                  return { id, found: !!element };
                });
                const missing = found.filter((f) => !f.found);
                if (missing.length > 0) {
                  loggingCustom(
                    LogType.CLIENT_LOG,
                    'warn',
                    `⚠️ Some heading IDs not found in preview DOM: ${missing.map((m) => `#${m.id}`).join(', ')}`,
                  );
                }
              }
            }, 1000);
          }
        }
      })
      .catch((error) => {
        if (!cancelled) {
          loggingCustom(LogType.CLIENT_LOG, 'error', `❌ Error extracting headings: ${error instanceof Error ? error.message : String(error)}`);
          setHeadings((prev) => prev.length > 0 ? [] : prev);
        }
      });
    
    return () => {
      cancelled = true;
    };
  }, [contentKey, navigationLevelsKey, isStreaming]);
  
  // Side navigation owns scroll/hash sync; scroll spy is only for external onNavigationData consumers.
  const activeHeadingId = useMarkdownScrollSpy(headings, {
    enabled: viewMode === 'preview' && !enableNavigationToggle,
    contentRootRef: articleRef,
  });
  
  // Use ref to track previous values and avoid unnecessary updates
  const prevHeadingsRef = useRef<string>('');
  const prevActiveIdRef = useRef<string | undefined>(undefined);
  
  // Notify parent of navigation data (memoized callback to prevent infinite loops)
  const stableOnNavigationData = useRef(onNavigationData);
  useEffect(() => {
    stableOnNavigationData.current = onNavigationData;
  }, [onNavigationData]);
  
  // Notify parent of navigation data
  useEffect(() => {
    if (!stableOnNavigationData.current) return;
    
    // Create a stable key to compare headings
    const headingsKey = JSON.stringify(headings.map(h => h.id));
    const headingsChanged = headingsKey !== prevHeadingsRef.current;
    const activeIdChanged = activeHeadingId !== prevActiveIdRef.current;
    
    // Only update if something actually changed
    if (headingsChanged || activeIdChanged) {
      prevHeadingsRef.current = headingsKey;
      prevActiveIdRef.current = activeHeadingId;
      
      stableOnNavigationData.current({ headings, activeHeadingId });
    }
    // Note: onNavigationData is tracked via ref in the previous useEffect, so we don't need it here
    // This keeps the dependency array size constant
  }, [headings, activeHeadingId]);
  
  // Memoize sticky headings to prevent recreating components unnecessarily
  const stickyHeadingsKey = useMemo(() => {
    if (!stickyHeadings || stickyHeadings.length === 0) return '';
    return JSON.stringify([...stickyHeadings].sort());
  }, [stickyHeadings]);
  
  // Track when markdown is fully loaded
  const [markdownLoadedTimestamp, setMarkdownLoadedTimestamp] = useState<number | undefined>(undefined);
  
  // Detect when markdown rendering is complete (skip re-scheduling when content string unchanged)
  const displayContentRenderKeyRef = useRef(displayContent);
  useEffect(() => {
    if (viewMode !== 'preview' || !displayContent) {
      displayContentRenderKeyRef.current = '';
      setMarkdownLoadedTimestamp((prev) => (prev === undefined ? prev : undefined));
      return;
    }

    if (displayContentRenderKeyRef.current === displayContent) {
      return;
    }
    displayContentRenderKeyRef.current = displayContent;

    let cancelled = false;
    let renderDoneTimer: ReturnType<typeof setTimeout> | undefined;

    const startTimer = setTimeout(() => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          renderDoneTimer = setTimeout(() => {
            if (!cancelled) {
              setMarkdownLoadedTimestamp(Date.now());
            }
          }, 100);
        });
      });
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(startTimer);
      if (renderDoneTimer) clearTimeout(renderDoneTimer);
    };
  }, [displayContent, viewMode]);

  // Create components with sticky headings configuration (memoized)
  const markdownComponents = useMemo(() => {
    const levels = stickyHeadingsKey ? JSON.parse(stickyHeadingsKey) : [];
    return createMarkdownComponents(levels, markdownLoadedTimestamp, deferMermaid, {
      isStreaming,
      deferInfographic,
      deferGenoraForm,
      deferAnalytics,
    });
  }, [stickyHeadingsKey, markdownLoadedTimestamp, deferMermaid, deferInfographic, deferGenoraForm, deferAnalytics, isStreaming]);

  // SECURITY: enforce safe link behavior (no javascript:/data: XSS, no reverse tabnabbing)
  const secureMarkdownComponents = useMemo(() => {
    const baseComponents = markdownComponents || {};
    const dangerousProtocols = /^\s*(javascript|data|vbscript|file):/i;
    const PatchedAnchor = componentsPatch?.a as React.ComponentType<any> | undefined;

    const defaultAnchor = (props: any) => {
      const { href, children, ...rest } = props || {};
      const BaseAnchor = (baseComponents as any).a || 'a';
      const safeHref =
        href && typeof href === 'string' && !dangerousProtocols.test(href.trim())
          ? href
          : undefined;

      return (
        <BaseAnchor
          {...rest}
          href={safeHref}
          target={safeHref ? '_blank' : undefined}
          rel={safeHref ? 'noopener noreferrer nofollow' : undefined}
        >
          {children}
        </BaseAnchor>
      );
    };

    const secureAnchor = PatchedAnchor
      ? (props: any) => {
          const { href, ...rest } = props || {};
          const safeHref =
            href && typeof href === 'string' && !dangerousProtocols.test(href.trim())
              ? href
              : undefined;
          return <PatchedAnchor {...rest} href={safeHref} />;
        }
      : defaultAnchor;

    return {
      ...baseComponents,
      ...componentsPatch,
      a: secureAnchor,
    };
  }, [markdownComponents, componentsPatch]);

  const appendMarkdownComponents = useMemo(() => {
    const levels = stickyHeadingsKey ? JSON.parse(stickyHeadingsKey) : [];
    return createMarkdownComponents(
      levels,
      markdownLoadedTimestamp,
      deferMermaid,
      { codeBlockPrintMode: appendMarkdownCodePrintMode, isStreaming, deferInfographic, deferGenoraForm, deferAnalytics },
    );
  }, [
    stickyHeadingsKey,
    markdownLoadedTimestamp,
    deferMermaid,
    appendMarkdownCodePrintMode,
    isStreaming,
    deferInfographic,
    deferGenoraForm,
    deferAnalytics,
  ]);

  const secureAppendMarkdownComponents = useMemo(() => {
    const baseComponents = appendMarkdownComponents || {};
    const dangerousProtocols = /^\s*(javascript|data|vbscript|file):/i;

    return {
      ...baseComponents,
      a: (props: any) => {
        const { href, children, ...rest } = props || {};
        const BaseAnchor = (baseComponents as any).a || 'a';
        const safeHref =
          href && typeof href === 'string' && !dangerousProtocols.test(href.trim())
            ? href
            : undefined;

        return (
          <BaseAnchor
            {...rest}
            href={safeHref}
            target={safeHref ? '_blank' : undefined}
            rel={safeHref ? 'noopener noreferrer nofollow' : undefined}
          >
            {children}
          </BaseAnchor>
        );
      },
    };
  }, [appendMarkdownComponents]);

  const trimmedAppendMarkdown = appendMarkdown?.trim() ?? '';

  const contentDir = useMemo(
    () => resolveMarkdownContentDirFromParts([displayContent, trimmedAppendMarkdown]),
    [displayContent, trimmedAppendMarkdown],
  );

  const effectiveContentDir = useMemo(
    () => resolveEffectiveMarkdownBodyDir(dirOverride, contentDir),
    [dirOverride, contentDir],
  );

  const forcedBlockDir =
    dirOverride === 'rtl' || dirOverride === 'ltr' ? dirOverride : null;

  // Per-block RTL/LTR from each row’s first word (or forced override).
  useLayoutEffect(() => {
    if (viewMode !== 'preview') return;
    // Auto: inherit article `dir="auto"` / detected RTL. Do not stamp each
    // block from its first Latin word (breaks mixed FA/EN summaries).
    if (dirOverride === 'auto' && !forcedBlockDir) return;
    const root = articleRef.current;
    if (!root) return;

    let debounceTimer: ReturnType<typeof setTimeout> | undefined;
    const apply = () => applyMarkdownRowDirections(root, forcedBlockDir);

    apply();

    const observer = new MutationObserver(() => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(apply, isStreaming ? 160 : 0);
    });
    observer.observe(root, { childList: true, subtree: true, characterData: true });

    return () => {
      clearTimeout(debounceTimer);
      observer.disconnect();
    };
  }, [
    viewMode,
    displayContent,
    trimmedAppendMarkdown,
    markdownLoadedTimestamp,
    isStreaming,
    forcedBlockDir,
    dirOverride,
  ]);

  const defaultPdfDocumentTitle = useMemo(
    () =>
      resolveMarkdownPdfDocumentTitle(displayContent, [
        pdfDocumentTitle,
        printConfig?.documentTitle,
        printConfig?.documentNumber,
      ]),
    [
      displayContent,
      pdfDocumentTitle,
      printConfig?.documentTitle,
      printConfig?.documentNumber,
    ],
  );

  const runDocumentExport = useCallback(
    async (format: MarkdownDocumentExportFormat, headerConfig?: PrintHeaderConfig) => {
      if (viewMode !== 'preview' || !displayContent?.trim()) {
        return;
      }

      const docTitle =
        headerConfig?.documentTitle?.trim() || defaultPdfDocumentTitle;

      if (format === 'word') {
        await exportMarkdownToWord(printFlatContent, {
          filename: buildGradianWordFilename(docTitle, new Date(), { agentId: pdfAgentId }),
          title: docTitle,
          printConfig: headerConfig,
          contentDir: effectiveContentDir,
        });
        return;
      }

      const printArea = printControls?.printArea ?? null;
      const hasGradianLinks = gradianLinkBySchema.size > 0;
      // preferMarkdownPdfExport skips HTML for hang-prone host pages (Mermaid/GraphViewer),
      // but React-only embeds (analytics / ui / …) cannot be rendered by markdown→PDF.
      const needsReactEmbedHtmlPdf = markdownNeedsHtmlPdfForReactEmbeds(printFlatContent);
      const useHtmlPdfExport =
        enablePrint &&
        Boolean(printArea) &&
        (!hasGradianLinks || needsReactEmbedHtmlPdf) &&
        (!preferMarkdownPdfExport || needsReactEmbedHtmlPdf);
      if (needsReactEmbedHtmlPdf && enablePrint && !printArea) {
        throw new PdfExportError(
          'Print area is not ready yet. Wait for the preview to finish loading, then export again.',
        );
      }
      if (useHtmlPdfExport && printArea) {
        try {
          await waitForMarkdownPreviewReady(contentRootRef, 20_000);
          await exportPrintAreaHtmlToPdf(printArea, {
            filename: buildGradianPdfFilename(docTitle, new Date(), { agentId: pdfAgentId }),
            title: docTitle,
            printCss: printControls?.printCss,
            landscape: headerConfig?.pageOrientation === 'landscape',
            showPageNumbers: printSettings.showPageNumber,
          });
          return;
        } catch (htmlExportError) {
          // React embeds become raw YAML in markdown→PDF — never silently fall back.
          if (needsReactEmbedHtmlPdf) {
            loggingCustom(
              LogType.CLIENT_LOG,
              'error',
              `HTML PDF export failed (React embeds require live snapshot): ${
                htmlExportError instanceof Error
                  ? htmlExportError.message
                  : String(htmlExportError)
              }`,
            );
            throw htmlExportError instanceof PdfExportError
              ? htmlExportError
              : new PdfExportError(
                  htmlExportError instanceof Error && htmlExportError.message.trim()
                    ? htmlExportError.message.trim()
                    : 'Failed to export PDF with UI/analytics embeds. Wait for charts to finish, then try again.',
                );
          }
          // Oversized Mermaid-only snapshots may still fall back to markdown→PDF.
          loggingCustom(
            LogType.CLIENT_LOG,
            'warn',
            `HTML PDF export failed; falling back to markdown PDF: ${
              htmlExportError instanceof Error ? htmlExportError.message : String(htmlExportError)
            }`,
          );
        }
      }

      await exportMarkdownToPdf(printFlatContent, {
        filename: buildGradianPdfFilename(docTitle, new Date(), { agentId: pdfAgentId }),
        title: docTitle,
        printConfig: headerConfig,
        contentDir: effectiveContentDir,
      });
    },
    [
      viewMode,
      displayContent,
      printFlatContent,
      gradianLinkBySchema,
      defaultPdfDocumentTitle,
      pdfAgentId,
      printControls?.printArea,
      printControls?.printCss,
      enablePrint,
      preferMarkdownPdfExport,
      printSettings.showPageNumber,
      contentRootRef,
      effectiveContentDir,
    ],
  );

  const resolvePrintHeaderConfig = useCallback(
    (headerConfig?: PrintHeaderConfig) =>
      buildMarkdownExportPrintConfig({
        printSettings,
        basePrintConfig: headerConfig ?? printConfig,
        defaultTitle: defaultPdfDocumentTitle,
        companyLogoUrl: companyPrintLogoUrl,
        confidentialLabel: printSettings.showConfidentialBadge
          ? getT(TRANSLATION_KEYS.BADGE_CONFIDENTIAL, language, defaultLang) || 'Confidential'
          : undefined,
        sopLabels: {
          no: getT(TRANSLATION_KEYS.LABEL_PRINT_SOP_NO, language, defaultLang) || 'No:',
          referenceNo:
            getT(TRANSLATION_KEYS.LABEL_PRINT_SOP_REFERENCE_NO, language, defaultLang) ||
            'Ref. No:',
          effectiveDate:
            getT(TRANSLATION_KEYS.LABEL_PRINT_SOP_EFFECTIVE_DATE, language, defaultLang) ||
            'Effective Date:',
          title: getT(TRANSLATION_KEYS.LABEL_PRINT_SOP_TITLE, language, defaultLang) || 'Title:',
          page: getT(TRANSLATION_KEYS.LABEL_PRINT_PAGE, language, defaultLang) || 'Page',
          pageOf: getT(TRANSLATION_KEYS.LABEL_PRINT_PAGE_OF, language, defaultLang) || 'of',
        },
      }),
    [
      printSettings,
      printConfig,
      defaultPdfDocumentTitle,
      companyPrintLogoUrl,
      language,
      defaultLang,
    ],
  );

  const runPrintViaPdf = useCallback(
    async (headerConfig?: PrintHeaderConfig) => {
      if (viewMode !== 'preview' || !displayContent?.trim()) {
        return;
      }

      const mergedPrintConfig = resolvePrintHeaderConfig(headerConfig);
      const docTitle =
        mergedPrintConfig?.documentTitle?.trim() || defaultPdfDocumentTitle;

      setIsPdfPrinting(true);
      try {
        const printArea = printControls?.printArea ?? null;
        let blob: Blob;
        const hasGradianLinks = gradianLinkBySchema.size > 0;
        const needsReactEmbedHtmlPdf = markdownNeedsHtmlPdfForReactEmbeds(printFlatContent);
        const useHtmlPdfExport =
          enablePrint &&
          Boolean(printArea) &&
          (!hasGradianLinks || needsReactEmbedHtmlPdf) &&
          (!preferMarkdownPdfExport || needsReactEmbedHtmlPdf);
        if (needsReactEmbedHtmlPdf && enablePrint && !printArea) {
          throw new PdfExportError(
            'Print area is not ready yet. Wait for the preview to finish loading, then try again.',
          );
        }
        if (useHtmlPdfExport && printArea) {
          try {
            await waitForMarkdownPreviewReady(contentRootRef, 20_000);
            blob = await fetchPrintAreaHtmlPdfBlob(printArea, {
              filename: buildGradianPdfFilename(docTitle, new Date(), { agentId: pdfAgentId }),
              title: docTitle,
              printCss: printControls?.printCss,
              landscape: mergedPrintConfig?.pageOrientation === 'landscape',
              showPageNumbers: printSettings.showPageNumber,
            });
          } catch (htmlExportError) {
            if (needsReactEmbedHtmlPdf) {
              loggingCustom(
                LogType.CLIENT_LOG,
                'error',
                `HTML PDF print failed (React embeds require live snapshot): ${
                  htmlExportError instanceof Error
                    ? htmlExportError.message
                    : String(htmlExportError)
                }`,
              );
              throw htmlExportError instanceof PdfExportError
                ? htmlExportError
                : new PdfExportError(
                    htmlExportError instanceof Error && htmlExportError.message.trim()
                      ? htmlExportError.message.trim()
                      : 'Failed to print PDF with UI/analytics embeds. Wait for charts to finish, then try again.',
                  );
            }
            loggingCustom(
              LogType.CLIENT_LOG,
              'warn',
              `HTML PDF print failed; falling back to markdown PDF: ${
                htmlExportError instanceof Error ? htmlExportError.message : String(htmlExportError)
              }`,
            );
            blob = await fetchMarkdownPdfBlob(printFlatContent, {
              filename: buildGradianPdfFilename(docTitle, new Date(), { agentId: pdfAgentId }),
              title: docTitle,
              printConfig: mergedPrintConfig,
              contentDir: effectiveContentDir,
            });
          }
        } else {
          blob = await fetchMarkdownPdfBlob(printFlatContent, {
            filename: buildGradianPdfFilename(docTitle, new Date(), { agentId: pdfAgentId }),
            title: docTitle,
            printConfig: mergedPrintConfig,
            contentDir: effectiveContentDir,
          });
        }
        await printPdfBlob(blob);
      } finally {
        setIsPdfPrinting(false);
      }
    },
    [
      viewMode,
      displayContent,
      printFlatContent,
      gradianLinkBySchema,
      defaultPdfDocumentTitle,
      pdfAgentId,
      resolvePrintHeaderConfig,
      printControls?.printArea,
      printControls?.printCss,
      enablePrint,
      preferMarkdownPdfExport,
      printSettings.showPageNumber,
      contentRootRef,
      effectiveContentDir,
    ],
  );

  const handleExportDocument = useCallback(
    async (format: MarkdownDocumentExportFormat): Promise<boolean | void> => {
      if (viewMode !== 'preview' || !displayContent?.trim()) {
        return false;
      }

      if (
        printSettings.logoMode === 'company' &&
        !hasValidCustomCompanyLogo &&
        isCompanyPrintLogoLoading
      ) {
        toast.message(
          getT(TRANSLATION_KEYS.MESSAGE_LOADING_COMPANY_LOGO, language, defaultLang) ||
            'Loading company logo…',
        );
        return false;
      }

      setIsDocumentExporting(true);
      try {
        await runDocumentExport(format, resolvePrintHeaderConfig());
      } catch (error) {
        loggingCustom(
          LogType.CLIENT_LOG,
          'error',
          `Document export error: ${error instanceof Error ? error.message : String(error)}`,
        );
        throw error;
      } finally {
        setIsDocumentExporting(false);
      }
    },
    [
      viewMode,
      displayContent,
      runDocumentExport,
      resolvePrintHeaderConfig,
      printSettings.logoMode,
      hasValidCustomCompanyLogo,
      isCompanyPrintLogoLoading,
      language,
      defaultLang,
    ],
  );

  const handleExportPdf = useCallback(
    () => handleExportDocument('pdf'),
    [handleExportDocument],
  );

  // Word export — hide for now; re-enable later with showWordExport / onExportWord
  // const handleExportWord = useCallback(
  //   () => handleExportDocument('word'),
  //   [handleExportDocument],
  // );

  // AI agent handler
  const handleAiAgentClick = useCallback(() => {
    setIsAiModalOpen(true);
  }, []);

  const handlePrintControls = useCallback((controls: PrintAreaControls) => {
    setPrintControls((prev) => {
      if (
        prev &&
        prev.print === controls.print &&
        prev.isPrinting === controls.isPrinting &&
        prev.label === controls.label &&
        prev.printArea === controls.printArea &&
        prev.printCss === controls.printCss
      ) {
        return prev;
      }
      return controls;
    });
  }, []);

  const runPrint = useCallback(async () => {
    await runPrintViaPdf();
  }, [runPrintViaPdf]);

  const printAfterPreviewReady = useCallback(async () => {
    await waitForMarkdownPreviewReady(articleRef);
    await runPrint();
  }, [runPrint]);

  const handleApplyEnhancedText = useCallback(
    async (enhancedText: string) => {
      const next = enhancedText.trim();
      if (!next) return;

      hasLocalEditsRef.current = false;
      lastSentContentRef.current = next;
      setCommittedContent(next);
      setCompareMarkdown(next);
      setEntities([]);
      onEntitiesChange?.([]);
      editorRef.current?.resetToContent(next);
      await onChange?.(next, { immediate: true });
      onChangeWithAiApplied?.(next);

      const resolvedSuccessTitle =
        resolveDisplayLabel(changeWithAiSuccessTitle, language, defaultLang) || 'Content updated';
      const resolvedSuccessDescription = changeWithAiSuccessDescription
        ? resolveDisplayLabel(changeWithAiSuccessDescription, language, defaultLang)
        : undefined;
      toast.success(resolvedSuccessTitle, {
        description: resolvedSuccessDescription || undefined,
      });
      setIsAiModalOpen(false);
    },
    [
      changeWithAiSuccessDescription,
      changeWithAiSuccessTitle,
      onChange,
      onChangeWithAiApplied,
      onEntitiesChange,
      language,
      defaultLang,
    ],
  );


  const handleStopExtract = useCallback(() => {
    extractAbortRef.current?.abort();
    extractAbortRef.current = null;
    setIsExtracting(false);
  }, []);

  const handleExtract = useCallback(async () => {
    const text = displayContent?.trim();
    if (!text) {
      toast.error('No content to extract entities from.');
      return;
    }
    if (entityLabels.length === 0) {
      toast.error('Add at least one entity type label.');
      return;
    }

    extractAbortRef.current?.abort();
    const abort = new AbortController();
    extractAbortRef.current = abort;

    setIsExtracting(true);
    try {
      const response = await fetch('/api/markdown/extract-entities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          labels: entityLabels,
          threshold: entityThreshold,
        }),
        signal: abort.signal,
      });

      const payload = (await response.json()) as {
        success?: boolean;
        error?: string;
        data?: ExtractedEntity[];
      };

      if (abort.signal.aborted) {
        return;
      }

      if (!response.ok || !payload.success || !payload.data) {
        throw new Error(
          typeof payload.error === 'string'
            ? payload.error
            : 'Entity extraction failed',
        );
      }

      setEntities(payload.data);
      onEntitiesChange?.(payload.data);
      setViewMode('entities');
      toast.success(`Extracted ${payload.data.length} entities`);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      const message = err instanceof Error ? err.message : 'Entity extraction failed';
      loggingCustom(LogType.CLIENT_LOG, 'error', `Entity extraction: ${message}`);
      toast.error(message);
    } finally {
      if (extractAbortRef.current === abort) {
        extractAbortRef.current = null;
      }
      setIsExtracting(false);
    }
  }, [displayContent, entityLabels, entityThreshold, onEntitiesChange]);

  useEffect(() => {
    return () => {
      extractAbortRef.current?.abort();
    };
  }, []);

  const hasContent = !!displayContent && displayContent.trim().length > 0;

  const handlePrintClick = useCallback(() => {
    if (!enablePrint || !hasContent) return;

    if (viewMode !== 'preview') {
      pendingPrintRef.current = true;
      if (viewMode === 'editor' && isEditable) {
        void syncEditorDraftToCommitted(true).then(() => handleViewModeChange('preview'));
      } else {
        handleViewModeChange('preview');
      }
      return;
    }

    if (
      printSettings.logoMode === 'company' &&
      !hasValidCustomCompanyLogo &&
      isCompanyPrintLogoLoading
    ) {
      toast.message(
        getT(TRANSLATION_KEYS.MESSAGE_LOADING_COMPANY_LOGO, language, defaultLang) ||
          'Loading company logo…',
      );
      return;
    }

    void printAfterPreviewReady();
  }, [
    enablePrint,
    hasContent,
    viewMode,
    isEditable,
    syncEditorDraftToCommitted,
    handleViewModeChange,
    printAfterPreviewReady,
    printSettings.logoMode,
    hasValidCustomCompanyLogo,
    isCompanyPrintLogoLoading,
    language,
    defaultLang,
  ]);

  useEffect(() => {
    if (!enablePrint || !pendingPrintRef.current || viewMode !== 'preview') {
      return;
    }

    let cancelled = false;
    pendingPrintRef.current = false;

    void (async () => {
      if (cancelled) return;
      if (
        printSettings.logoMode === 'company' &&
        !hasValidCustomCompanyLogo &&
        isCompanyPrintLogoLoading
      ) {
        return;
      }
      await printAfterPreviewReady();
    })();

    return () => {
      cancelled = true;
    };
  }, [
    enablePrint,
    viewMode,
    printAfterPreviewReady,
    printSettings.logoMode,
    hasValidCustomCompanyLogo,
    isCompanyPrintLogoLoading,
  ]);

  const showSideNavigation =
    enableNavigationToggle && navigationVisible && hasContent && viewMode === 'preview';
  const showDiffApprovalNavigation = isEditable && hasContent && viewMode === 'diff';
  /** RTL: nav on the right; LTR/auto: nav on the left. */
  const navigationOnRight = effectiveContentDir === 'rtl';

  const handleDiffDocumentChange = useCallback((markdown: string) => {
    hasLocalEditsRef.current = true;
    lastSentContentRef.current = markdown;
    setCommittedContent(markdown);
    setCompareMarkdown(markdown);
  }, []);

  const printDocumentSubtitle =
    documentSubtitleProp?.trim() || printConfig?.documentNumber?.trim() || undefined;

  const markdownContent = (
      <>
      {viewMode === 'entities' ? (
        <div className="my-4 space-y-4">
          {enableExtractEntities && (
            <MarkdownExtractedEntitiesToolbox
              hasContent={hasContent}
              entityLabels={entityLabels}
              onEntityLabelsChange={setEntityLabels}
              entityThreshold={entityThreshold}
              onEntityThresholdChange={setEntityThreshold}
              onExtractClick={handleExtract}
              onStopExtract={handleStopExtract}
              isExtracting={isExtracting}
            />
          )}
          <MarkdownEntityView
            source={displayContent}
            entities={entities}
            isExtracting={isExtracting}
          />
        </div>
      ) : viewMode === 'editor' ? (
        <div className={cn('no-print min-w-0 max-w-full', embedded ? 'mt-0' : 'my-4')}>
          <MarkdownEditor
            ref={editorRef}
            key={`markdown-editor-${editorRemountKey}`}
            content={committedContent}
            baselineContent={baselineContent}
            showHeader={!embedded}
            embedded={embedded}
            onSave={handleEditorSave}
            onSaveSuccess={embedded ? undefined : handleEditorSaveSuccess}
            onDraftChange={handleEditorDraftChange}
            onReset={embedded ? undefined : handleResetToBaseline}
            onEscapeConfirm={embedded ? undefined : handleEditorEscapeConfirm}
            escapeClosesHost={!embedded && typeof onHostClose === 'function'}
            enableChangeWithAi={changeWithAiEnabled}
            readOnly={false}
            className="min-w-0 w-full max-w-full"
          />
          {showEndLine && <EndLine />}
        </div>
      ) : viewMode === 'diff' ? (
        <div className="my-4">
          <MarkdownDiffReview
            key={`diff-session-${diffSessionId}`}
            baselineMarkdown={baselineContent}
            currentMarkdown={compareMarkdown}
            showApprovalNavigation={showDiffApprovalNavigation}
            onDocumentChange={handleDiffDocumentChange}
            className="w-full"
          />
          {showEndLine && <EndLine />}
        </div>
      ) : viewMode === 'raw' ? (
        <div className="no-print my-4">
          <CodeViewer
            key={displayContent} // Force re-render when content changes
            code={displayContent}
            programmingLanguage="markdown"
            title={getT(TRANSLATION_KEYS.MARKDOWN_RAW_TITLE, language, defaultLang)}
          />
          {showEndLine && <EndLine />}
        </div>
      ) : (
        <article 
          ref={articleRef as React.RefObject<HTMLDivElement>}
          dir={effectiveContentDir === 'auto' ? 'auto' : effectiveContentDir}
          lang={effectiveContentDir === 'rtl' ? 'fa' : undefined}
          data-md-dir-forced={forcedBlockDir ?? undefined}
          className={cn(
            'prose dark:prose-invert min-w-0 w-full max-w-full overflow-x-clip [overflow-clip-margin:0.75rem] wrap-break-word overflow-wrap-anywhere',
            proseSize === 'sm' && 'prose-sm',
            proseSize === 'base' && 'prose-base',
            proseSize === 'lg' && 'prose-lg',
            '[&_pre]:max-w-full [&_pre]:overflow-x-auto [&_.my-6]:max-w-full [&_.my-6]:overflow-x-auto [&_blockquote]:overflow-visible',
            forcedBlockDir === 'rtl' &&
              'text-right [&_p]:!text-right [&_li]:!text-right [&_h1]:!text-right [&_h2]:!text-right [&_h3]:!text-right [&_h4]:!text-right',
            forcedBlockDir === 'ltr' &&
              'text-left [&_p]:!text-left [&_li]:!text-left [&_h1]:!text-left [&_h2]:!text-left [&_h3]:!text-left [&_h4]:!text-left',
            !forcedBlockDir &&
              '[&_p]:text-start [&_li]:text-start [&_h1]:text-start [&_h2]:text-start [&_h3]:text-start [&_h4]:text-start',
          )}
          key={
            isStreaming
              ? `stream:${Math.floor(displayContent.length / 48)}`
              : displayContent
          }
        >
          <MarkdownDirProvider override={dirOverride} contentDir={effectiveContentDir}>
          <MarkdownAnalyticsFenceProvider
            markdownEditable={markdownAnalyticsEditable}
            onAnalyticsFenceSourceChange={handleAnalyticsFenceSourceChange}
            onDashboardFenceSourceChange={handleDashboardFenceSourceChange}
          >
          <GradianEntityLinkLabelsProvider value={gradianLinkLabelsContextValue}>
            {gradianLinkBySchema.size > 0 ? (
              <div className="no-print">
                <GradianEntityLinkSummaryStrip
                  bySchema={gradianLinkBySchema}
                  labels={gradianLinkLabels}
                  onRetry={reloadGradianLinkLabels}
                />
              </div>
            ) : null}
            {markdownPreviewParts.frontMatter ? (
              <YamlFrontMatterPanel data={markdownPreviewParts.frontMatter} />
            ) : null}
            <MarkdownBodyWithPanels
              body={markdownPreviewParts.body}
              components={secureMarkdownComponents}
              contentKey={
                isStreaming
                  ? `stream:${Math.floor(displayContent.length / 48)}`
                  : displayContent
              }
            />
            {trimmedAppendMarkdown ? (
              <ReactMarkdown
                remarkPlugins={MARKDOWN_REMARK_PLUGINS}
                rehypePlugins={MARKDOWN_REHYPE_PLUGINS as any}
                components={secureAppendMarkdownComponents as any}
                urlTransform={markdownUrlTransform}
                skipHtml={false}
              >
                {trimmedAppendMarkdown}
              </ReactMarkdown>
            ) : null}
          </GradianEntityLinkLabelsProvider>
          </MarkdownAnalyticsFenceProvider>
          </MarkdownDirProvider>
          {isStreaming ? <StreamingDotPulse /> : null}
          {showEndLine && <EndLine />}
        </article>
      )}
      </>
  );

  const printedOrPlainContent = enablePrint ? (
    <PrintAreaWrapper
      hideToolbar
      showLogo={showPrintLogo}
      showDocumentHeader={showDocumentHeader}
      isolatePrint={isolatePrint}
      logoClassName={PRINT_HEADER_LOGO_COMPACT_CLASS}
      schemaSingularLabel={defaultPdfDocumentTitle}
      documentSubtitle={printDocumentSubtitle}
      documentTitle={defaultPdfDocumentTitle}
      qrHref={printQrHref}
      qrSizePx={printQrSize}
      printSettings={printSettings}
      companyId={effectivePrintCompanyId}
      onPrintControls={handlePrintControls}
    >
      {prependContent}
      {markdownContent}
    </PrintAreaWrapper>
  ) : prependContent ? (
    <>
      {prependContent}
      {markdownContent}
    </>
  ) : (
    markdownContent
  );

  const markdownBody = (
    <div className={cn(enableNavigationToggle && 'flex gap-8 relative min-w-0 max-w-full')}>
      <div
        className={cn(
          // Clip X in both modes so RTL + Crepe block-handle cannot create a page-wide
          // scroll canvas that hides the document body (selection toolbar is portaled/fixed).
          // overflow-clip-margin keeps RTL quote edges from being cropped flush.
          'min-w-0 max-w-full overflow-x-clip [overflow-clip-margin:0.75rem]',
          enableNavigationToggle ? 'flex-1' : 'w-full',
          showSideNavigation && (navigationOnRight ? 'order-1' : 'order-2'),
        )}
      >
        {printedOrPlainContent}
      </div>
      {showSideNavigation && (
        <div
          className={cn(
            'no-print hidden lg:block shrink-0 w-64',
            navigationOnRight ? 'order-2' : 'order-1',
          )}
        >
          <MarkdownNavigation
            source={committedContent}
            contentRootRef={articleRef}
          />
        </div>
      )}
    </div>
  );

  return (
    <div
      className={cn(
        'flex min-w-0 w-full flex-col',
        embedded ? 'gap-3' : 'gap-4',
      )}
    >
      {showToggle ? (
        <MarkdownToolbox
          viewMode={viewMode}
          onViewModeChange={handleViewModeChange}
          onExportPdf={handleExportPdf}
          // Word export — hide for now; re-enable later
          // onExportWord={handleExportWord}
          // Form embeds: editor ↔ preview only (no export / diff / nav chrome).
          compact={embedded}
          showPdfExport={embedded ? false : showPdfExport}
          showWordExport={false}
          // showWordExport={true}
          showEditor={isEditable}
          showRaw={!embedded}
          showDiff={embedded ? false : isEditable}
          showChangeWithAi={embedded ? false : changeWithAiEnabled}
          changeWithAiLabel={changeWithAiLabel}
          onAiAgentClick={
            embedded || !changeWithAiEnabled ? undefined : handleAiAgentClick
          }
          hasContent={hasContent}
          enableNavigationToggle={embedded ? false : enableNavigationToggle}
          navigationVisible={navigationVisible}
          onNavigationVisibleChange={setNavigationVisible}
          dirOverride={dirOverride}
          onDirOverrideChange={setDirOverride}
          enableExtractEntities={embedded ? false : enableExtractEntities}
          documentUrl={embedded ? null : documentUrl}
          openDocumentLabel={openDocumentLabel}
          printSettings={printSettings}
          onPrintSettingsChange={setPrintSettings}
          companyId={selectedCompanyId}
          defaultDocumentTitle={defaultPdfDocumentTitle}
          defaultDocumentNumber={printConfig?.documentNumber ?? ''}
          leadingActions={toolboxLeadingActions}
        />
      ) : null}

      {markdownBody}

      {changeWithAiEnabled && (
        <ProfessionalWritingModal
          isOpen={isAiModalOpen}
          onOpenChange={setIsAiModalOpen}
          initialText={committedContent || ''}
          defaultWritingStyle="custom"
          confirmBeforeApply={changeWithAiConfirm}
          applyConfirmTitle={changeWithAiConfirmTitle}
          applyConfirmMessage={changeWithAiConfirmMessage}
          onApply={handleApplyEnhancedText}
        />
      )}

      {viewSwitchConfirmOpen ? (
        <ConfirmationMessage
          isOpen={viewSwitchConfirmOpen}
          onOpenChange={(open) => {
            if (!open) {
              setViewSwitchConfirmOpen(false);
              setPendingViewMode(null);
            }
          }}
          title={getT(TRANSLATION_KEYS.TITLE_UNSAVED_CHANGES, language, defaultLang)}
          message={getTranslationsArray(TRANSLATION_KEYS.MARKDOWN_UNSAVED_SWITCH_MESSAGE)}
          variant="warning"
          buttons={[
            {
              label: getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang),
              variant: 'outline',
              action: () => {
                setViewSwitchConfirmOpen(false);
                setPendingViewMode(null);
              },
            },
            {
              label: getT(TRANSLATION_KEYS.BUTTON_DISCARD, language, defaultLang),
              variant: 'destructive',
              action: handleViewSwitchDiscard,
            },
            {
              label: getT(TRANSLATION_KEYS.BUTTON_SAVE, language, defaultLang),
              variant: 'default',
              icon: 'Save',
              action: handleViewSwitchSave,
            },
          ]}
          size="md"
        />
      ) : null}
    </div>
  );
}

MarkdownViewer.displayName = 'MarkdownViewer';
