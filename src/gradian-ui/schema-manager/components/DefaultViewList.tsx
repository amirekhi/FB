'use client';

import React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/gradian-ui/shared/utils';
import type { SchemaDefaultView } from '@/gradian-ui/schema-manager/types/form-schema';
import { summarizeDefaultView } from '@/gradian-ui/schema-manager/utils/default-views.util';
import { DefaultViewIcon } from './DefaultViewIcon';
import { getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

type Props = {
  list: SchemaDefaultView[];
  language: string;
  defaultLang: string;
  readonly: boolean;
  onSetDefault: (id: string | null) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
};

export function DefaultViewList({
  list,
  language,
  defaultLang,
  readonly,
  onSetDefault,
  onEdit,
  onDelete,
}: Props) {
  const defaultLabel = getT(TRANSLATION_KEYS.FIELD_OPTION_DEFAULT, language, defaultLang) || 'Default';
  const filterLabel = getT(TRANSLATION_KEYS.LABEL_FILTERS, language, defaultLang);
  const sortLabel = getT(TRANSLATION_KEYS.TITLE_SORT_DATA, language, defaultLang);
  const groupLabel = getT(TRANSLATION_KEYS.TITLE_GROUP_BY, language, defaultLang);
  const editLabel = getT(TRANSLATION_KEYS.BUTTON_EDIT, language, defaultLang);
  const deleteLabel = getT(TRANSLATION_KEYS.BUTTON_DELETE, language, defaultLang);
  const clearDefaultLabel =
    getT(TRANSLATION_KEYS.SCHEMA_DEFAULT_VIEW_CLEAR_DEFAULT, language, defaultLang) ||
    'Clear default';

  return (
    <ul className="space-y-2 text-xs">
      {list.map((view) => {
        const summary = summarizeDefaultView(view);
        const isDefault = Boolean(view.isDefault);
        return (
          <li
            key={view.id}
            className={cn(
              'flex items-center gap-2 rounded-xl border px-2 py-1.5',
              'border-slate-200/90 bg-slate-100 dark:border-slate-700/80 dark:bg-slate-800',
              isDefault && 'bg-violet-200/50 font-medium dark:bg-violet-800/40',
            )}
          >
            <label className="mt-1 inline-flex shrink-0 cursor-pointer items-center gap-1.5 self-start">
              <input
                type="radio"
                name="schema-default-view-default"
                className="h-4 w-4 cursor-pointer accent-violet-600 disabled:cursor-not-allowed"
                checked={isDefault}
                disabled={readonly}
                onClick={(e) => {
                  if (readonly) return;
                  // Allow clearing: clicking the already-selected default unsets it.
                  if (isDefault) {
                    e.preventDefault();
                    onSetDefault(null);
                  }
                }}
                onChange={() => {
                  if (!readonly) onSetDefault(view.id);
                }}
                aria-label={`${defaultLabel}: ${view.name}`}
              />
              <span className="select-none text-[11px] text-slate-600 dark:text-slate-300">
                {defaultLabel}
              </span>
            </label>

            <div className="flex min-w-0 flex-1 flex-col items-start gap-1 px-1 py-0.5">
              <span className="inline-flex min-w-0 items-center gap-2">
                <DefaultViewIcon icon={view.icon} color={view.color} size="sm" />
                <span className="min-w-0 break-all font-sans font-bold" dir="auto">
                  {view.name}
                </span>
              </span>
              <span className="inline-flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                  {filterLabel}: {summary.filterCount}
                </Badge>
                <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                  {sortLabel}: {summary.sortCount}
                </Badge>
                <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                  {groupLabel}: {summary.groupCount}
                </Badge>
                {isDefault ? (
                  <Badge variant="default" className="px-1.5 py-0 text-[10px]">
                    {defaultLabel}
                  </Badge>
                ) : null}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1 self-start">
              {isDefault && !readonly ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2 text-[11px] text-slate-500"
                  onClick={() => onSetDefault(null)}
                >
                  {clearDefaultLabel}
                </Button>
              ) : null}
              {!readonly ? (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => onEdit(view.id)}
                    aria-label={editLabel}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-red-600 hover:text-red-700"
                    onClick={() => onDelete(view.id)}
                    aria-label={deleteLabel}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
