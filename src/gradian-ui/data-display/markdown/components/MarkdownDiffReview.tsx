'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Editor } from '@milkdown/core';
import type { Crepe } from '@milkdown/crepe';
import { editorViewCtx } from '@milkdown/core';
import {
  acceptAllDiffsCmd,
  clearDiffReviewCmd,
  diffPluginKey,
  getPendingChanges,
  startDiffReviewCmd,
} from '@milkdown/plugin-diff';
import { listenerCtx } from '@milkdown/plugin-listener';
import { callCommand, replaceAll } from '@milkdown/utils';
import { Button } from '@/components/ui/button';
import { CheckCheck, Eye, EyeOff, GitCompare } from 'lucide-react';
import '@milkdown/crepe/theme/common/style.css';
import './markdown-crepe-theme.css';
import '@milkdown/kit/prose/view/style/prosemirror.css';
import './markdown-diff-review.css';
import { createMarkdownDiffEditor } from '../utils/create-markdown-diff-editor';
import { isMarkdownContentEquivalent } from '../utils/clean-markdown-content';
import { buildMarkdownGitJsonPatch } from '../utils/markdown-line-diff';
import { safeGetCrepeMarkdown } from '../utils/milkdown-editor-utils';
import { useCrepeThemeIsDark } from '../utils/use-crepe-theme-mode';
import type {
  GitJsonPatchDocument,
  MarkdownDiffApprovalItem,
  MarkdownDiffChangeRecord,
} from '../types/markdown-git-json-patch';
import { prepareMarkdownDiffPair, preprocessMarkdownForDiff } from '../utils/normalize-markdown-for-diff';
import {
  acceptApprovalItem,
  extractApprovalItemsFromEditor,
  rejectApprovalItem,
  scrollEditorToApprovalItem,
} from '../utils/markdown-diff-approval';
import { enrichApprovalItemsWithAiProvenance } from '../markdown-ai/utils/enrich-approval-items-with-ai-provenance';
import { MarkdownDiffApprovalNavigation } from './MarkdownDiffApprovalNavigation';
import { MarkdownDiffChangeCard } from './MarkdownDiffChangeCard';
import { MarkdownDiffChangesDialog } from './MarkdownDiffChangesDialog';
import {
  applyReviewToMatchingRecords,
  buildChangeRecordsFromApprovalItems,
  buildChangeRecordsFromGitPatch,
  mergeApprovalItemsIntoChangeRecords,
} from '../utils/markdown-diff-change-records';
import { useUserProfile } from '@/gradian-ui/profile/hooks/useUserProfile';
import { useUserStore } from '@/stores/user.store';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  getDefaultLanguage,
  getT,
} from '@/gradian-ui/shared/utils/translation-utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

export interface MarkdownDiffReviewProps {
  /** Initial / saved baseline document */
  baselineMarkdown: string;
  /** Current committed document to compare */
  currentMarkdown: string;
  /** Show sticky sidebar with per-change accept/reject */
  showApprovalNavigation?: boolean;
  /** Called when accept/reject updates the merged document in the diff editor */
  onDocumentChange?: (markdown: string) => void;
  className?: string;
  rootId?: string;
}

export function MarkdownDiffReview({
  baselineMarkdown,
  currentMarkdown,
  showApprovalNavigation = false,
  onDocumentChange,
  className = '',
  rootId = 'milkdown-diff-review-root',
}: MarkdownDiffReviewProps) {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const t = (key: string) => getT(key, language, defaultLang);

  const rootRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<Editor | null>(null);
  const crepeRef = useRef<Crepe | null>(null);
  /** Frozen at mount — avoids re-starting diff when parent re-renders */
  const baselineRef = useRef(baselineMarkdown);
  const currentRef = useRef(currentMarkdown);
  const syncPendingRef = useRef<() => void>(() => {});

  const [mounted, setMounted] = useState(false);
  const isDark = useCrepeThemeIsDark(mounted);
  const [pendingChanges, setPendingChanges] = useState(0);
  const [approvalItems, setApprovalItems] = useState<MarkdownDiffApprovalItem[]>([]);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  /** Keep list position across accept/reject (item ids are position-based and change). */
  const activeIndexRef = useRef(0);
  const activeItemIdRef = useRef<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showHighlights, setShowHighlights] = useState(true);
  const [reviewApplied, setReviewApplied] = useState(false);
  const [changesDialogOpen, setChangesDialogOpen] = useState(false);
  const [canonicalNoDiff, setCanonicalNoDiff] = useState(false);
  const [changeRecords, setChangeRecords] = useState<MarkdownDiffChangeRecord[]>([]);
  const changeRecordsInitializedRef = useRef(false);
  const sessionChangedAtRef = useRef(new Date().toISOString());
  const userId = useUserStore((state) => state.user?.id ?? '');
  const { profile } = useUserProfile(userId, Boolean(userId));
  const reviewerName =
    profile?.fullName?.trim() ||
    profile?.email?.trim() ||
    t(TRANSLATION_KEYS.MARKDOWN_DIFF_CURRENT_USER);
  const reviewerNameRef = useRef(reviewerName);
  useEffect(() => {
    reviewerNameRef.current = reviewerName;
  }, [reviewerName]);
  /** Frozen at session start so Diff as JSON stays stable after accept/reject */
  const [frozenGitJsonPatch, setFrozenGitJsonPatch] = useState<GitJsonPatchDocument | null>(null);

  const noDiff =
    baselineMarkdown === currentMarkdown ||
    isMarkdownContentEquivalent(baselineMarkdown, currentMarkdown);

  useEffect(() => {
    setFrozenGitJsonPatch(null);
    changeRecordsInitializedRef.current = false;
    setChangeRecords([]);
  }, [baselineMarkdown, currentMarkdown]);

  const liveGitJsonPatch = useMemo(
    () => buildMarkdownGitJsonPatch(baselineMarkdown, currentMarkdown),
    [baselineMarkdown, currentMarkdown],
  );

  useEffect(() => {
    if (noDiff || frozenGitJsonPatch || liveGitJsonPatch.changes.length === 0) return;
    setFrozenGitJsonPatch(liveGitJsonPatch);
  }, [noDiff, frozenGitJsonPatch, liveGitJsonPatch]);

  const gitJsonPatch = frozenGitJsonPatch ?? liveGitJsonPatch;

   
  const syncChangeRecordsFromItems = useCallback(
    (items: MarkdownDiffApprovalItem[]) => {
      const changedAt = sessionChangedAtRef.current;
      const meta = {
        changedBy: reviewerName,
        changedAt,
        baselineMarkdown,
        currentMarkdown,
      };

      setChangeRecords((prev) => {
        // Milkdown chunks match Accept/Reject highlights; prefer them over raw line hunks
        // that inflate from Crepe re-serialization of untouched lines.
        if (items.length > 0) {
          return buildChangeRecordsFromApprovalItems(items, prev, meta);
        }
        const base =
          prev.length > 0
            ? prev
            : buildChangeRecordsFromGitPatch(gitJsonPatch, {
                changedBy: reviewerName,
                changedAt,
              });
        return mergeApprovalItemsIntoChangeRecords(base, items, meta);
      });
      changeRecordsInitializedRef.current = true;
    },
    [gitJsonPatch, reviewerName, baselineMarkdown, currentMarkdown],
  );

  const ensureChangeRecordsInitialized = useCallback(() => {
    if (changeRecordsInitializedRef.current) return;
    if (gitJsonPatch.changes.length === 0) return;

    setChangeRecords(
      buildChangeRecordsFromGitPatch(gitJsonPatch, {
        changedBy: reviewerName,
        changedAt: sessionChangedAtRef.current,
      }),
    );
    changeRecordsInitializedRef.current = true;
  }, [gitJsonPatch, reviewerName]);

  const markChangeReviewed = useCallback(
    (item: MarkdownDiffApprovalItem, status: 'accepted' | 'rejected') => {
      const reviewedAt = new Date().toISOString();
      setChangeRecords((prev) => {
        const base =
          prev.length > 0
            ? prev
            : buildChangeRecordsFromGitPatch(gitJsonPatch, {
                changedBy: reviewerName,
                changedAt: sessionChangedAtRef.current,
              });
        return applyReviewToMatchingRecords(base, item, status, reviewerName, reviewedAt);
      });
      changeRecordsInitializedRef.current = true;
    },
    [gitJsonPatch, reviewerName],
  );

  const markAllChangesAccepted = useCallback(() => {
    const reviewedAt = new Date().toISOString();
    setChangeRecords((prev) =>
      prev.map((record) =>
        record.reviewStatus === 'pending'
          ? {
              ...record,
              reviewStatus: 'accepted' as const,
              reviewedBy: reviewerName,
              reviewedAt,
            }
          : record,
      ),
    );
  }, [reviewerName]);

  useEffect(() => {
    if (noDiff || gitJsonPatch.changes.length === 0) return;
    ensureChangeRecordsInitialized();
  }, [noDiff, gitJsonPatch, ensureChangeRecordsInitialized]);

  const syncDocumentToParent = useCallback(() => {
    if (!onDocumentChange) return;
    const markdown = safeGetCrepeMarkdown(crepeRef.current, currentRef.current);
    currentRef.current = markdown;
    onDocumentChange(markdown);
  }, [onDocumentChange]);

  const refreshApprovalState = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    try {
      editor.action((ctx) => {
        const view = ctx.get(editorViewCtx);
        const diffState = diffPluginKey.getState(view.state);
        if (diffState?.active) {
          const pending = getPendingChanges(diffState).length;
          setPendingChanges(pending);
          const items = enrichApprovalItemsWithAiProvenance(
            extractApprovalItemsFromEditor(editor),
          );
          setApprovalItems(items);
          syncChangeRecordsFromItems(items);

          let nextId: string | null = null;
          let shouldScrollToActive = false;
          if (items.length === 0) {
            nextId = null;
            activeIndexRef.current = 0;
          } else {
            const prevId = activeItemIdRef.current;
            const stillThere = prevId ? items.find((i) => i.id === prevId) : undefined;
            if (stillThere) {
              nextId = stillThere.id;
              activeIndexRef.current = stillThere.index;
            } else {
              // After accept/reject, ids rewrite — stay at the same list slot (next change).
              const nextIdx = Math.min(
                Math.max(0, activeIndexRef.current),
                items.length - 1,
              );
              activeIndexRef.current = nextIdx;
              nextId = items[nextIdx]?.id ?? null;
              shouldScrollToActive = Boolean(prevId && nextId);
            }
          }
          activeItemIdRef.current = nextId;
          setActiveItemId(nextId);
          if (shouldScrollToActive && nextId) {
            const nextItem = items.find((i) => i.id === nextId);
            if (nextItem) scrollEditorToApprovalItem(editor, nextItem);
          }
        } else {
          setPendingChanges(0);
          setApprovalItems([]);
          activeItemIdRef.current = null;
          setActiveItemId(null);
          activeIndexRef.current = 0;
        }
      });
    } catch {
      // Editor not ready
    }
  }, [syncChangeRecordsFromItems]);

  useEffect(() => {
    syncPendingRef.current = refreshApprovalState;
  }, [refreshApprovalState]);

  const startDiffReview = useCallback((editor: Editor, crepe: Crepe) => {
    const rawBaseline = baselineRef.current;
    const rawCurrent = currentRef.current;
    const prepared = prepareMarkdownDiffPair(crepe, rawBaseline, rawCurrent);
    baselineRef.current = prepared.baseline;
    currentRef.current = prepared.current;

    if (prepared.baseline === prepared.current) {
      const rawPatch = buildMarkdownGitJsonPatch(rawBaseline, rawCurrent);
      if (rawPatch.changes.length > 0) {
        const preBaseline = preprocessMarkdownForDiff(rawBaseline);
        const preCurrent = preprocessMarkdownForDiff(rawCurrent);
        setCanonicalNoDiff(false);
        // Crepe collapsed a real difference — keep raw patch for cards / JSON.
        setFrozenGitJsonPatch(rawPatch);
        editor.action(replaceAll(preBaseline, true));
        editor.action(callCommand(startDiffReviewCmd.key, preCurrent));
        setShowHighlights(true);
        queueMicrotask(syncPendingRef.current);
        return;
      }
      setCanonicalNoDiff(true);
      setShowHighlights(false);
      setPendingChanges(0);
      setApprovalItems([]);
      activeItemIdRef.current = null;
      setActiveItemId(null);
      activeIndexRef.current = 0;
      editor.action(replaceAll(prepared.current, true));
      return;
    }

    setCanonicalNoDiff(false);

    // Prefer Crepe-canonicalized pair so untouched lines rewritten by the serializer
    // do not appear as phantom hunks in the changes dialog.
    const canonicalPatch = buildMarkdownGitJsonPatch(prepared.baseline, prepared.current, {
      baseLabel: 'initial',
      targetLabel: 'current',
    });
    setFrozenGitJsonPatch(canonicalPatch);
    changeRecordsInitializedRef.current = false;
    setChangeRecords(
      buildChangeRecordsFromGitPatch(canonicalPatch, {
        changedBy: reviewerNameRef.current,
        changedAt: sessionChangedAtRef.current,
      }),
    );
    changeRecordsInitializedRef.current = true;

    editor.action(replaceAll(prepared.baseline, true));
    editor.action(callCommand(startDiffReviewCmd.key, prepared.current));
    setShowHighlights(true);
    queueMicrotask(syncPendingRef.current);
  }, []);
   

  const showCleanCurrent = useCallback((editor: Editor) => {
    editor.action(callCommand(clearDiffReviewCmd.key));
    editor.action(replaceAll(currentRef.current, true));
    setShowHighlights(false);
    setPendingChanges(0);
    setApprovalItems([]);
    activeItemIdRef.current = null;
    setActiveItemId(null);
    activeIndexRef.current = 0;
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || !rootRef.current || noDiff) {
      return;
    }

    let destroyed = false;
    setLoadError(null);
    setPendingChanges(0);
    setApprovalItems([]);
    activeItemIdRef.current = null;
    setActiveItemId(null);
    activeIndexRef.current = 0;
    setShowHighlights(true);
    setReviewApplied(false);
    setCanonicalNoDiff(false);
    changeRecordsInitializedRef.current = false;
    sessionChangedAtRef.current = new Date().toISOString();
    setChangeRecords([]);

    baselineRef.current = baselineMarkdown;
    currentRef.current = currentMarkdown;

    const root = rootRef.current;

    createMarkdownDiffEditor({ root, baselineMarkdown: baselineRef.current })
      .then((session) => {
        if (destroyed) {
          session.destroy();
          return;
        }
        editorRef.current = session.editor;
        crepeRef.current = session.crepe;

        session.editor.action((ctx) => {
          ctx.get(listenerCtx).updated(() => {
            syncPendingRef.current();
          });
        });

        startDiffReview(session.editor, session.crepe);
      })
      .catch((err) => {
        if (!destroyed) {
          setLoadError(err instanceof Error ? err.message : 'Failed to load diff review');
        }
      });

    return () => {
      destroyed = true;
      crepeRef.current?.destroy().catch(() => {});
      crepeRef.current = null;
      editorRef.current = null;
    };
    // Intentionally omit baseline/current from deps — session remounts via parent `key`
  }, [mounted, noDiff, startDiffReview]);

  const handleApplyAll = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.action(callCommand(acceptAllDiffsCmd.key));
    setReviewApplied(true);
    markAllChangesAccepted();
    queueMicrotask(() => {
      showCleanCurrent(editor);
      syncDocumentToParent();
    });
  }, [showCleanCurrent, syncDocumentToParent, markAllChangesAccepted]);

  const handleToggleHighlights = useCallback(() => {
    const editor = editorRef.current;
    const crepe = crepeRef.current;
    if (!editor || !crepe) return;
    if (showHighlights) {
      showCleanCurrent(editor);
    } else {
      startDiffReview(editor, crepe);
    }
  }, [showHighlights, showCleanCurrent, startDiffReview]);

  const handleSelectItem = useCallback((item: MarkdownDiffApprovalItem) => {
    activeItemIdRef.current = item.id;
    activeIndexRef.current = item.index;
    setActiveItemId(item.id);
    const editor = editorRef.current;
    if (editor) scrollEditorToApprovalItem(editor, item);
  }, []);

  const handleAcceptItem = useCallback(
    (item: MarkdownDiffApprovalItem) => {
      const editor = editorRef.current;
      if (!editor) return;
      // Keep this slot so refresh lands on the next remaining change (not Change 1).
      activeIndexRef.current = item.index;
      activeItemIdRef.current = item.id;
      acceptApprovalItem(editor, item);
      markChangeReviewed(item, 'accepted');
      queueMicrotask(() => {
        refreshApprovalState();
        syncDocumentToParent();
      });
    },
    [refreshApprovalState, syncDocumentToParent, markChangeReviewed],
  );

  const handleRejectItem = useCallback(
    (item: MarkdownDiffApprovalItem) => {
      const editor = editorRef.current;
      if (!editor) return;
      activeIndexRef.current = item.index;
      activeItemIdRef.current = item.id;
      rejectApprovalItem(editor, item);
      markChangeReviewed(item, 'rejected');
      queueMicrotask(() => {
        refreshApprovalState();
        syncDocumentToParent();
      });
    },
    [refreshApprovalState, syncDocumentToParent, markChangeReviewed],
  );

  const openChangesDialog = () => {
    ensureChangeRecordsInitialized();
    if (approvalItems.length > 0) {
      syncChangeRecordsFromItems(approvalItems);
    }
    setChangesDialogOpen(true);
  };

  if (noDiff) {
    return (
      <div
        className={cn(
          'rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-6 text-center text-sm text-slate-600 dark:text-slate-400',
          className,
        )}
      >
        {t(TRANSLATION_KEYS.MARKDOWN_DIFF_NO_CHANGES)}
      </div>
    );
  }

  if (canonicalNoDiff) {
    return (
      <div
        className={cn(
          'rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-6 text-center text-sm text-slate-600 dark:text-slate-400',
          className,
        )}
      >
        {t(TRANSLATION_KEYS.MARKDOWN_DIFF_NO_SUBSTANTIVE)}
      </div>
    );
  }

  const compareOnlyClass = showApprovalNavigation ? '' : 'markdown-diff-review--compare-only';

  return (
    <div className={cn('markdown-diff-review flex flex-col gap-3', className)}>
      <div
        className={cn(
          showApprovalNavigation && showHighlights && 'flex gap-8 relative items-start',
        )}
      >
        <div
          className={cn(
            'min-w-0 flex flex-col gap-3',
            showApprovalNavigation && showHighlights ? 'flex-1' : 'w-full',
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 px-3 py-2 text-sm">
            <span className="text-slate-700 dark:text-slate-300">
              {t(TRANSLATION_KEYS.MARKDOWN_DIFF_COMPARING)}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {showHighlights && pendingChanges > 0 && (
                <span className="text-amber-600 dark:text-amber-400 font-medium">
                  {t(TRANSLATION_KEYS.MARKDOWN_DIFF_PENDING_COUNT).replace(
                    '{count}',
                    String(pendingChanges),
                  )}
                </span>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={openChangesDialog}
              >
                <GitCompare className="h-4 w-4" />
                {t(TRANSLATION_KEYS.MARKDOWN_DIFF_VIEW_CHANGES)}
              </Button>
              {pendingChanges > 0 && (
                <Button type="button" variant="default" size="sm" className="gap-1.5" onClick={handleApplyAll}>
                  <CheckCheck className="h-4 w-4" />
                  {t(TRANSLATION_KEYS.MARKDOWN_DIFF_APPLY_ALL)}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={handleToggleHighlights}
              >
                {showHighlights ? (
                  <>
                    <EyeOff className="h-4 w-4" />
                    {t(TRANSLATION_KEYS.MARKDOWN_DIFF_HIDE_HIGHLIGHTS)}
                  </>
                ) : (
                  <>
                    <Eye className="h-4 w-4" />
                    {t(TRANSLATION_KEYS.MARKDOWN_DIFF_SHOW_HIGHLIGHTS)}
                  </>
                )}
              </Button>
            </div>
          </div>
          {reviewApplied && !showHighlights && (
            <p className="text-xs text-green-600 dark:text-green-400">
              {t(TRANSLATION_KEYS.MARKDOWN_DIFF_ALL_APPLIED)}
            </p>
          )}
          {changeRecords.length > 0 ? (
            <section
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/40"
              aria-label={t(TRANSLATION_KEYS.MARKDOWN_DIFF_ARIA_CARDS)}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 px-4 py-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t(TRANSLATION_KEYS.MARKDOWN_DIFF_ALL_CHANGES)}
                  <span className="ms-2 font-normal text-slate-500 dark:text-slate-400">
                    ({changeRecords.length})
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t(TRANSLATION_KEYS.MARKDOWN_DIFF_GIT_STYLE_SUBTITLE)}
                </p>
              </div>
              <ScrollArea className="h-[min(28rem,50vh)]">
                <div className="space-y-3 px-4 py-3 pb-1">
                  {changeRecords.map((record) => (
                    <MarkdownDiffChangeCard key={record.id} record={record} />
                  ))}
                </div>
              </ScrollArea>
            </section>
          ) : null}
          {loadError ? (
            <div className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50/60 dark:bg-red-950/20 p-4 text-sm text-red-700 dark:text-red-300">
              {loadError}
            </div>
          ) : (
            <div
              id={rootId}
              ref={rootRef}
              className={cn(
                'milkdown min-h-[300px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 prose prose-sm dark:prose-invert max-w-none',
                isDark && 'crepe-dark',
                compareOnlyClass,
              )}
              data-theme={isDark ? 'dark' : 'light'}
            />
          )}
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t(TRANSLATION_KEYS.MARKDOWN_DIFF_LEGEND)}
            {showApprovalNavigation
              ? t(TRANSLATION_KEYS.MARKDOWN_DIFF_LEGEND_SIDEBAR)
              : t(TRANSLATION_KEYS.MARKDOWN_DIFF_LEGEND_APPLY)}
          </p>
        </div>
        {showApprovalNavigation && showHighlights && (
          <MarkdownDiffApprovalNavigation
            className="hidden lg:flex shrink-0"
            items={approvalItems}
            activeItemId={activeItemId}
            onSelectItem={handleSelectItem}
            onAcceptItem={handleAcceptItem}
            onRejectItem={handleRejectItem}
          />
        )}
      </div>

      <MarkdownDiffChangesDialog
        open={changesDialogOpen}
        onOpenChange={setChangesDialogOpen}
        records={changeRecords}
        baselineLabel={
          gitJsonPatch.base.label ?? t(TRANSLATION_KEYS.MARKDOWN_DIFF_BASELINE_LABEL)
        }
        currentLabel={
          gitJsonPatch.target?.label ?? t(TRANSLATION_KEYS.MARKDOWN_DIFF_CURRENT_LABEL)
        }
      />
    </div>
  );
}

MarkdownDiffReview.displayName = 'MarkdownDiffReview';
