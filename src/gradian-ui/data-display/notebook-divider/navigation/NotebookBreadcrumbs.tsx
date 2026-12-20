'use client';

import { resolveLocalizedText } from '../utils/resolveLocalizedText';
import type { ParameterItem } from '../types/notebook.types';

interface NotebookBreadcrumbsProps {
  schemaLabel: unknown;
  locale: string;
  type?: ParameterItem;
  categoryPathLabels: string[];
  onCover: () => void;
  onTypeIndex?: () => void;
  onType?: () => void;
  showTypes?: boolean;
  /** Compact: show only the deepest crumb (mobile). */
  compact?: boolean;
}

export function NotebookBreadcrumbs({
  schemaLabel,
  locale,
  type,
  categoryPathLabels,
  onCover,
  onTypeIndex,
  onType,
  showTypes = true,
  compact = false,
}: NotebookBreadcrumbsProps) {
  const schemaText = resolveLocalizedText(schemaLabel, locale);
  const typeText = type ? resolveLocalizedText(type.label, locale) : '';
  const deep =
    categoryPathLabels[categoryPathLabels.length - 1] ||
    typeText ||
    schemaText;

  if (compact) {
    return (
      <nav
        aria-label="Notebook breadcrumb"
        className="min-w-0 max-w-full truncate text-[11px] text-muted-foreground"
      >
        <button
          type="button"
          className="max-w-full truncate hover:underline"
          onClick={onCover}
          title={deep}
        >
          {deep}
        </button>
      </nav>
    );
  }

  return (
    <nav
      aria-label="Notebook breadcrumb"
      className="flex min-w-0 max-w-full items-center gap-1 overflow-x-auto whitespace-nowrap text-xs text-muted-foreground [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <button
        type="button"
        className="shrink-0 hover:underline"
        onClick={onCover}
      >
        {schemaText}
      </button>
      {showTypes && onTypeIndex ? (
        <>
          <span aria-hidden className="shrink-0">
            /
          </span>
          <button
            type="button"
            className="shrink-0 hover:underline"
            onClick={onTypeIndex}
          >
            Types
          </button>
        </>
      ) : null}
      {type ? (
        <>
          <span aria-hidden className="shrink-0">
            /
          </span>
          <button
            type="button"
            className="shrink-0 hover:underline"
            onClick={onType}
          >
            {typeText}
          </button>
        </>
      ) : null}
      {categoryPathLabels.map((label, i) => (
        <span key={`${label}-${i}`} className="inline-flex shrink-0 items-center gap-1">
          <span aria-hidden>/</span>
          <span className="text-foreground">{label}</span>
        </span>
      ))}
    </nav>
  );
}
