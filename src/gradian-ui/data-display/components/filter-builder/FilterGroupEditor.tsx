'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ChevronDown, ChevronLeft, ChevronRight, Layers, ListPlus, Trash2 } from 'lucide-react';
import type { FormField, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import type {
  FilterCondition,
  FilterGroup,
  FilterLogicalOperator,
} from '@/gradian-ui/data-display/types';
import {
  createEmptyFilterCondition,
  createEmptyFilterGroup,
} from '@/gradian-ui/data-display/utils/filter-group.util';
import { getDefaultLanguage, getT, isRTL } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { cn } from '@/lib/utils';
import {
  FilterConditionRow,
  type FilterFieldOption,
} from './FilterConditionRow';

export type FilterGroupEditorProps = {
  group: FilterGroup;
  fieldOptions: FilterFieldOption[];
  getFieldByColumn: (column: string) => FormField | null;
  onChange: (group: FilterGroup) => void;
  onDeleteGroup?: () => void;
  invalidConditionIds?: Set<string>;
  level?: number;
  isRoot?: boolean;
  /** When false, hides Add Condition. Default true (root + nested, same as BRE). */
  allowAddCondition?: boolean;
  /** Fixed / Dynamic date value modes on date fields (list filter + BRE). */
  enableDynamicDate?: boolean;
  schema?: FormSchema | null;
};

export function FilterGroupEditor({
  group,
  fieldOptions,
  getFieldByColumn,
  onChange,
  onDeleteGroup,
  invalidConditionIds,
  level = 0,
  isRoot = false,
  allowAddCondition = true,
  enableDynamicDate = false,
  schema,
}: FilterGroupEditorProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const rtl = Boolean(language && isRTL(language));
  const dir = rtl ? 'rtl' : 'ltr';
  const [collapsed, setCollapsed] = useState(false);

  const setLogicalOperator = (logicalOperator: FilterLogicalOperator) => {
    onChange({ ...group, logicalOperator });
  };

  const updateCondition = (id: string, updates: Partial<FilterCondition>) => {
    onChange({
      ...group,
      conditions: group.conditions.map((c) =>
        c.id === id ? { ...c, ...updates } : c,
      ),
    });
  };

  const removeCondition = (id: string) => {
    onChange({
      ...group,
      conditions: group.conditions.filter((c) => c.id !== id),
    });
  };

  const addCondition = () => {
    onChange({
      ...group,
      conditions: [...group.conditions, createEmptyFilterCondition()],
    });
  };

  const addNestedGroup = () => {
    onChange({
      ...group,
      groups: [...group.groups, createEmptyFilterGroup('and')],
    });
  };

  const updateNestedGroup = (nestedId: string, next: FilterGroup) => {
    onChange({
      ...group,
      groups: group.groups.map((g) => (g.id === nestedId ? next : g)),
    });
  };

  const removeNestedGroup = (nestedId: string) => {
    onChange({
      ...group,
      groups: group.groups.filter((g) => g.id !== nestedId),
    });
  };

  const CollapseIcon = collapsed
    ? rtl
      ? ChevronLeft
      : ChevronRight
    : ChevronDown;

  const operatorAccent =
    group.logicalOperator === 'or'
      ? {
          rail: 'border-s-amber-500 dark:border-s-amber-400',
          header: 'bg-amber-50/80 dark:bg-amber-950/40',
          chip: 'border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-700 dark:bg-amber-900/50 dark:text-amber-100',
          panel:
            level === 0
              ? 'border-amber-200/80 bg-gradient-to-b from-amber-50/90 to-white dark:border-amber-800/60 dark:from-amber-950/35 dark:to-slate-950'
              : 'border-amber-200/70 bg-amber-50/50 dark:border-amber-800/50 dark:bg-amber-950/25',
        }
      : group.logicalOperator === 'not'
        ? {
            rail: 'border-s-rose-500 dark:border-s-rose-400',
            header: 'bg-rose-50/80 dark:bg-rose-950/40',
            chip: 'border-rose-300 bg-rose-100 text-rose-900 dark:border-rose-700 dark:bg-rose-900/50 dark:text-rose-100',
            panel:
              level === 0
                ? 'border-rose-200/80 bg-gradient-to-b from-rose-50/90 to-white dark:border-rose-800/60 dark:from-rose-950/35 dark:to-slate-950'
                : 'border-rose-200/70 bg-rose-50/50 dark:border-rose-800/50 dark:bg-rose-950/25',
          }
        : {
            rail: 'border-s-sky-500 dark:border-s-sky-400',
            header: 'bg-sky-50/70 dark:bg-sky-950/35',
            chip: 'border-sky-300 bg-sky-100 text-sky-900 dark:border-sky-700 dark:bg-sky-900/50 dark:text-sky-100',
            panel:
              level === 0
                ? 'border-slate-200 bg-gradient-to-b from-slate-100/90 to-white dark:border-slate-700 dark:from-slate-900/80 dark:to-slate-950'
                : level % 2 === 1
                  ? 'border-sky-200/80 bg-sky-50/60 dark:border-sky-800/50 dark:bg-sky-950/30'
                  : 'border-slate-300/80 bg-slate-100/70 dark:border-slate-600 dark:bg-slate-900/50',
          };

  return (
    <div
      className={cn(
        'min-w-0 overflow-hidden rounded-2xl border shadow-sm',
        operatorAccent.panel,
        level > 0 && cn('ms-1 border-s-[3px] sm:ms-2', operatorAccent.rail),
      )}
      dir={dir}
    >
      <div
        className={cn(
          'flex flex-wrap items-center gap-2 border-b border-black/5 px-3 py-2.5 dark:border-white/10',
          operatorAccent.header,
        )}
      >
        <button
          type="button"
          className="rounded-md p-1 text-slate-500 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-slate-800/70"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
        >
          <CollapseIcon className="h-4 w-4" />
        </button>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {getT(TRANSLATION_KEYS.LIST_FILTER_MATCH, language, defaultLang)}
        </span>
        <Select
          dir={dir}
          value={group.logicalOperator}
          onValueChange={(v) => setLogicalOperator(v as FilterLogicalOperator)}
        >
          <SelectTrigger
            className={cn(
              'h-8 w-auto min-w-[5.5rem] gap-1 border font-semibold shadow-none',
              operatorAccent.chip,
            )}
            dir={dir}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent dir={dir}>
            <SelectItem value="and">
              {getT(TRANSLATION_KEYS.LIST_FILTER_LOGICAL_AND, language, defaultLang)}
            </SelectItem>
            <SelectItem value="or">
              {getT(TRANSLATION_KEYS.LIST_FILTER_LOGICAL_OR, language, defaultLang)}
            </SelectItem>
            <SelectItem value="not">
              {getT(TRANSLATION_KEYS.LIST_FILTER_LOGICAL_NOT, language, defaultLang)}
            </SelectItem>
          </SelectContent>
        </Select>
        <div className="ms-auto flex flex-wrap items-center gap-1.5">
          {allowAddCondition ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1 border-white/80 bg-white/80 shadow-sm dark:border-slate-600 dark:bg-slate-900/70"
              onClick={addCondition}
              title={getT(TRANSLATION_KEYS.LIST_FILTER_ADD_CONDITION, language, defaultLang)}
              aria-label={getT(TRANSLATION_KEYS.LIST_FILTER_ADD_CONDITION, language, defaultLang)}
            >
              <ListPlus className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="hidden sm:inline">
                {getT(TRANSLATION_KEYS.LIST_FILTER_ADD_CONDITION, language, defaultLang)}
              </span>
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1 border-white/80 bg-white/80 shadow-sm dark:border-slate-600 dark:bg-slate-900/70"
            onClick={addNestedGroup}
            title={getT(TRANSLATION_KEYS.LIST_FILTER_ADD_GROUP, language, defaultLang)}
            aria-label={getT(TRANSLATION_KEYS.LIST_FILTER_ADD_GROUP, language, defaultLang)}
          >
            <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="hidden sm:inline">
              {getT(TRANSLATION_KEYS.LIST_FILTER_ADD_GROUP, language, defaultLang)}
            </span>
          </Button>
          {!isRoot && onDeleteGroup ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 text-slate-400 hover:bg-white/60 hover:text-red-600 dark:hover:bg-slate-800"
              onClick={onDeleteGroup}
              aria-label={getT(TRANSLATION_KEYS.BUTTON_DELETE, language, defaultLang)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          ) : null}
        </div>
      </div>

      {!collapsed && (
        <div className="space-y-3 p-3 sm:space-y-3.5 sm:p-4">
          {group.conditions.length === 0 && group.groups.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300/80 bg-white/60 py-5 text-center text-sm text-muted-foreground dark:border-slate-600 dark:bg-slate-950/40">
              {getT(TRANSLATION_KEYS.EMPTY_CLICK_BUTTON_TO_ADD_ONE, language, defaultLang)}
            </p>
          ) : null}

          {group.conditions.map((condition) => (
            <FilterConditionRow
              key={condition.id}
              condition={condition}
              fieldOptions={fieldOptions}
              getFieldByColumn={getFieldByColumn}
              onChange={(updates) => updateCondition(condition.id, updates)}
              onRemove={() => removeCondition(condition.id)}
              invalid={invalidConditionIds?.has(condition.id)}
              schema={schema}
              enableDynamicDate={enableDynamicDate}
            />
          ))}

          {group.groups.map((nested) => (
            <FilterGroupEditor
              key={nested.id}
              group={nested}
              fieldOptions={fieldOptions}
              getFieldByColumn={getFieldByColumn}
              onChange={(next) => updateNestedGroup(nested.id, next)}
              onDeleteGroup={() => removeNestedGroup(nested.id)}
              invalidConditionIds={invalidConditionIds}
              level={level + 1}
              schema={schema}
              enableDynamicDate={enableDynamicDate}
            />
          ))}
        </div>
      )}
    </div>
  );
}
