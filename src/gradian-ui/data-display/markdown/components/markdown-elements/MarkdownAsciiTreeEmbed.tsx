'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  FoldVertical,
  GitBranch,
  Network,
  Search,
  UnfoldVertical,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/gradian-ui/shared/utils';
import { FONT_SIZE_FOR_TEXTS } from '@/gradian-ui/shared/configs/ui-config';
import { CopyContent } from '@/gradian-ui/form-builder/form-elements/components/CopyContent';
import { renderHighlightedText } from '@/gradian-ui/shared/utils/highlighter';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage, isRTL } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  collectExpandableAsciiTreeIds,
  countAsciiTreeNodes,
  filterAsciiTreeByQuery,
  parseAsciiTree,
  type AsciiTreeNode,
} from '../../utils/parse-ascii-tree.util';
import { containsRtlScript } from '../../utils/markdown-direction';

const CodeViewer = dynamic(
  () =>
    import('@/gradian-ui/shared/components/CodeViewer').then((m) => ({
      default: m.CodeViewer,
    })),
  { ssr: false },
);

export interface MarkdownAsciiTreeEmbedProps {
  source: string;
  className?: string;
}

/** Nested list for print/PDF — labels only, no expand controls or badges. */
function PlainAsciiTreeList({
  nodes,
  rtl,
}: {
  nodes: AsciiTreeNode[];
  rtl: boolean;
}) {
  const labelDir = rtl ? 'rtl' : 'auto';
  return (
    <ul className="print-ascii-plain-list m-0 list-none p-0" dir={rtl ? 'rtl' : 'ltr'}>
      {nodes.map((node) => (
        <li key={node.id} className="print-ascii-plain-item">
          <span dir={labelDir} className="print-ascii-plain-label">
            {node.label}
          </span>
          {node.children.length > 0 ? (
            <PlainAsciiTreeList nodes={node.children} rtl={rtl} />
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function TreeNodeRow({
  node,
  depth,
  expandedIds,
  onToggle,
  rtl,
  highlightQuery,
}: {
  node: AsciiTreeNode;
  depth: number;
  expandedIds: Set<string>;
  onToggle: (id: string) => void;
  rtl: boolean;
  highlightQuery: string;
}) {
  const hasChildren = node.children.length > 0;
  const isOpen = expandedIds.has(node.id);
  const isRoot = depth === 0;
  // Collapsed: point into the nested column (inline-end of the control).
  const CollapseChevron = rtl ? ChevronLeft : ChevronRight;
  // Force label base direction so English type prefixes (Initiative:/Epic:) stay at
  // inline-start when the tree is RTL — dir="auto" would flip mixed lines to LTR.
  const labelDir = rtl ? 'rtl' : 'auto';

  return (
    <li className="min-w-0 list-none text-start">
      <div
        className={cn(
          'group print-ascii-tree-row flex items-start gap-1.5 rounded-lg py-1.5 pe-2 text-start transition-colors',
          isRoot ? 'px-1' : 'ps-1',
          hasChildren && 'hover:bg-slate-100/80 dark:hover:bg-slate-800/60',
        )}
      >
        {hasChildren ? (
          <button
            type="button"
            className={cn(
              'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md',
              'bg-white text-slate-500 shadow-sm ring-1 ring-slate-200/80',
              'dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700',
              isOpen && 'text-sky-600 dark:text-sky-300',
            )}
            onClick={() => onToggle(node.id)}
            aria-expanded={isOpen}
            aria-label={node.label}
          >
            {isOpen ? (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <CollapseChevron className="h-3.5 w-3.5" aria-hidden />
            )}
          </button>
        ) : (
          <span
            className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center"
            aria-hidden
          >
            <span className="h-1.5 w-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
          </span>
        )}

        <div className="min-w-0 flex-1 pt-0.5 text-start">
          <div className="flex items-start justify-start gap-2 text-start">
            {isRoot ? (
              <Network
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400"
                aria-hidden
              />
            ) : hasChildren ? (
              <GitBranch
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500"
                aria-hidden
              />
            ) : null}
            <div className="flex min-w-0 max-w-full flex-wrap items-start justify-start gap-1.5 text-start">
              <span
                dir={labelDir}
                className={cn(
                  FONT_SIZE_FOR_TEXTS,
                  'min-w-0 break-words text-start leading-relaxed text-slate-800 dark:text-slate-100',
                  isRoot && 'font-semibold tracking-tight',
                  !isRoot && hasChildren && 'font-medium text-slate-700 dark:text-slate-200',
                )}
              >
                {highlightQuery
                  ? renderHighlightedText(node.label, highlightQuery)
                  : node.label}
              </span>
              {hasChildren ? (
                <Badge
                  variant="outline"
                  className="mt-0.5 shrink-0 border-slate-200 bg-slate-50 px-1.5 py-0 text-[10px] font-normal text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400"
                >
                  {node.children.length}
                </Badge>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {hasChildren && isOpen ? (
        <ul
          className={cn(
            'ms-3 space-y-0 border-s border-dashed border-slate-200 ps-3 text-start dark:border-slate-700',
            'sm:ms-4 sm:ps-4',
            'print:ms-2 print:ps-2',
          )}
          role="group"
        >
          {node.children.map((child) => (
            <TreeNodeRow
              key={child.id}
              node={child}
              depth={depth + 1}
              expandedIds={expandedIds}
              onToggle={onToggle}
              rtl={rtl}
              highlightQuery={highlightQuery}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

/**
 * Modern hierarchy viewer for ASCII/box-drawing trees in markdown fences
 * (` ```text ` / ` ```tree `). Chrome dir follows UI language **or** RTL script
 * in the tree source (so fa/ar fences flip even when the app UI is English).
 */
export function MarkdownAsciiTreeEmbed({ source, className }: MarkdownAsciiTreeEmbedProps) {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const t = (key: string) => getT(key, language, defaultLang);
  const rtl = isRTL(language || defaultLang) || containsRtlScript(source);

  const roots = useMemo(() => parseAsciiTree(source), [source]);
  const [searchQuery, setSearchQuery] = useState('');
  const trimmedQuery = searchQuery.trim();

  const visibleRoots = useMemo(
    () => filterAsciiTreeByQuery(roots, trimmedQuery),
    [roots, trimmedQuery],
  );
  const expandableIds = useMemo(
    () => collectExpandableAsciiTreeIds(visibleRoots),
    [visibleRoots],
  );
  const nodeCount = useMemo(() => countAsciiTreeNodes(visibleRoots), [visibleRoots]);
  const totalNodeCount = useMemo(() => countAsciiTreeNodes(roots), [roots]);

  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set(collectExpandableAsciiTreeIds(roots)),
  );
  const [showSource, setShowSource] = useState(false);

  // Reset search when source changes (e.g. streaming complete).
  useEffect(() => {
    setSearchQuery('');
  }, [roots]);

  // Expand the visible path: full tree by default, filtered ancestors while searching.
  useEffect(() => {
    setExpandedIds(new Set(expandableIds));
  }, [trimmedQuery, expandableIds]);

  const allExpanded =
    expandableIds.length > 0 && expandableIds.every((id) => expandedIds.has(id));

  const onToggle = useCallback((id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const expandAll = useCallback(() => {
    setExpandedIds(new Set(expandableIds));
  }, [expandableIds]);

  const collapseAll = useCallback(() => {
    setExpandedIds(new Set());
  }, []);

  if (!roots.length) return null;

  return (
    <div
      className={cn(
        'print-ascii-tree not-prose my-4 w-full min-w-0 max-w-full overflow-hidden rounded-xl text-start',
        'border border-slate-200/90 bg-gradient-to-b from-white to-slate-50/80 shadow-sm',
        'dark:border-slate-700/90 dark:from-slate-950 dark:to-slate-900/80',
        'print:my-2 print:overflow-visible print:rounded-none print:border-0 print:bg-transparent print:shadow-none',
        className,
      )}
      dir={rtl ? 'rtl' : 'ltr'}
    >
      {/* Interactive viewer — screen only */}
      <div className="no-print">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/70 px-3 py-2 text-start dark:border-slate-700/80 dark:bg-slate-900/70">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300">
              <Network className="h-3.5 w-3.5" aria-hidden />
            </span>
            <div className="min-w-0 text-start">
              <p className="text-start text-xs font-semibold text-slate-800 dark:text-slate-100">
                {t(TRANSLATION_KEYS.MARKDOWN_ASCII_TREE_TITLE)}
              </p>
              <p className="text-start text-[11px] text-slate-500 dark:text-slate-400">
                {t(TRANSLATION_KEYS.MARKDOWN_ASCII_TREE_NODE_COUNT).replace(
                  '{count}',
                  String(trimmedQuery ? nodeCount : totalNodeCount),
                )}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            {expandableIds.length > 0 ? (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-slate-600 dark:text-slate-300"
                  onClick={collapseAll}
                  disabled={expandedIds.size === 0}
                  title={t(TRANSLATION_KEYS.MARKDOWN_ASCII_TREE_COLLAPSE_ALL)}
                  aria-label={t(TRANSLATION_KEYS.MARKDOWN_ASCII_TREE_COLLAPSE_ALL)}
                >
                  <FoldVertical className="h-3.5 w-3.5" aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-slate-600 dark:text-slate-300"
                  onClick={expandAll}
                  disabled={allExpanded}
                  title={t(TRANSLATION_KEYS.MARKDOWN_ASCII_TREE_EXPAND_ALL)}
                  aria-label={t(TRANSLATION_KEYS.MARKDOWN_ASCII_TREE_EXPAND_ALL)}
                >
                  <UnfoldVertical className="h-3.5 w-3.5" aria-hidden />
                </Button>
              </>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn(
                'h-7 w-7 text-slate-600 dark:text-slate-300',
                showSource && 'bg-slate-200/70 dark:bg-slate-800',
              )}
              onClick={() => setShowSource((v) => !v)}
              aria-pressed={showSource}
              title={
                showSource
                  ? t(TRANSLATION_KEYS.MARKDOWN_ASCII_TREE_HIDE_SOURCE)
                  : t(TRANSLATION_KEYS.MARKDOWN_ASCII_TREE_SHOW_SOURCE)
              }
              aria-label={
                showSource
                  ? t(TRANSLATION_KEYS.MARKDOWN_ASCII_TREE_HIDE_SOURCE)
                  : t(TRANSLATION_KEYS.MARKDOWN_ASCII_TREE_SHOW_SOURCE)
              }
            >
              <Code2 className="h-3.5 w-3.5" aria-hidden />
            </Button>
            <CopyContent content={source} />
          </div>
        </div>

        <div className="border-b border-slate-200/80 px-3 py-2 dark:border-slate-700/80">
          <div className="relative">
            <Search
              className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(TRANSLATION_KEYS.MARKDOWN_ASCII_TREE_SEARCH)}
              aria-label={t(TRANSLATION_KEYS.MARKDOWN_ASCII_TREE_SEARCH)}
              className="h-8 border-slate-200/90 bg-white/80 pe-8 ps-8 text-xs shadow-none dark:border-slate-700 dark:bg-slate-950/50"
            />
            {searchQuery ? (
              <button
                type="button"
                className="absolute end-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            ) : null}
          </div>
        </div>

        <div className="print-ascii-tree-body p-3 text-start sm:p-4">
          {visibleRoots.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
              {t(TRANSLATION_KEYS.MARKDOWN_ASCII_TREE_SEARCH_EMPTY)}
            </p>
          ) : (
            <ul className="space-y-0.5 text-start" role="tree">
              {visibleRoots.map((node) => (
                <TreeNodeRow
                  key={node.id}
                  node={node}
                  depth={0}
                  expandedIds={expandedIds}
                  onToggle={onToggle}
                  rtl={rtl}
                  highlightQuery={trimmedQuery}
                />
              ))}
            </ul>
          )}
        </div>

        {showSource ? (
          <div className="border-t border-slate-200/80 p-2 dark:border-slate-700/80">
            <CodeViewer
              code={source.replace(/\n$/, '')}
              programmingLanguage="text"
              title="text"
              initialLineNumbers={40}
            />
          </div>
        ) : null}
      </div>

      {/* Plain hierarchy for Ctrl+P / PDF — revealed via print CSS + serialize clone */}
      <div className="print-ascii-tree-plain" hidden>
        <p className="print-ascii-plain-title mb-1.5 text-[10px] font-semibold text-slate-700">
          {t(TRANSLATION_KEYS.MARKDOWN_ASCII_TREE_TITLE)}
        </p>
        <PlainAsciiTreeList nodes={roots} rtl={rtl} />
      </div>
    </div>
  );
}

MarkdownAsciiTreeEmbed.displayName = 'MarkdownAsciiTreeEmbed';
