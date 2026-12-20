'use client';

import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import type { ParameterItem } from '../types/notebook.types';
import { resolveLocalizedText } from '../utils/resolveLocalizedText';
import { tabColorForIndex } from '../utils/notebookColors';

interface TypeDividerContentProps {
  types: ParameterItem[];
  locale: string;
  selectedTypeId?: string;
  onSelect: (id: string) => void;
  visible?: boolean;
  /** Render inside a flip-book page (no floating panel chrome). */
  variant?: 'panel' | 'page';
}

export function TypeDividerContent({
  types,
  locale,
  selectedTypeId,
  onSelect,
  visible = true,
  variant = 'panel',
}: TypeDividerContentProps) {
  if (!visible) return null;
  const dir = locale === 'fa' || locale === 'ar' ? 'rtl' : 'ltr';
  const selected = types.find((t) => t.id === selectedTypeId);
  const shell =
    variant === 'page'
      ? 'flex min-h-0 flex-col'
      : 'absolute inset-x-4 bottom-4 top-16 flex min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card/90 p-4 shadow-lg backdrop-blur-sm md:inset-x-auto md:right-4 md:w-[340px]';

  return (
    <div className={shell} dir={dir}>
      {variant === 'panel' ? (
        <h2 className="mb-1.5 shrink-0 text-xs font-semibold text-foreground">
          Entity types
        </h2>
      ) : null}
      {selected ? (
        <div className="mb-3 shrink-0 rounded-lg border border-border bg-muted/50 p-3">
          <div className="flex items-center gap-2 font-medium text-foreground">
            {selected.icon ? (
              <IconRenderer iconName={selected.icon} className="h-4 w-4" />
            ) : null}
            {resolveLocalizedText(selected.label, locale)}
          </div>
          {selected.description ? (
            <p className="mt-1 text-xs text-muted-foreground">
              {resolveLocalizedText(selected.description, locale)}
            </p>
          ) : null}
        </div>
      ) : null}
      <ul
        className={
          variant === 'page'
            ? 'space-y-1'
            : 'min-h-0 flex-1 space-y-1 overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-width:thin]'
        }
        role="listbox"
        aria-label="Entity types"
      >
        {types.map((type, index) => {
          const active = type.id === selectedTypeId;
          return (
            <li key={type.id} className="shrink-0">
              <button
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => onSelect(type.id)}
                className={`flex w-full items-center gap-2 rounded-md px-1.5 py-1.5 text-left text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  active
                    ? 'bg-teal-100/90 text-teal-950 dark:bg-teal-900/50 dark:text-teal-50'
                    : 'text-foreground hover:bg-teal-50/80 dark:hover:bg-teal-950/40'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ background: tabColorForIndex(index, type.color) }}
                />
                {type.icon ? (
                  <IconRenderer iconName={type.icon} className="h-3.5 w-3.5" />
                ) : null}
                <span className="truncate">
                  {resolveLocalizedText(type.label, locale)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
