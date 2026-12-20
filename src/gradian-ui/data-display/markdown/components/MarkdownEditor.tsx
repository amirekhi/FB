'use client';

import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  forwardRef,
  useImperativeHandle,
} from 'react';
import '@milkdown/crepe/theme/common/style.css';
import './markdown-crepe-theme.css';
import './markdown-editor.css';
import { editorViewCtx } from '@milkdown/core';
import type { Ctx } from '@milkdown/ctx';
import { redoCommand, undoCommand } from '@milkdown/plugin-history';
import { redoDepth, undoDepth } from '@milkdown/prose/history';
import { callCommand, insert, replaceAll } from '@milkdown/utils';
import { createMarkdownCrepeEditor } from '../utils/create-markdown-crepe-editor';
import { annotateCrepeEditorTooltips } from '../utils/annotate-crepe-toolbar-tooltips';
import { installCrepeHeadingDropdownPortal } from '../utils/portal-crepe-heading-dropdown';
import { restoreEditorCursor } from '../utils/gradian-entity-link/clear-at-command-query';
import {
  MILKDOWN_DESTROY_DELAY_MS,
  crepeHasActiveAiStream,
  safeDestroyCrepe,
  safeGetCrepeMarkdown,
} from '../utils/milkdown-editor-utils';
import {
  applyTextAlignToMarkdownFromState,
  hydrateTextAlignFromMarkdown,
  stripAlignedHtmlForEditor,
} from '../utils/crepe-text-align-commands';
import { useCrepeThemeIsDark } from '../utils/use-crepe-theme-mode';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Save,
  Loader2,
  Check,
  Undo2,
  Redo2,
  ClipboardPaste,
  Copy,
  RotateCcw,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getT, getTranslationsArray } from '@/gradian-ui/shared/utils/translation-utils';
import { ConfirmationMessage } from '@/gradian-ui/form-builder/form-elements/components/ConfirmationMessage';
import { ProfessionalWritingModal } from '@/gradian-ui/communication/professional-writing';
import { canonicalizeTypedMarkdownFences } from '../utils/canonicalize-typed-markdown-fences.util';
import { isMarkdownContentEquivalent } from '../utils/clean-markdown-content';
import {
  getMarkdownBodyForEditor,
  mergeEditorMarkdownWithFrontMatter,
  splitMarkdownFrontMatter,
} from '../utils/parse-yaml-front-matter';
import { resolveMarkdownContentDir } from '../utils/markdown-direction';
import { GradianEntityLinkInsertDialog } from './gradian-entity-link/GradianEntityLinkInsertDialog';
import { GradianDashboardComponentInsertDialog } from './gradian-entity-link/GradianDashboardComponentInsertDialog';
import { useLanguageStore } from '@/stores/language.store';
import {
  getDefaultLanguage,
  isRTL,
} from '@/gradian-ui/shared/utils/language-utils';
import { useSchemas } from '@/gradian-ui/schema-manager/hooks/use-schemas';
import {
  getPendingMarkdownAiMode,
  setPendingMarkdownAiMode,
} from '../markdown-ai/utils/markdown-ai-provenance';
import { formatMarkdownAiMenuMode } from '../markdown-ai/utils/enrich-approval-items-with-ai-provenance';
import type { MarkdownAiMenuMode } from '../markdown-ai/types/markdown-ai.types';

const EDITOR_TOOL_BTN =
  'h-8 w-8 rounded-xl border border-slate-200/90 bg-white p-0 text-slate-600 shadow-none transition-[transform,background-color,border-color,color] duration-150 hover:-translate-y-px hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:bg-white/[0.08] dark:hover:text-zinc-50';

const EDITOR_TOOL_BTN_PRIMARY =
  'h-8 gap-1.5 rounded-xl px-3 shadow-none transition-[transform,background-color] duration-150 hover:-translate-y-px';

export interface MarkdownEditorHandle {
  getMarkdown: () => string;
  hasUnsavedChanges: () => boolean;
  save: () => Promise<void>;
  /** Replace editor document without persisting */
  resetToContent: (markdown: string) => void;
}

export interface MarkdownEditorProps {
  content: string;
  /** Initial document — unsaved state and reset target */
  baselineContent?: string;
  readOnly?: boolean;
  className?: string;
  rootId?: string;
  showHeader?: boolean;
  headerTitle?: string;
  /**
   * Form-field embed: parent supplies the input chrome; Crepe top-bar stays in-flow
   * (not sticky) so FormDialog ScrollArea cannot clip or teleport it.
   */
  embedded?: boolean;
  /** Manual save only — called when the user clicks Save Changes */
  onSave?: (content: string) => Promise<void> | void;
  /**
   * Called after a successful interactive save (toolbar / Ctrl+S confirm).
   * Not called for imperative `ref.save()` (e.g. unsaved view-switch dialog).
   */
  onSaveSuccess?: () => void;
  /** Revert editor + viewer committed state to {@link baselineContent} */
  onReset?: () => void;
  /** Fired on each edit so diff view can compare against the live draft */
  onDraftChange?: (markdown: string) => void;
  /**
   * Called after the user confirms Escape exit (close editor / host dialog).
   * Escape is intercepted while editing so the parent dialog does not dismiss immediately.
   */
  onEscapeConfirm?: () => void;
  /**
   * When true, Escape confirmation copy mentions closing the host AI dialog.
   * Also elevates {@link ConfirmationMessage} above nested dialogs.
   */
  escapeClosesHost?: boolean;
  /**
   * Show overall "Change with AI" (Professional Writing) in the header and Crepe top bar.
   * Defaults to enabled when the editor is not read-only.
   */
  enableChangeWithAi?: boolean;
}

export const MarkdownEditor = forwardRef<MarkdownEditorHandle, MarkdownEditorProps>(
function MarkdownEditor(
  {
  content,
  baselineContent,
  readOnly = false,
  className = '',
  rootId = 'milkdown-editor-root',
  showHeader = true,
  headerTitle,
  embedded = false,
  onSave,
  onSaveSuccess,
  onReset,
  onDraftChange,
  onEscapeConfirm,
  escapeClosesHost = false,
  enableChangeWithAi,
}: MarkdownEditorProps,
  ref,
) {
  const changeWithAiEnabled =
    enableChangeWithAi !== undefined ? enableChangeWithAi : !readOnly;
  // Warm schemas-summary React Query / IndexedDB failover cache so Link-to-record
  // can resolve schema options without a fresh /api/schemas?summary=true round-trip.
  useSchemas({
    summary: true,
    enabled: !readOnly,
    callerName: 'MarkdownEditor.link-to-record',
  });

  const editorRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const crepeRef = useRef<ReturnType<typeof createMarkdownCrepeEditor> | null>(null);
  const editorInstanceRef = useRef<any>(null);
  const contentRef = useRef<string>(content);
  const onSaveRef = useRef(onSave);
  const onSaveSuccessRef = useRef(onSaveSuccess);
  const onDraftChangeRef = useRef(onDraftChange);
  const isEditorInitializedRef = useRef<boolean>(false);
  const getContentFnRef = useRef<(() => string) | null>(null); // Store function to get current content
  const [mounted, setMounted] = useState(false);
  const isDark = useCrepeThemeIsDark(mounted);
  const language = useLanguageStore((s) => s.language || getDefaultLanguage());
  const defaultLang = getDefaultLanguage();
  const t = (key: string) => getT(key, language, defaultLang);
  const resolvedHeaderTitle = headerTitle ?? t(TRANSLATION_KEYS.MARKDOWN_EDITOR_TITLE);
  const aiMenuDir = isRTL(language) ? 'rtl' : 'ltr';
  const aiBadgeLabel = t(TRANSLATION_KEYS.LABEL_AI_BADGE) || 'AI';
  const [pendingAiMode, setPendingAiMode] = useState<MarkdownAiMenuMode | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [saveConfirmOpen, setSaveConfirmOpen] = useState(false);
  const [editorDir, setEditorDir] = useState<'rtl' | 'auto'>(() =>
    resolveMarkdownContentDir(content),
  );
  const lastSavedContentRef = useRef<string>(content);
  const prevPropContentRef = useRef<string>(content);
  const baselineContentRef = useRef<string>(baselineContent ?? content);
  const hasUnsavedChangesRef = useRef(false);
  /** Ignore Crepe `markdownUpdated` briefly after save/apply so serializer drift cannot flip unsaved back on. */
  const suppressUnsavedSyncUntilRef = useRef(0);
  const frontMatterRawRef = useRef<string | null>(null);
  const refreshHistoryStateRef = useRef<() => void>(() => {});
  const destroyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [linkToRecordOpen, setLinkToRecordOpen] = useState(false);
  const [dashboardComponentOpen, setDashboardComponentOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [escapeConfirmOpen, setEscapeConfirmOpen] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const onEscapeConfirmRef = useRef(onEscapeConfirm);
  const gradianInsertPosRef = useRef<number | null>(null);
  const onRequestLinkToRecordRef = useRef((insertPos: number | null) => {
    gradianInsertPosRef.current = insertPos;
    setLinkToRecordOpen(true);
  });
  const onRequestDashboardComponentRef = useRef((insertPos: number | null) => {
    gradianInsertPosRef.current = insertPos;
    setDashboardComponentOpen(true);
  });
  const onRequestProfessionalWritingRef = useRef(() => {
    setIsAiModalOpen(true);
  });

  useEffect(() => {
    onEscapeConfirmRef.current = onEscapeConfirm;
  }, [onEscapeConfirm]);

  // Intercept Escape while editing so the host AI dialog does not dismiss first.
  // Yield to Crepe when an AI stream is active ("Esc to cancel") so abortAICmd
  // can run against an injected aiSession instead of racing our confirm dialog.
  useEffect(() => {
    if (readOnly) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (linkToRecordOpen || dashboardComponentOpen || isAiModalOpen) return;
      // Collapse maximized editor before host/escape confirm.
      if (isMaximized) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        setIsMaximized(false);
        return;
      }
      if (typeof onEscapeConfirm !== 'function') return;
      // Let Crepe handle Esc for AI stream cancel / instruction palette first.
      if (
        !escapeConfirmOpen &&
        (crepeHasActiveAiStream(crepeRef.current) ||
          Boolean(document.querySelector('.milkdown-ai-instruction')))
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if (escapeConfirmOpen) {
        setEscapeConfirmOpen(false);
        return;
      }
      setEscapeConfirmOpen(true);
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    readOnly,
    onEscapeConfirm,
    linkToRecordOpen,
    dashboardComponentOpen,
    isAiModalOpen,
    escapeConfirmOpen,
    isMaximized,
  ]);

  // Lock body scroll while the editor is maximized.
  useEffect(() => {
    if (!isMaximized || typeof document === 'undefined') return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isMaximized]);

  const handleEscapeConfirm = useCallback(() => {
    setEscapeConfirmOpen(false);
    const crepe = crepeRef.current;
    crepeRef.current = null;
    editorInstanceRef.current = null;
    isEditorInitializedRef.current = false;
    getContentFnRef.current = null;
    if (destroyTimeoutRef.current) {
      clearTimeout(destroyTimeoutRef.current);
      destroyTimeoutRef.current = null;
    }
    void (async () => {
      await safeDestroyCrepe(crepe);
      onEscapeConfirmRef.current?.();
    })();
  }, []);

  const syncFrontMatterRef = useCallback((markdown: string) => {
    frontMatterRawRef.current = splitMarkdownFrontMatter(markdown).rawYaml;
  }, []);

  const resolvePersistedMarkdown = useCallback(
    (editorMarkdown: string): string => {
      const sourceMarkdown =
        contentRef.current ||
        lastSavedContentRef.current ||
        baselineContentRef.current ||
        content ||
        '';
      const merged = mergeEditorMarkdownWithFrontMatter(
        sourceMarkdown,
        editorMarkdown,
        frontMatterRawRef.current,
      );
      // Persist component ids in body — Crepe drops fence meta on serialize.
      const canonical = canonicalizeTypedMarkdownFences(merged);
      syncFrontMatterRef(canonical);
      return canonical;
    },
    [content, syncFrontMatterRef],
  );

  /** Crepe markdown + text-align HTML so view mode keeps alignment. */
  const readAlignedEditorMarkdown = useCallback((): string => {
    let editorMarkdown = safeGetCrepeMarkdown(
      crepeRef.current,
      getMarkdownBodyForEditor(contentRef.current || content || ''),
    );
    try {
      const editor = editorInstanceRef.current;
      if (editor) {
        editor.action((ctx: Ctx) => {
          const view = ctx.get(editorViewCtx);
          editorMarkdown = applyTextAlignToMarkdownFromState(
            editorMarkdown,
            view.state,
          );
        });
      }
    } catch {
      // Editor may be mid-teardown
    }
    return editorMarkdown;
  }, [content]);
  const readAlignedEditorMarkdownRef = useRef(readAlignedEditorMarkdown);
  useEffect(() => {
    readAlignedEditorMarkdownRef.current = readAlignedEditorMarkdown;
  }, [readAlignedEditorMarkdown]);

  const resolvePersistedMarkdownRef = useRef(resolvePersistedMarkdown);
  useEffect(() => {
    resolvePersistedMarkdownRef.current = resolvePersistedMarkdown;
  }, [resolvePersistedMarkdown]);

  const markEditorClean = useCallback((markdown: string) => {
    const persisted = resolvePersistedMarkdownRef.current(markdown);
    lastSavedContentRef.current = persisted;
    contentRef.current = persisted;
    hasUnsavedChangesRef.current = false;
    setHasUnsavedChanges(false);
    onDraftChangeRef.current?.(persisted);
    const nextDir = resolveMarkdownContentDir(persisted);
    setEditorDir((prev) => (prev === nextDir ? prev : nextDir));
  }, []);

  const syncUnsavedFromMarkdown = useCallback((markdown: string) => {
    const persisted = resolvePersistedMarkdownRef.current(markdown);
    onDraftChangeRef.current?.(persisted);
    const nextDir = resolveMarkdownContentDir(persisted);
    setEditorDir((prev) => (prev === nextDir ? prev : nextDir));
    if (Date.now() < suppressUnsavedSyncUntilRef.current) {
      return;
    }
    const unsaved = !isMarkdownContentEquivalent(persisted, lastSavedContentRef.current);
    hasUnsavedChangesRef.current = unsaved;
    setHasUnsavedChanges(unsaved);
  }, []);

  // Text-align is decoration-only; sync draft when alignment changes.
  useEffect(() => {
    if (readOnly) return;
    const onAlign = () => {
      try {
        syncUnsavedFromMarkdown(readAlignedEditorMarkdownRef.current());
      } catch {
        // ignore
      }
    };
    window.addEventListener('gradian-markdown-align', onAlign);
    return () => window.removeEventListener('gradian-markdown-align', onAlign);
  }, [readOnly, syncUnsavedFromMarkdown]);

  // Sync Crepe AI pending mode → wrapper attrs for diff-actions badge; clear when panel gone.
  useEffect(() => {
    if (!mounted) return;
    const root = wrapperRef.current;
    if (!root) return;

    const syncPending = () => {
      const mode = getPendingMarkdownAiMode();
      const hasDiffPanel = Boolean(root.querySelector('.milkdown-ai-diff-actions'));
      if (mode) {
        setPendingAiMode(mode);
        return;
      }
      if (!hasDiffPanel) {
        setPendingAiMode(null);
      }
    };

    syncPending();
    const intervalId = window.setInterval(syncPending, 400);
    const observer = new MutationObserver(() => {
      const hasDiffPanel = Boolean(root.querySelector('.milkdown-ai-diff-actions'));
      if (!hasDiffPanel && getPendingMarkdownAiMode()) {
        setPendingMarkdownAiMode(null);
        setPendingAiMode(null);
      } else {
        syncPending();
      }
    });
    observer.observe(root, { childList: true, subtree: true });

    return () => {
      window.clearInterval(intervalId);
      observer.disconnect();
    };
  }, [mounted]);

  const refreshHistoryState = useCallback(() => {
    const editor = editorInstanceRef.current;
    if (!editor) {
      setCanUndo(false);
      setCanRedo(false);
      return;
    }
    try {
      editor.action((ctx: Ctx) => {
        const view = ctx.get(editorViewCtx);
        setCanUndo(undoDepth(view.state) > 0);
        setCanRedo(redoDepth(view.state) > 0);
      });
    } catch {
      setCanUndo(false);
      setCanRedo(false);
    }
  }, []);

  useEffect(() => {
    refreshHistoryStateRef.current = refreshHistoryState;
  }, [refreshHistoryState]);

  const runHistoryCommand = useCallback(
    (command: typeof undoCommand | typeof redoCommand) => {
      const editor = editorInstanceRef.current;
      if (!editor) return;
      editor.action(callCommand(command.key));
      queueMicrotask(refreshHistoryState);
    },
    [refreshHistoryState],
  );

  const handleUndo = useCallback(() => {
    runHistoryCommand(undoCommand);
  }, [runHistoryCommand]);

  const handleRedo = useCallback(() => {
    runHistoryCommand(redoCommand);
  }, [runHistoryCommand]);

  const focusEditorView = useCallback(() => {
    const editor = editorInstanceRef.current;
    if (!editor) return;
    try {
      editor.action((ctx: Ctx) => {
        ctx.get(editorViewCtx).focus();
      });
    } catch {
      // View not ready
    }
  }, []);

  const handleCopy = useCallback(async () => {
    const crepe = crepeRef.current;
    if (!crepe || readOnly) return;
    focusEditorView();
    try {
      const markdown = safeGetCrepeMarkdown(crepe, contentRef.current || content || '');
      await navigator.clipboard.writeText(markdown);
      toast.success(t(TRANSLATION_KEYS.MESSAGE_COPIED_TO_CLIPBOARD), { engine: 'sileo' });
    } catch {
      try {
        document.execCommand('copy');
        toast.success(t(TRANSLATION_KEYS.MESSAGE_COPIED_TO_CLIPBOARD), { engine: 'sileo' });
      } catch {
        toast.error(t(TRANSLATION_KEYS.MESSAGE_FAILED_TO_COPY), { engine: 'sileo' });
      }
    }
  }, [readOnly, focusEditorView, t]);

  const handlePaste = useCallback(async () => {
    const editor = editorInstanceRef.current;
    if (!editor || readOnly) return;
    focusEditorView();
    try {
      const text = await navigator.clipboard.readText();
      if (!text) return;
      editor.action(insert(text));
      queueMicrotask(refreshHistoryState);
    } catch {
      toast.error('Could not paste from clipboard');
    }
  }, [readOnly, focusEditorView, refreshHistoryState]);

  const handleInsertGradianLinks = useCallback(
    (markdown: string) => {
      const editor = editorInstanceRef.current;
      if (!editor || readOnly) return;
      const insertPos = gradianInsertPosRef.current;
      gradianInsertPosRef.current = null;
      editor.action((ctx: Ctx) => {
        if (typeof insertPos === 'number') {
          restoreEditorCursor(ctx, insertPos);
        } else {
          try {
            ctx.get(editorViewCtx).focus();
          } catch {
            // view not ready
          }
        }
        // Second arg `true` = insert inline (keep surrounding paragraph text).
        insert(markdown, true)(ctx);
      });
      queueMicrotask(refreshHistoryState);
    },
    [readOnly, refreshHistoryState],
  );

  const handleInsertDashboardComponent = useCallback(
    (markdown: string) => {
      const editor = editorInstanceRef.current;
      if (!editor || readOnly) return;
      const insertPos = gradianInsertPosRef.current;
      gradianInsertPosRef.current = null;
      editor.action((ctx: Ctx) => {
        if (typeof insertPos === 'number') {
          restoreEditorCursor(ctx, insertPos);
        } else {
          try {
            ctx.get(editorViewCtx).focus();
          } catch {
            // view not ready
          }
        }
        insert(markdown)(ctx);
      });
      queueMicrotask(refreshHistoryState);
    },
    [readOnly, refreshHistoryState],
  );

  // Update refs when props change
  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  useEffect(() => {
    onSaveSuccessRef.current = onSaveSuccess;
  }, [onSaveSuccess]);

  useEffect(() => {
    onDraftChangeRef.current = onDraftChange;
  }, [onDraftChange]);

  useEffect(() => {
    baselineContentRef.current = baselineContent ?? content;
  }, [baselineContent, content]);

  useEffect(() => {
    contentRef.current = content;
    syncFrontMatterRef(content);
    setEditorDir(resolveMarkdownContentDir(content));
    if (isMarkdownContentEquivalent(content, lastSavedContentRef.current)) {
      lastSavedContentRef.current = content;
      syncUnsavedFromMarkdown(content);
    }
  }, [content, syncFrontMatterRef, syncUnsavedFromMarkdown]);

  // Handle SSR - avoid hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  // Initialize editor
  useEffect(() => {
    if (!mounted || !editorRef.current) return;
    
    // If editor is already initialized, don't reinitialize
    if (isEditorInitializedRef.current) return;

    let isDestroyed = false;
    isEditorInitializedRef.current = true;

    const initialMarkdown = contentRef.current || content || '';
    syncFrontMatterRef(initialMarkdown);

    // Crepe does not round-trip YAML front matter — load body only in the editor.
    // Strip aligned HTML so Crepe edits plain paragraphs; hydrate decorations after create.
    const editorBodySource = getMarkdownBodyForEditor(initialMarkdown);
    const crepe = createMarkdownCrepeEditor({
      root: editorRef.current,
      defaultValue: stripAlignedHtmlForEditor(editorBodySource),
      language,
      onRequestLinkToRecord: (insertPos) => {
        onRequestLinkToRecordRef.current(insertPos);
      },
      onRequestDashboardComponent: (insertPos) => {
        onRequestDashboardComponentRef.current(insertPos);
      },
      onRequestProfessionalWriting: changeWithAiEnabled
        ? () => {
            onRequestProfessionalWritingRef.current();
          }
        : undefined,
    });

    crepeRef.current = crepe;

    // Crepe uses ProseMirror — DOM input events miss most edits; use markdownUpdated
    crepe.on((listener) => {
      listener.markdownUpdated((ctx, markdown) => {
        if (isDestroyed) return;
        let nextMarkdown = markdown;
        try {
          const view = ctx.get(editorViewCtx);
          nextMarkdown = applyTextAlignToMarkdownFromState(markdown, view.state);
        } catch {
          // keep Crepe markdown when view/plugin state is unavailable
        }
        syncUnsavedFromMarkdown(nextMarkdown);
        try {
          refreshHistoryStateRef.current();
        } catch {
          // editorView may be unavailable during teardown
        }
      });
    });

    let tooltipObserver: MutationObserver | null = null;
    let disposeHeadingPortal: (() => void) | null = null;

    crepe
      .create()
      .then((editor) => {
        if (isDestroyed || !editor) return;

        editorInstanceRef.current = editor;

        getContentFnRef.current = () =>
          resolvePersistedMarkdownRef.current(
            readAlignedEditorMarkdownRef.current(),
          );

        try {
          editor.action((ctx: Ctx) => {
            const view = ctx.get(editorViewCtx);
            hydrateTextAlignFromMarkdown(view, editorBodySource);
          });
        } catch {
          // Hydration is best-effort
        }

        try {
          const initial = getContentFnRef.current();
          lastSavedContentRef.current = initial;
          syncUnsavedFromMarkdown(initial);
          refreshHistoryStateRef.current();
        } catch {
          // Editor may not be ready yet
        }

        const host = editorRef.current;
        if (host) {
          annotateCrepeEditorTooltips(host);
          tooltipObserver = new MutationObserver(() => {
            annotateCrepeEditorTooltips(host);
          });
          tooltipObserver.observe(host, {
            childList: true,
            subtree: true,
          });
          disposeHeadingPortal?.();
          disposeHeadingPortal = installCrepeHeadingDropdownPortal(host);
        }
      })
      .catch((error) => {
        if (!isDestroyed) {
          console.error('Error creating Milkdown editor:', error);
        }
      });

    // Cleanup function
    return () => {
      isDestroyed = true;
      disposeHeadingPortal?.();
      disposeHeadingPortal = null;
      tooltipObserver?.disconnect();
      tooltipObserver = null;
      const crepe = crepeRef.current;
      crepeRef.current = null;
      editorInstanceRef.current = null;
      isEditorInitializedRef.current = false;
      getContentFnRef.current = null;

      if (destroyTimeoutRef.current) {
        clearTimeout(destroyTimeoutRef.current);
      }

      if (crepe) {
        destroyTimeoutRef.current = setTimeout(() => {
          void safeDestroyCrepe(crepe).finally(() => {
            destroyTimeoutRef.current = null;
          });
        }, MILKDOWN_DESTROY_DELAY_MS);
      }
    };
  }, [mounted]);

  // Update content when it changes externally (only if different)
  // Compare against the previous prop, not contentRef (which is synced in another effect).
  useEffect(() => {
    if (!mounted || !editorInstanceRef.current) return;

    if (isMarkdownContentEquivalent(content, prevPropContentRef.current)) return;

    const editor = editorInstanceRef.current;

    if (!editor || !crepeRef.current) return;

    const timeoutId = setTimeout(() => {
      try {
        if (isMarkdownContentEquivalent(content, prevPropContentRef.current)) return;
        syncFrontMatterRef(content);
        const editorValue = getMarkdownBodyForEditor(content);
        editor.action(replaceAll(stripAlignedHtmlForEditor(editorValue), true));
        try {
          editor.action((ctx: Ctx) => {
            const view = ctx.get(editorViewCtx);
            hydrateTextAlignFromMarkdown(view, editorValue);
          });
        } catch {
          // Hydration is best-effort
        }
        contentRef.current = content;
        lastSavedContentRef.current = content;
        prevPropContentRef.current = content;
        syncUnsavedFromMarkdown(content);
        refreshHistoryStateRef.current();
      } catch (error) {
        console.warn('Editor not ready for content update:', error);
      }
    }, 50);

    return () => clearTimeout(timeoutId);
  }, [content, mounted, syncFrontMatterRef, syncUnsavedFromMarkdown]);

  // Force save function - gets current content and saves immediately
  const handleForceSave = useCallback(async (): Promise<boolean> => {
    if (!onSaveRef.current) {
      toast.error('No save handler provided');
      return false;
    }

    setIsSaving(true);
    setSaveStatus('saving');

    try {
      let currentContent = '';
      
      // Try to get content using the stored function first
      if (getContentFnRef.current) {
        try {
          currentContent = getContentFnRef.current();
        } catch (error) {
          console.warn('Could not get content from stored function, trying alternative method:', error);
        }
      }

      if (!currentContent.trim() && crepeRef.current) {
        currentContent = safeGetCrepeMarkdown(
          crepeRef.current,
          contentRef.current || content || '',
        );
      }

      // Fallback: Try to get content from stored editor instance
      if (!currentContent.trim() && editorInstanceRef.current) {
        try {
          const editor = editorInstanceRef.current;
          currentContent = await new Promise<string>((resolve, reject) => {
            try {
              editor.action((ctx: any) => {
                try {
                  const view = ctx.get('editorViewCtx');
                  const serializer = ctx.get('serializerCtx');
                  const root = ctx.get('rootCtx');
                  const markdown = serializer(root)(view.state.doc);
                  resolve(markdown);
                } catch (error) {
                  reject(error);
                }
              });
            } catch (error) {
              reject(error);
            }
          });
        } catch (error) {
          console.warn('Could not get content from editor instance:', error);
        }
      }

      // Last fallback: use tracked props/refs when serializer returned empty
      if (!currentContent.trim()) {
        const fallback =
          contentRef.current || lastSavedContentRef.current || content || '';
        if (fallback.trim()) {
          currentContent = fallback;
        }
      }

      if (!currentContent.trim() && (contentRef.current || content || '').trim()) {
        toast.error('Could not read editor content. Try again.');
        setSaveStatus('error');
        setTimeout(() => setSaveStatus('idle'), 3000);
        return false;
      }

      currentContent = resolvePersistedMarkdown(currentContent);

      // Suppress Crepe markdownUpdated while parent echoes the saved value.
      suppressUnsavedSyncUntilRef.current = Date.now() + 750;
      contentRef.current = currentContent;

      await onSaveRef.current(currentContent);

      // Prefer live editor serialization as the clean baseline (round-trip stable).
      let cleanBaseline = currentContent;
      try {
        const live =
          getContentFnRef.current?.() ||
          (crepeRef.current
            ? safeGetCrepeMarkdown(crepeRef.current, currentContent)
            : currentContent);
        cleanBaseline = resolvePersistedMarkdown(live);
      } catch {
        // keep currentContent baseline
      }
      suppressUnsavedSyncUntilRef.current = Date.now() + 750;
      markEditorClean(cleanBaseline);
      prevPropContentRef.current = cleanBaseline;

      setSaveStatus('saved');
      toast.success('Saved — preview, raw markdown, and entities are in sync');

      // Reset status after 2 seconds
      setTimeout(() => {
        setSaveStatus('idle');
      }, 2000);
      return true;
    } catch (error) {
      console.error('Error saving content:', error);
      // Keep draft marked unsaved if persist failed after we suppressed updates.
      suppressUnsavedSyncUntilRef.current = 0;
      hasUnsavedChangesRef.current = true;
      setHasUnsavedChanges(true);
      setSaveStatus('error');
      toast.error('Failed to save changes');
      
      // Reset status after 3 seconds
      setTimeout(() => {
        setSaveStatus('idle');
      }, 3000);
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [content, resolvePersistedMarkdown, markEditorClean]);

  const requestSaveConfirm = useCallback(() => {
    if (isSaving || readOnly) return;
    setSaveConfirmOpen(true);
  }, [isSaving, readOnly]);

  const handleSaveConfirm = useCallback(async () => {
    const saved = await handleForceSave();
    if (!saved) {
      throw new Error('Save failed');
    }
    setSaveConfirmOpen(false);
    onSaveSuccessRef.current?.();
  }, [handleForceSave]);

  useEffect(() => {
    // Form embeds hide the Save header; parent form owns persist (Ctrl+S would only confuse).
    if (readOnly || !mounted || !showHeader) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return;
      const wrapper = wrapperRef.current;
      if (!wrapper?.contains(document.activeElement)) return;

      event.preventDefault();
      if (isSaving) return;
      requestSaveConfirm();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [readOnly, mounted, showHeader, isSaving, requestSaveConfirm]);

  const applyContentToEditor = useCallback(
    (markdown: string) => {
      const editor = editorInstanceRef.current;
      if (!editor || !crepeRef.current) return;

      try {
        suppressUnsavedSyncUntilRef.current = Date.now() + 750;
        syncFrontMatterRef(markdown);
        const body = getMarkdownBodyForEditor(markdown);
        editor.action(replaceAll(stripAlignedHtmlForEditor(body), true));
        try {
          editor.action((ctx: Ctx) => {
            const view = ctx.get(editorViewCtx);
            hydrateTextAlignFromMarkdown(view, body);
          });
        } catch {
          // Hydration is best-effort
        }
        markEditorClean(markdown);
        prevPropContentRef.current = markdown;
        refreshHistoryStateRef.current();
      } catch (error) {
        console.warn('Could not apply markdown to editor:', error);
      }
    },
    [syncFrontMatterRef, markEditorClean],
  );

  useImperativeHandle(
    ref,
    () => ({
      getMarkdown: () => {
        if (getContentFnRef.current) {
          try {
            return getContentFnRef.current();
          } catch {
            // fall through
          }
        }
        const editorMarkdown = getMarkdownBodyForEditor(contentRef.current || content || '');
        return resolvePersistedMarkdown(editorMarkdown);
      },
      hasUnsavedChanges: () => hasUnsavedChangesRef.current,
      save: async () => {
        await handleForceSave();
      },
      resetToContent: (markdown: string) => applyContentToEditor(markdown),
    }),
    [content, handleForceSave, applyContentToEditor, resolvePersistedMarkdown],
  );

  const handleResetClick = useCallback(() => {
    const target = baselineContent ?? baselineContentRef.current;
    applyContentToEditor(target);
    onReset?.();
  }, [baselineContent, onReset, applyContentToEditor]);

  const getLiveMarkdownForAi = useCallback(() => {
    if (getContentFnRef.current) {
      try {
        return getContentFnRef.current();
      } catch {
        // fall through
      }
    }
    return resolvePersistedMarkdown(
      getMarkdownBodyForEditor(contentRef.current || content || ''),
    );
  }, [content, resolvePersistedMarkdown]);

  const handleApplyEnhancedText = useCallback(
    (enhancedText: string) => {
      const next = enhancedText.trim();
      if (!next) return;
      const editor = editorInstanceRef.current;
      if (!editor || !crepeRef.current) {
        syncUnsavedFromMarkdown(next);
        setIsAiModalOpen(false);
        return;
      }

      try {
        // Allow unsaved detection after AI replace (unlike reset/save apply).
        // Keep existing front matter via syncUnsavedFromMarkdown → resolvePersistedMarkdown.
        suppressUnsavedSyncUntilRef.current = 0;
        const body = getMarkdownBodyForEditor(next);
        editor.action(replaceAll(stripAlignedHtmlForEditor(body), true));
        try {
          editor.action((ctx: Ctx) => {
            const view = ctx.get(editorViewCtx);
            hydrateTextAlignFromMarkdown(view, body);
          });
        } catch {
          // Hydration is best-effort
        }
        syncUnsavedFromMarkdown(body);
        prevPropContentRef.current = resolvePersistedMarkdown(body);
        refreshHistoryStateRef.current();
        toast.success(language === 'fa' ? 'محتوا به‌روزرسانی شد' : 'Content updated');
      } catch (error) {
        console.warn('Could not apply AI markdown to editor:', error);
        toast.error(t(TRANSLATION_KEYS.MARKDOWN_EDITOR_SAVE_FAILED));
      }
      setIsAiModalOpen(false);
    },
    [language, resolvePersistedMarkdown, syncUnsavedFromMarkdown, t],
  );

  const canReset = !readOnly && hasUnsavedChanges;
  const pendingAiBadgeText = pendingAiMode
    ? `${aiBadgeLabel} · ${formatMarkdownAiMenuMode(pendingAiMode)}`
    : aiBadgeLabel;

  if (!mounted) {
    return (
      <div
        className={cn(
          'markdown-editor-wrapper font-sans',
          embedded
            ? 'min-h-[280px] rounded-xl bg-transparent p-2'
            : 'min-h-[400px] rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-white/[0.08] dark:bg-card',
          className,
        )}
        dir={editorDir}
        lang={editorDir === 'rtl' ? 'fa' : undefined}
        data-embedded={embedded ? 'true' : undefined}
        data-ai-menu-dir={aiMenuDir}
        data-markdown-ai-pending={pendingAiMode ? 'true' : undefined}
        data-markdown-ai-mode={pendingAiMode ?? undefined}
        style={
          pendingAiMode
            ? ({
                ['--md-ai-badge' as string]: JSON.stringify(pendingAiBadgeText),
              } as React.CSSProperties)
            : undefined
        }
        ref={editorRef}
      >
        <div className="flex items-center justify-center h-full">
          <div className="text-slate-500 dark:text-slate-400">
            {t(TRANSLATION_KEYS.MARKDOWN_EDITOR_LOADING)}
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {isMaximized ? (
        <button
          type="button"
          aria-label={t(TRANSLATION_KEYS.MARKDOWN_EDITOR_MINIMIZE)}
          className="fixed inset-0 z-[190] cursor-default border-0 bg-slate-950/55 backdrop-blur-[2px]"
          onClick={() => setIsMaximized(false)}
        />
      ) : null}
    <div
      ref={wrapperRef}
      className={cn(
        'markdown-editor-wrapper flex min-w-0 flex-col font-sans',
        // Maximized: size from inset only — `w-full` + left/right inset overflows the viewport.
        isMaximized
          ? 'fixed inset-3 z-[200] w-auto max-w-none overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-3 shadow-2xl dark:border-white/[0.1] dark:bg-[#0c0c0e] sm:inset-5 sm:p-4'
          : 'w-full max-w-full',
        className,
      )}
      dir={editorDir}
      lang={editorDir === 'rtl' ? 'fa' : undefined}
      data-embedded={embedded ? 'true' : undefined}
      data-maximized={isMaximized ? 'true' : undefined}
      data-ai-menu-dir={aiMenuDir}
      data-markdown-ai-pending={pendingAiMode ? 'true' : undefined}
      data-markdown-ai-mode={pendingAiMode ?? undefined}
      style={
        pendingAiMode
          ? ({
              ['--md-ai-badge' as string]: JSON.stringify(pendingAiBadgeText),
            } as React.CSSProperties)
          : undefined
      }
    >
      <TooltipProvider delayDuration={250}>
        {!showHeader && !readOnly && !isMaximized ? (
          <div className="mb-1.5 flex justify-end">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={EDITOR_TOOL_BTN}
                  onClick={() => setIsMaximized(true)}
                  aria-label={t(TRANSLATION_KEYS.MARKDOWN_EDITOR_MAXIMIZE)}
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                {t(TRANSLATION_KEYS.MARKDOWN_EDITOR_MAXIMIZE)}
              </TooltipContent>
            </Tooltip>
          </div>
        ) : null}
        {(showHeader || isMaximized) && !readOnly && (
          <div className="mb-3 flex flex-col gap-2.5 rounded-2xl border border-slate-200/80 bg-gradient-to-b from-slate-50/95 via-white to-white p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/[0.08] dark:from-[#16161a] dark:via-[#121214] dark:to-[#111113] dark:shadow-none sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:p-3">
            <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-2.5">
              <h3 className="shrink-0 text-[13px] font-semibold tracking-tight text-slate-900 dark:text-zinc-50">
                {resolvedHeaderTitle}
              </h3>
              {saveStatus === 'saved' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200/80 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/25">
                  <Check className="h-3 w-3 shrink-0" />
                  {t(TRANSLATION_KEYS.MARKDOWN_EDITOR_SAVED)}
                </span>
              )}
              {saveStatus === 'error' && (
                <span className="inline-flex items-center rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 ring-1 ring-inset ring-rose-200/80 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/25">
                  {t(TRANSLATION_KEYS.MARKDOWN_EDITOR_SAVE_FAILED)}
                </span>
              )}
              {saveStatus === 'idle' && hasUnsavedChanges && (
                <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200/80 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/25">
                  {t(TRANSLATION_KEYS.MARKDOWN_EDITOR_UNSAVED)}
                </span>
              )}
              {saveStatus === 'idle' && !hasUnsavedChanges && (
                <span className="hidden min-w-0 truncate text-[11px] text-slate-500 dark:text-slate-400 md:inline">
                  {t(TRANSLATION_KEYS.MARKDOWN_EDITOR_SAVE_HINT_LONG)}
                </span>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              <div className="flex items-center gap-1 rounded-2xl border border-slate-200/80 bg-white/80 p-1 dark:border-white/[0.08] dark:bg-white/[0.03]">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className={EDITOR_TOOL_BTN}
                      onClick={handleUndo}
                      disabled={readOnly || !canUndo}
                      aria-label={t(TRANSLATION_KEYS.MARKDOWN_EDITOR_UNDO)}
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    {t(TRANSLATION_KEYS.MARKDOWN_EDITOR_UNDO)}
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className={EDITOR_TOOL_BTN}
                      onClick={handleRedo}
                      disabled={readOnly || !canRedo}
                      aria-label={t(TRANSLATION_KEYS.MARKDOWN_EDITOR_REDO)}
                    >
                      <Redo2 className="h-3.5 w-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    {t(TRANSLATION_KEYS.MARKDOWN_EDITOR_REDO)}
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className={EDITOR_TOOL_BTN}
                      onClick={handleCopy}
                      disabled={readOnly}
                      aria-label={t(TRANSLATION_KEYS.MARKDOWN_EDITOR_COPY)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    {t(TRANSLATION_KEYS.MARKDOWN_EDITOR_COPY)}
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className={EDITOR_TOOL_BTN}
                      onClick={handlePaste}
                      disabled={readOnly}
                      aria-label={t(TRANSLATION_KEYS.MARKDOWN_EDITOR_PASTE)}
                    >
                      <ClipboardPaste className="h-3.5 w-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    {t(TRANSLATION_KEYS.MARKDOWN_EDITOR_PASTE_HINT)}
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className={EDITOR_TOOL_BTN}
                      onClick={() => setIsMaximized((prev) => !prev)}
                      aria-label={
                        isMaximized
                          ? t(TRANSLATION_KEYS.MARKDOWN_EDITOR_MINIMIZE)
                          : t(TRANSLATION_KEYS.MARKDOWN_EDITOR_MAXIMIZE)
                      }
                    >
                      {isMaximized ? (
                        <Minimize2 className="h-3.5 w-3.5" />
                      ) : (
                        <Maximize2 className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    {isMaximized
                      ? t(TRANSLATION_KEYS.MARKDOWN_EDITOR_MINIMIZE)
                      : t(TRANSLATION_KEYS.MARKDOWN_EDITOR_MAXIMIZE)}
                  </TooltipContent>
                </Tooltip>
              </div>
              {onReset !== undefined && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className={cn(EDITOR_TOOL_BTN_PRIMARY, 'border border-slate-200/90 bg-white dark:border-white/[0.08] dark:bg-white/[0.04]')}
                      onClick={handleResetClick}
                      disabled={!canReset || isSaving}
                      aria-label={t(TRANSLATION_KEYS.MARKDOWN_EDITOR_RESET_ARIA)}
                    >
                      <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                      <span className="hidden text-xs font-medium sm:inline">
                        {t(TRANSLATION_KEYS.MARKDOWN_EDITOR_RESET)}
                      </span>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    {t(TRANSLATION_KEYS.MARKDOWN_EDITOR_RESET_ARIA)}
                  </TooltipContent>
                </Tooltip>
              )}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    onClick={(event) => {
                      // Embedded in entity forms: never submit the parent <form>.
                      event.preventDefault();
                      event.stopPropagation();
                      requestSaveConfirm();
                    }}
                    disabled={isSaving || readOnly}
                    size="sm"
                    className={EDITOR_TOOL_BTN_PRIMARY}
                    variant="default"
                    aria-label={
                      isSaving
                        ? t(TRANSLATION_KEYS.MARKDOWN_EDITOR_SAVING)
                        : saveStatus === 'saved'
                          ? t(TRANSLATION_KEYS.MARKDOWN_EDITOR_SAVED)
                          : t(TRANSLATION_KEYS.MARKDOWN_EDITOR_SAVE)
                    }
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                        <span className="hidden text-xs font-medium sm:inline">
                          {t(TRANSLATION_KEYS.MARKDOWN_EDITOR_SAVING)}
                        </span>
                      </>
                    ) : saveStatus === 'saved' ? (
                      <>
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        <span className="hidden text-xs font-medium sm:inline">
                          {t(TRANSLATION_KEYS.MARKDOWN_EDITOR_SAVED)}
                        </span>
                      </>
                    ) : (
                      <>
                        <Save className="h-3.5 w-3.5 shrink-0" />
                        <span className="hidden text-xs font-medium sm:inline">
                          {t(TRANSLATION_KEYS.MARKDOWN_EDITOR_SAVE)}
                        </span>
                      </>
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  {t(TRANSLATION_KEYS.MARKDOWN_EDITOR_SAVE_HINT)}
                </TooltipContent>
              </Tooltip>
            </div>
          </div>
        )}
      </TooltipProvider>
      <div
        id={rootId}
        ref={editorRef}
        className={cn(
          // Match compact form controls (Textarea uses text-xs); prose-sm is a step down from prose-base.
          'milkdown prose prose-sm dark:prose-invert min-w-0 w-full max-w-full bg-white dark:bg-background',
          embedded
            ? 'min-h-[280px] rounded-xl border-0 shadow-none'
            : 'min-h-[400px] rounded-[1.25rem] border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/[0.08] dark:shadow-none',
          isMaximized && 'min-h-0 flex-1 overflow-x-hidden overflow-y-auto rounded-xl',
          isDark && 'crepe-dark',
        )}
        dir={editorDir}
        data-theme={isDark ? 'dark' : 'light'}
      />
      <GradianEntityLinkInsertDialog
        open={linkToRecordOpen}
        onOpenChange={setLinkToRecordOpen}
        onInsert={handleInsertGradianLinks}
      />
      <GradianDashboardComponentInsertDialog
        open={dashboardComponentOpen}
        onOpenChange={setDashboardComponentOpen}
        onInsert={handleInsertDashboardComponent}
      />
      {changeWithAiEnabled ? (
        <ProfessionalWritingModal
          isOpen={isAiModalOpen}
          onOpenChange={setIsAiModalOpen}
          initialText={isAiModalOpen ? getLiveMarkdownForAi() : ''}
          defaultWritingStyle="extended"
          expandStyleTypes
          confirmBeforeApply
          onApply={handleApplyEnhancedText}
        />
      ) : null}
      {typeof onEscapeConfirm === 'function' ? (
        <ConfirmationMessage
          isOpen={escapeConfirmOpen}
          onOpenChange={(open) => {
            if (!open) setEscapeConfirmOpen(false);
          }}
          // Omit `false`: that forces the base layer and hides under FormModal.
          // `true` when closing an AI/host shell; otherwise inherit the elevated form host.
          elevated={escapeClosesHost ? true : undefined}
          elevatedStack={4}
          title={getTranslationsArray(TRANSLATION_KEYS.MARKDOWN_EDITOR_ESC_CLOSE_TITLE)}
          message={getTranslationsArray(
            escapeClosesHost
              ? TRANSLATION_KEYS.MARKDOWN_EDITOR_ESC_CLOSE_MESSAGE_WITH_HOST
              : TRANSLATION_KEYS.MARKDOWN_EDITOR_ESC_CLOSE_MESSAGE,
          )}
          variant="warning"
          buttons={[
            {
              label: t(TRANSLATION_KEYS.BUTTON_CANCEL),
              variant: 'outline',
              action: () => setEscapeConfirmOpen(false),
            },
            {
              label: t(TRANSLATION_KEYS.MARKDOWN_EDITOR_ESC_CLOSE_CONFIRM),
              variant: 'destructive',
              icon: 'X',
              action: handleEscapeConfirm,
            },
          ]}
          size="md"
        />
      ) : null}
      <ConfirmationMessage
        isOpen={saveConfirmOpen}
        onOpenChange={(open) => {
          if (!open && !isSaving) setSaveConfirmOpen(false);
        }}
        // Same as escape confirm: never pass elevated={false} inside FormModal.
        elevated={escapeClosesHost ? true : undefined}
        elevatedStack={4}
        title={getTranslationsArray(TRANSLATION_KEYS.MARKDOWN_EDITOR_SAVE_CONFIRM_TITLE)}
        message={getTranslationsArray(TRANSLATION_KEYS.MARKDOWN_EDITOR_SAVE_CONFIRM_MESSAGE)}
        variant="default"
        buttons={[
          {
            label: t(TRANSLATION_KEYS.BUTTON_CANCEL),
            variant: 'outline',
            action: () => setSaveConfirmOpen(false),
          },
          {
            label: t(TRANSLATION_KEYS.MARKDOWN_EDITOR_SAVE_CONFIRM_ACTION),
            variant: 'default',
            icon: 'Save',
            loading: isSaving,
            action: handleSaveConfirm,
          },
        ]}
        size="md"
      />
    </div>
    </>
  );
});

MarkdownEditor.displayName = 'MarkdownEditor';

