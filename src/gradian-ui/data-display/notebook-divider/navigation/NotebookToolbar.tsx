'use client';

import { useMemo } from 'react';
import { Filter, Maximize2, Minimize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { SearchBar } from '@/gradian-ui/data-display/components/SearchBar';
import { PickerInput } from '@/gradian-ui/form-builder/form-elements/components/PickerInput';
import { normalizeOptionArray } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import { useSchemas } from '@/gradian-ui/schema-manager/hooks/use-schemas';
import { getSchemaTranslatedSingularName } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { resolveLocalizedText } from '../utils/resolveLocalizedText';
import type { LocalizedText, ParameterItem } from '../types/notebook.types';
import { NotebookBreadcrumbs } from './NotebookBreadcrumbs';
import { NotebookControls } from './NotebookControls';

interface NotebookToolbarProps {
  locale: string;
  schemaLabel: LocalizedText;
  schemaId: string;
  schemaIcon?: string;
  showSchemaPicker?: boolean;
  onSchemaChange?: (schemaId: string) => void;
  type?: ParameterItem;
  categoryPathLabels: string[];
  showTypes?: boolean;
  showCategories?: boolean;
  onCover: () => void;
  onTypeIndex?: () => void;
  onType?: () => void;
  onBackType?: () => void;
  onBackCategory?: () => void;
  searchValue: string;
  onSearchChange: (value: string) => void;
  showFilter?: boolean;
  filterLeafCount?: number;
  onFilterClick?: () => void;
  maximized?: boolean;
  onToggleMaximize?: () => void;
}

export function NotebookToolbar({
  locale,
  schemaLabel,
  schemaId,
  schemaIcon,
  showSchemaPicker,
  onSchemaChange,
  type,
  categoryPathLabels,
  showTypes = true,
  showCategories = true,
  onCover,
  onTypeIndex,
  onType,
  onBackType: _onBackType,
  onBackCategory,
  searchValue,
  onSearchChange,
  showFilter,
  filterLeafCount = 0,
  onFilterClick,
  maximized = false,
  onToggleMaximize,
}: NotebookToolbarProps) {
  const schemaTitle = resolveLocalizedText(schemaLabel, locale) || schemaId;
  const pickerEnabled = Boolean(showSchemaPicker && onSchemaChange);

  // Shared schemas-summary React Query + IndexedDB cache (same as sidebar / apps list).
  const { schemas: schemaSummaries } = useSchemas({
    summary: true,
    enabled: pickerEnabled,
    callerName: 'NotebookToolbar.schema-picker',
  });

  const schemaOptions = useMemo(
    () =>
      (schemaSummaries ?? []).map((schema) => {
        const label =
          getSchemaTranslatedSingularName(schema, locale) ||
          schema.singular_name ||
          schema.plural_name ||
          schema.id;
        return {
          id: schema.id,
          label,
          title: label,
          ...(schema.icon ? { icon: schema.icon } : {}),
          ...(schema.color ? { color: schema.color } : {}),
        };
      }),
    [schemaSummaries, locale],
  );

  const pickerValue = useMemo(
    () =>
      schemaId
        ? [
            {
              id: schemaId,
              label: schemaTitle,
              ...(schemaIcon ? { icon: schemaIcon } : {}),
            },
          ]
        : [],
    [schemaId, schemaTitle, schemaIcon],
  );

  const pickerConfig = useMemo(
    () => ({
      name: 'notebook-schema',
      component: 'picker' as const,
      // Static options from cache — skip /api/schemas?summary=true on every popup open.
      options: schemaOptions,
      showAddButton: false,
      metadata: { allowMultiselect: false },
      placeholder: locale === 'fa' ? 'انتخاب طرح…' : 'Select schema…',
      callerName: 'NotebookToolbar.schema-picker',
    }),
    [locale, schemaOptions],
  );

  const maximizeLabel = maximized
    ? locale === 'fa'
      ? 'خروج از تمام‌صفحه'
      : 'Exit fullscreen'
    : locale === 'fa'
      ? 'نمایش در مودال'
      : 'Open in modal';

  return (
    <div className="notebook-chrome border-b border-border bg-card px-1.5 py-1 opacity-100 sm:px-2 sm:py-1.5">
      {/* Cluster actions together — crumbs fill leftover space (no stranded Cover). */}
      <div className="flex w-full min-w-0 items-center gap-1.5 overflow-hidden">
        <div className="flex min-w-0 shrink-0 items-center gap-1.5">
          {showSchemaPicker && onSchemaChange ? (
            <div className="notebook-chrome__schema w-[7.5rem] shrink-0 sm:w-40 md:w-44">
              <PickerInput
                config={pickerConfig}
                value={pickerValue}
                onChange={(next) => {
                  const selected = normalizeOptionArray(next);
                  const id = String(selected[0]?.id ?? '').trim();
                  if (id && id !== schemaId) onSchemaChange(id);
                }}
                className="!space-y-0"
              />
            </div>
          ) : null}

          <SearchBar
            value={searchValue}
            onChange={onSearchChange}
            className="h-9 w-[5.75rem] shrink-0 sm:w-36 md:w-44"
          />

          {showFilter && onFilterClick ? (
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="relative h-8 w-8 shrink-0 rounded-full sm:h-9 sm:w-9"
              onClick={onFilterClick}
              aria-label="Filter"
            >
              <Filter className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              {filterLeafCount > 0 ? (
                <span className="absolute -end-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                  {filterLeafCount}
                </span>
              ) : null}
            </Button>
          ) : null}

          {onToggleMaximize ? (
            <TooltipProvider delayDuration={200}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 shrink-0 rounded-full sm:h-9 sm:w-9"
                    onClick={onToggleMaximize}
                    aria-label={maximizeLabel}
                  >
                    {maximized ? (
                      <Minimize2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{maximizeLabel}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          ) : null}

          <div className="sm:hidden">
            <NotebookControls
              showCategories={showCategories}
              onBackCategory={onBackCategory}
              compact
            />
          </div>
          <div className="hidden sm:block">
            <NotebookControls
              showCategories={showCategories}
              onBackCategory={onBackCategory}
            />
          </div>
        </div>

        <div className="min-w-0 flex-1 overflow-hidden px-1">
          <div className="sm:hidden">
            <NotebookBreadcrumbs
              schemaLabel={schemaLabel}
              locale={locale}
              type={type}
              categoryPathLabels={categoryPathLabels}
              onCover={onCover}
              onTypeIndex={onTypeIndex}
              showTypes={showTypes}
              onType={onType}
              compact
            />
          </div>
          <div className="hidden sm:block">
            <NotebookBreadcrumbs
              schemaLabel={schemaLabel}
              locale={locale}
              type={type}
              categoryPathLabels={categoryPathLabels}
              onCover={onCover}
              onTypeIndex={onTypeIndex}
              showTypes={showTypes}
              onType={onType}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
