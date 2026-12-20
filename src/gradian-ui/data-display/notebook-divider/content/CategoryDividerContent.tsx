'use client';

import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import type { CategoryTreeNode } from '../types/notebook.types';
import { flattenCategoryTree } from '../utils/buildCategoryTree';
import { resolveLocalizedText } from '../utils/resolveLocalizedText';

interface CategoryDividerContentProps {
  roots: CategoryTreeNode[];
  locale: string;
  selectedCategoryId?: string;
  categoryPath: string[];
  onSelect: (id: string, path: string[]) => void;
  visible?: boolean;
  variant?: 'panel' | 'page';
}

export function CategoryDividerContent({
  roots,
  locale,
  selectedCategoryId,
  categoryPath,
  onSelect,
  visible = true,
  variant = 'panel',
}: CategoryDividerContentProps) {
  if (!visible) return null;
  const dir = locale === 'fa' || locale === 'ar' ? 'rtl' : 'ltr';
  const flat = flattenCategoryTree(roots);
  const shell =
    variant === 'page'
      ? 'flex min-h-0 flex-col'
      : 'absolute inset-x-4 bottom-4 top-16 flex min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card/90 p-4 shadow-lg backdrop-blur-sm md:inset-x-auto md:left-4 md:w-[340px]';

  return (
    <div className={shell} dir={dir}>
      {variant === 'panel' ? (
        <h2 className="mb-1.5 shrink-0 text-xs font-semibold text-foreground">
          Entity categories
        </h2>
      ) : null}
      {categoryPath.length > 0 ? (
        <p className="mb-2 shrink-0 text-xs text-muted-foreground">
          {categoryPath
            .map((id) => {
              const node = flat.find((n) => n.id === id);
              return node ? resolveLocalizedText(node.label, locale) : id;
            })
            .join(' / ')}
        </p>
      ) : null}
      <ul
        className={
          variant === 'page'
            ? 'space-y-0.5'
            : 'min-h-0 flex-1 space-y-0.5 overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-width:thin]'
        }
        role="tree"
        aria-label="Entity categories"
      >
        {flat.map((node) => {
          const active = node.id === selectedCategoryId;
          const onPath = categoryPath.includes(node.id);
          return (
            <li key={node.id} className="shrink-0" role="treeitem" aria-selected={active}>
              <button
                type="button"
                onClick={() => onSelect(node.id, node.pathIds)}
                style={{ paddingInlineStart: 8 + node.depth * 14 }}
                className={`flex w-full items-center gap-2 rounded-md py-1 pe-2 text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  active
                    ? 'bg-teal-100/90 text-teal-950 dark:bg-teal-900/50 dark:text-teal-50'
                    : onPath
                      ? 'bg-teal-50/70 text-teal-900 dark:bg-teal-950/40 dark:text-teal-100'
                      : 'text-foreground hover:bg-teal-50/80 dark:hover:bg-teal-950/40'
                }`}
              >
                {node.icon ? (
                  <IconRenderer iconName={node.icon} className="h-3.5 w-3.5" />
                ) : null}
                <span className="truncate">
                  {resolveLocalizedText(node.label, locale)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
