'use client';

import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Switch } from '@/gradian-ui/form-builder/form-elements/components/Switch';
import { DraggableCheckboxDialog } from '@/gradian-ui/data-display/components/DraggableCheckboxDialog';
import { DataFilterDialog } from '@/gradian-ui/data-display/components/DataFilterDialog';
import type { FilterGroup, FilterItem } from '@/gradian-ui/data-display/types';
import {
  countFilterLeaves,
  normalizeToFilterGroup,
} from '@/gradian-ui/data-display/utils/filter-group.util';
import { getDefaultViewFilterGroup, findMatchingSchemaDefaultView, summarizeDefaultView } from '@/gradian-ui/schema-manager/utils/default-views.util';
import { DefaultViewIcon } from '@/gradian-ui/schema-manager/components/DefaultViewIcon';
import { getInitialSortConfig, getInitialGroupConfig } from '@/gradian-ui/shared/utils/default-settings-utils';
import { SearchBar } from '@/gradian-ui/data-display/components/SearchBar';
import { ViewSwitcher } from '@/gradian-ui/data-display/components/ViewSwitcher';
import type { DisplayViewMode } from '@/gradian-ui/data-display/components/SchemaGroupAccordionNode';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { SortConfig } from '@/gradian-ui/shared/utils/sort-utils';
import { getDefaultLanguage, getT, resolveDisplayLabel, isRTL } from '@/gradian-ui/shared/utils/translation-utils';
import { getFieldLabel } from '@/gradian-ui/shared/utils/field-label';
import { cn } from '@/gradian-ui/shared/utils';
import { HEADER_SQUARE_SURFACE_CLASS } from '@/gradian-ui/layout/constants/page-action-toolbar';
import { useLanguageStore } from '@/stores/language.store';
import { motion } from 'framer-motion';
import { ArrowUpDown, Filter, Layers, Loader2, Plus, RefreshCw, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';

/** Icon toolbar controls — same white circular surface as header square buttons. */
const FILTER_PANE_ICON_BUTTON_CLASS = cn(
  HEADER_SQUARE_SURFACE_CLASS,
  'shadow-none',
  // Compact on narrow screens so view tools + switches share one row.
  'max-sm:h-8! max-sm:min-h-8! max-sm:w-8! max-sm:min-w-8! max-sm:[&_svg]:h-3.5 max-sm:[&_svg]:w-3.5',
);

/** Text pill actions — soft lavender surface + violet label (header / chrome match). */
const FILTER_PANE_PILL_BUTTON_CLASS = cn(
  'relative shrink-0 rounded-full border border-violet-200/80 bg-white font-medium text-violet-700 shadow-sm',
  'hover:border-violet-300 hover:bg-violet-50 hover:text-violet-800',
  'dark:border-violet-500/30 dark:bg-zinc-800 dark:text-violet-200 dark:shadow-none',
  'dark:hover:border-violet-400/40 dark:hover:bg-zinc-700 dark:hover:text-violet-100',
  // Mobile: icon-only circle; desktop: labeled pill.
  // lg width/min-width must also use ! — otherwise w-8!/min-w-8! stick and label text clips.
  'h-8! min-h-8! w-8! min-w-8! gap-0 px-0 py-0',
  'lg:h-10! lg:min-h-10! lg:w-auto! lg:min-w-0! lg:gap-1.5 lg:px-3.5',
);

/** Primary Add (gradient) — labeled pill on all breakpoints (compact on mobile). */
const FILTER_PANE_ADD_BUTTON_CLASS = cn(
  'relative shrink-0 rounded-full shadow-none',
  'h-8! min-h-8! w-auto! min-w-0! gap-1 px-2.5 py-0',
  'lg:h-10! lg:min-h-10! lg:gap-1.5 lg:px-3.5',
);

interface DynamicFilterPaneProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  viewMode: DisplayViewMode;
  onViewModeChange: (mode: DisplayViewMode) => void;
  onAddNew: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  searchPlaceholder?: string;
  /** Renders inline after the search input (e.g. task-inbox status selects). */
  searchTrailing?: React.ReactNode;
  addButtonText?: string;
  className?: string;
  onExpandAllHierarchy?: () => void;
  onCollapseAllHierarchy?: () => void;
  showHierarchy?: boolean; // Only show hierarchy view if enabled
  /** When true, show expand/collapse all for schema-grouped accordions (and use onExpandAllGroups/onCollapseAllGroups) */
  showGroupExpandCollapse?: boolean;
  onExpandAllGroups?: () => void;
  onCollapseAllGroups?: () => void;
  customActions?: React.ReactNode; // Custom actions/content to display in the filter pane
  sortConfig?: SortConfig[]; // Current sort configuration
  onSortChange?: (sortConfig: SortConfig[]) => void; // Callback when sort changes
  groupConfig?: { column: string }[]; // Current grouping columns (order = group level)
  onGroupChange?: (columns: { column: string }[]) => void; // Callback when grouping changes
  schema?: FormSchema | null; // Schema for available columns
  excludedFieldIds?: Set<string>; // Field IDs to exclude from sort options
  /** Nested filter tree (or legacy flat FilterItem[]). When set with onFilterChange, shows Filter button. */
  filterConfig?: FilterGroup | FilterItem[];
  onFilterChange?: (filters: FilterGroup) => void;
  /** Page size for Advanced YAML pagination.limit. */
  pageSize?: number | 'all';
  onPageSizeChange?: (pageSize: number | 'all') => void;
  /** ACL company scope for Advanced YAML (applyRBAC / companyIds). */
  companyIds?: string[];
  /** When set, Filter button opens this handler instead of the column filter dialog. */
  onFilterButtonClick?: () => void;
  /** Active filter count badge on the Filter button (used with onFilterButtonClick). */
  filterButtonBadgeCount?: number;
  showIds?: boolean; // Show IDs switch
  onShowIdsChange?: (showIds: boolean) => void; // Callback when show IDs changes
  /** When schema has list relation calculations: hide aggregates on list/detail API (`includeRelationCalculations=false`). */
  hasListRelationCalculations?: boolean;
  /** When true, relation-calculation enrichment is off (default false = calculations on). */
  relationCalculationsHidden?: boolean;
  onRelationCalculationsHiddenChange?: (hidden: boolean) => void;
  /** Sort dialog: related-total metrics as sort targets (same ids as table columns). */
  relationCalculationSortOptions?: Array<{ id: string; name: string; label: string }>;
  showOnlyViews?: DisplayViewMode[]; // Only show specified views in ViewSwitcher
  showAddButton?: boolean; // Show/hide the Add button
  /** When true, Add is visible but non-interactive (e.g. no company selected). */
  addButtonDisabled?: boolean;
  /** When true, locks Add and swaps Plus for a spinner (create modal opening). */
  addButtonLoading?: boolean;
  /** Tooltip override; when omitted, uses addButtonText (or disabled-specific copy from caller). */
  addButtonTooltip?: string;
  addButtonVariant?: 'gradient' | 'outline' | 'ghost';
  /** Replaces the default Plus icon on the add button (e.g. task-inbox delegation). */
  addButtonIcon?: React.ReactNode;
  /** Mobile label when addButtonText is hidden on narrow screens. Defaults to translated BUTTON_ADD. */
  addButtonShortText?: string;
  /** Optional count badge on the add button (e.g. active delegations). */
  addButtonBadgeCount?: number;
  /** When true with onBulkAiAdd, shows Fill-with-AI bulk insert beside Add. */
  showBulkAiButton?: boolean;
  onBulkAiAdd?: () => void;
  bulkAiButtonText?: string;
}

export const DynamicFilterPane = ({
  searchTerm,
  onSearchChange,
  viewMode,
  onViewModeChange,
  onAddNew,
  onRefresh,
  isRefreshing = false,
  searchPlaceholder: searchPlaceholderProp,
  searchTrailing,
  addButtonText = "Add New",
  className = "",
  onExpandAllHierarchy,
  onCollapseAllHierarchy,
  showHierarchy = false,
  showGroupExpandCollapse = false,
  onExpandAllGroups,
  onCollapseAllGroups,
  customActions,
  sortConfig = [],
  onSortChange,
  groupConfig = [],
  onGroupChange,
  schema,
  excludedFieldIds,
  filterConfig = [],
  onFilterChange,
  pageSize,
  onPageSizeChange,
  companyIds,
  onFilterButtonClick,
  filterButtonBadgeCount = 0,
  showIds,
  onShowIdsChange,
  hasListRelationCalculations = false,
  relationCalculationsHidden = false,
  onRelationCalculationsHiddenChange,
  relationCalculationSortOptions,
  showOnlyViews,
  showAddButton = true, // Default to showing the button
  addButtonDisabled = false,
  addButtonLoading = false,
  addButtonTooltip,
  addButtonVariant = 'gradient',
  addButtonIcon,
  addButtonShortText,
  addButtonBadgeCount = 0,
  showBulkAiButton = false,
  onBulkAiAdd,
  bulkAiButtonText,
}: DynamicFilterPaneProps) => {
  const [isSortDialogOpen, setIsSortDialogOpen] = useState(false);
  const [isGroupDialogOpen, setIsGroupDialogOpen] = useState(false);
  const [isFilterDialogOpen, setIsFilterDialogOpen] = useState(false);
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const defaultSearchPlaceholder = getT(TRANSLATION_KEYS.PLACEHOLDER_SEARCH, language ?? defaultLang, defaultLang);
  const searchPlaceholder = searchPlaceholderProp ?? defaultSearchPlaceholder;
  const refreshLabel = getT(TRANSLATION_KEYS.BUTTON_REFRESH, language ?? defaultLang, defaultLang);
  const sortTitle = getT(TRANSLATION_KEYS.TITLE_SORT_DATA, language ?? defaultLang, defaultLang);
  const groupTitle = getT(TRANSLATION_KEYS.TITLE_GROUP_BY, language ?? defaultLang, defaultLang);
  const resolvedAddButtonShortText =
    addButtonShortText ||
    getT(TRANSLATION_KEYS.BUTTON_ADD, language ?? defaultLang, defaultLang);
  const resolvedBulkAiButtonText =
    bulkAiButtonText ||
    getT(TRANSLATION_KEYS.BUTTON_FILL_WITH_AI, language ?? defaultLang, defaultLang);

  const showPrimaryActions = showAddButton || (showBulkAiButton && Boolean(onBulkAiAdd));

  const primaryActionButtons = showPrimaryActions ? (
    <>
      {showAddButton ? (
        <Tooltip>
          <TooltipTrigger asChild>
            {/* Span wrapper so disabled button still receives hover for tooltip */}
            <span className="inline-flex shrink-0">
              <Button
                variant={addButtonVariant === 'gradient' ? 'gradient' : 'outline'}
                size="sm"
                onClick={() => {
                  if (addButtonDisabled || addButtonLoading) return;
                  onAddNew();
                }}
                disabled={addButtonDisabled || addButtonLoading}
                aria-label={addButtonTooltip || addButtonText}
                aria-busy={addButtonLoading || undefined}
                aria-disabled={addButtonDisabled || addButtonLoading || undefined}
                className={cn(
                  FILTER_PANE_ADD_BUTTON_CLASS,
                  addButtonVariant !== 'gradient' &&
                    'border border-violet-200/80 bg-white text-violet-700 shadow-sm hover:border-violet-300 hover:bg-violet-50 dark:border-violet-500/30 dark:bg-zinc-800 dark:text-violet-200',
                )}
              >
                {addButtonLoading ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
                ) : (
                  addButtonIcon ?? <Plus className="h-4 w-4 shrink-0" />
                )}
                <span className="truncate text-xs font-medium lg:hidden">
                  {resolvedAddButtonShortText}
                </span>
                <span className="hidden truncate lg:inline">{addButtonText}</span>
                {addButtonBadgeCount > 0 ? (
                  <span
                    className="absolute -top-1 -end-1 inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-slate-800 px-1 text-[10px] font-semibold tabular-nums text-white ring-2 ring-white lg:static lg:ms-1 lg:ring-2 dark:bg-white dark:text-slate-900 dark:ring-slate-800"
                    aria-label={`${addButtonBadgeCount} active`}
                  >
                    {addButtonBadgeCount > 99 ? '99+' : addButtonBadgeCount}
                  </span>
                ) : null}
              </Button>
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-[16rem]">
            {addButtonTooltip || addButtonText}
          </TooltipContent>
        </Tooltip>
      ) : null}
      {showBulkAiButton && onBulkAiAdd ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onBulkAiAdd}
              aria-label={resolvedBulkAiButtonText}
              className={FILTER_PANE_PILL_BUTTON_CLASS}
            >
              <Sparkles className="h-4 w-4" />
              <span className="sr-only lg:not-sr-only lg:inline">{resolvedBulkAiButtonText}</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">{resolvedBulkAiButtonText}</TooltipContent>
        </Tooltip>
      ) : null}
    </>
  ) : null;

  // Generate tooltip text for sort configuration
  const sortTooltipText = useMemo(() => {
    if (!sortConfig || sortConfig.length === 0 || !schema) {
      return sortTitle;
    }

    // System field labels
    const systemFieldLabels: Record<string, string> = {
      status: 'Status',
      entityType: 'Type',
      updatedBy: 'Updated By',
      updatedAt: 'Updated At',
      createdBy: 'Created By',
      createdAt: 'Created At',
      companyId: 'Company',
    };

    return sortConfig.map((sort, index) => {
      const direction = sort.isAscending ? '↑' : '↓';
      // Try to get label from schema field, otherwise use system field label or column id
      const field = schema.fields?.find((f: any) => f.id === sort.column);
      const label = field?.label || field?.name || systemFieldLabels[sort.column] || sort.column;
      return `${index + 1}. ${label} ${direction}`;
    }).join('\n');
  }, [sortConfig, schema, sortTitle]);

  const groupTooltipText = useMemo(() => {
    if (!groupConfig?.length || !schema) return groupTitle;
    return `${groupTitle}: ${groupConfig.map((g) => getFieldLabel(schema, g.column, language ?? undefined, defaultLang)).join(', ')}`;
  }, [groupConfig, schema, language, defaultLang, groupTitle]);

  const showFilterButton = Boolean(onFilterButtonClick || onFilterChange);

  const filterLeafCount = useMemo(
    () => countFilterLeaves(normalizeToFilterGroup(filterConfig)),
    [filterConfig],
  );

  const appliedSchemaView = useMemo(() => {
    if (onFilterButtonClick) return null;
    return findMatchingSchemaDefaultView(schema?.defaultViews, filterConfig);
  }, [onFilterButtonClick, schema?.defaultViews, filterConfig]);

  const appliedSchemaViewLabel = useMemo(() => {
    if (!appliedSchemaView) return null;
    return (
      resolveDisplayLabel(appliedSchemaView.label, language ?? defaultLang, defaultLang) ||
      appliedSchemaView.name
    );
  }, [appliedSchemaView, language, defaultLang]);

  const appliedSchemaViewMeta = useMemo(() => {
    if (!appliedSchemaView) return null;
    const summary = summarizeDefaultView(appliedSchemaView);
    const parts = [
      summary.filterCount > 0
        ? `${getT(TRANSLATION_KEYS.LABEL_FILTERS, language ?? defaultLang, defaultLang)} ${summary.filterCount}`
        : null,
      summary.sortCount > 0
        ? `${getT(TRANSLATION_KEYS.TITLE_SORT_DATA, language ?? defaultLang, defaultLang)} ${summary.sortCount}`
        : null,
      summary.groupCount > 0
        ? `${getT(TRANSLATION_KEYS.TITLE_GROUP_BY, language ?? defaultLang, defaultLang)} ${summary.groupCount}`
        : null,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(' · ') : null;
  }, [appliedSchemaView, language, defaultLang]);

  const filterTooltipText = useMemo(() => {
    if (onFilterButtonClick) {
      if (filterButtonBadgeCount > 0) {
        return `${getT(TRANSLATION_KEYS.LABEL_ACTIVE_FILTERS, language ?? defaultLang, defaultLang)} ${filterButtonBadgeCount}`;
      }
      return getT(TRANSLATION_KEYS.LABEL_FILTERS, language ?? defaultLang, defaultLang);
    }
    if (appliedSchemaViewLabel) {
      return `${getT(TRANSLATION_KEYS.LIST_FILTER_APPLIED_VIEW, language ?? defaultLang, defaultLang)}: ${appliedSchemaViewLabel}`;
    }
    if (filterLeafCount && schema) {
      return `${getT(TRANSLATION_KEYS.LABEL_ACTIVE_FILTERS, language ?? defaultLang, defaultLang)} ${filterLeafCount}`;
    }
    return getT(TRANSLATION_KEYS.LABEL_FILTERS, language ?? defaultLang, defaultLang);
  }, [
    filterLeafCount,
    schema,
    language,
    defaultLang,
    onFilterButtonClick,
    filterButtonBadgeCount,
    appliedSchemaViewLabel,
  ]);

  const filterBadgeCount = onFilterButtonClick ? filterButtonBadgeCount : filterLeafCount;
  const filterBadgeActive = filterBadgeCount > 0;

  const labelHideRelationCalculations = getT(
    TRANSLATION_KEYS.SCHEMA_LABEL_HIDE_RELATION_CALCULATIONS,
    language ?? defaultLang,
    defaultLang,
  );

  return (
    <>
      <TooltipProvider delayDuration={300}>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className={cn('mb-2 flex flex-col gap-1.5 sm:mb-3 sm:gap-2.5', className)}
        >
          {/*
            Mobile: two full-width rows — (1) search fills leftover beside labeled Add
            (2) tools spread across the row (filter cluster | view/switches).
            lg+: single toolbar via contents / wrap (Add pinned at end).
          */}
          <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center lg:gap-2.5">
            <div className="flex w-full min-w-0 items-center gap-1.5 sm:gap-2 lg:contents">
              <div className="min-w-0 flex-1 basis-0 sm:max-w-xs md:max-w-sm lg:max-w-md xl:max-w-lg">
                <SearchBar
                  placeholder={searchPlaceholder}
                  value={searchTerm}
                  onChange={onSearchChange}
                  className="h-8 w-full rounded-full sm:h-9 lg:h-10 [&_input]:h-8! sm:[&_input]:h-9! lg:[&_input]:h-10!"
                />
              </div>
              {(searchTrailing || showPrimaryActions) ? (
                <div className="ms-auto flex shrink-0 items-center gap-1.5 sm:gap-2 lg:ms-0 lg:contents">
                  {searchTrailing ? (
                    <div className="shrink-0 [&_a]:max-sm:h-8! [&_a]:max-sm:w-8! [&_button]:max-sm:h-8! [&_button]:max-sm:w-8!">
                      {searchTrailing}
                    </div>
                  ) : null}
                  {/* Keep Add beside Analytics on narrow rows; desktop still pins Add at the end. */}
                  {showPrimaryActions ? (
                    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 lg:hidden">
                      {primaryActionButtons}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
            {/*
              Keep overflow-x-auto below lg: parent list shells use overflow-x-clip,
              so sm:overflow-visible was hard-clipping the leading Filter / trailing
              switches. Edge padding reserves room for badge overhangs (-end-1).
            */}
            <div className="flex w-full min-w-0 flex-nowrap items-center justify-between gap-1 overflow-x-auto overscroll-x-contain ps-0.5 pe-1.5 pb-1 pt-0.5 sm:gap-1.5 lg:w-auto lg:justify-start lg:flex-wrap lg:overflow-visible lg:p-0">
              <div className="flex min-w-0 shrink-0 flex-nowrap items-center gap-1 sm:gap-1.5">
              {schema && (onSortChange || onGroupChange || showFilterButton) && (
                <div className="flex shrink-0 flex-nowrap items-center gap-1 sm:gap-1.5">
                  {showFilterButton && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="relative inline-flex shrink-0">
                          <Button
                            variant="square"
                            size="sm"
                            onClick={() =>
                              onFilterButtonClick ? onFilterButtonClick() : setIsFilterDialogOpen(true)
                            }
                            aria-label={filterTooltipText}
                            className={FILTER_PANE_ICON_BUTTON_CLASS}
                          >
                            <Filter className="h-4 w-4" />
                          </Button>
                          {filterBadgeActive ? (
                            <span
                              className="pointer-events-none absolute -top-1 -end-1 z-10 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-violet-600 px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-white dark:bg-violet-500 dark:ring-slate-900"
                              aria-hidden
                            >
                              {filterBadgeCount}
                            </span>
                          ) : null}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent
                        side="bottom"
                        className={cn(
                          appliedSchemaViewLabel
                            ? 'max-w-[18rem] border-0 bg-white p-0 text-slate-900 shadow-[0_12px_40px_-12px_rgba(15,23,42,0.28)] dark:bg-slate-900 dark:text-slate-100 dark:shadow-[0_12px_40px_-12px_rgba(0,0,0,0.65)] rounded-2xl'
                            : 'whitespace-pre-line',
                        )}
                      >
                        {appliedSchemaViewLabel ? (
                          <div
                            className="min-w-[14rem] px-3.5 py-2.5 text-start"
                            dir={language && isRTL(language) ? 'rtl' : 'ltr'}
                          >
                            <div className="flex min-w-0 items-center gap-1.5">
                              <DefaultViewIcon
                                icon={appliedSchemaView?.icon}
                                color={appliedSchemaView?.color}
                                size="sm"
                              />
                              <span className="min-w-0 truncate text-sm font-medium">
                                {appliedSchemaViewLabel}
                              </span>
                              <span className="shrink-0 rounded-md bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-medium text-white dark:bg-slate-100 dark:text-slate-900">
                                {getT(
                                  TRANSLATION_KEYS.LIST_FILTER_APPLIED_VIEW,
                                  language ?? defaultLang,
                                  defaultLang,
                                )}
                              </span>
                            </div>
                            {appliedSchemaViewMeta ? (
                              <p className="mt-1 text-[11px] font-normal text-slate-500 dark:text-slate-400">
                                {appliedSchemaViewMeta}
                              </p>
                            ) : null}
                          </div>
                        ) : (
                          filterTooltipText
                        )}
                      </TooltipContent>
                    </Tooltip>
                  )}
                  {onSortChange && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="relative inline-flex shrink-0">
                          <Button
                            variant="square"
                            size="sm"
                            onClick={() => setIsSortDialogOpen(true)}
                            aria-label={sortTooltipText}
                            className={FILTER_PANE_ICON_BUTTON_CLASS}
                          >
                            <ArrowUpDown className="h-4 w-4" />
                          </Button>
                          {sortConfig?.length > 0 && (
                            <span
                              className="pointer-events-none absolute -top-0.5 -end-0.5 z-10 h-2 w-2 rounded-full bg-slate-800 ring-2 ring-slate-200 dark:bg-white dark:ring-slate-800"
                              aria-hidden
                            />
                          )}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="whitespace-pre-line">
                        {sortTooltipText}
                      </TooltipContent>
                    </Tooltip>
                  )}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="relative inline-flex shrink-0">
                        <Button
                          variant="square"
                          size="sm"
                          onClick={() => onGroupChange && setIsGroupDialogOpen(true)}
                          aria-label={groupTooltipText}
                          disabled={!onGroupChange}
                          className={cn(FILTER_PANE_ICON_BUTTON_CLASS, 'shrink-0')}
                        >
                          <Layers className="h-4 w-4" />
                        </Button>
                        {groupConfig?.length > 0 && (
                          <span
                            className="pointer-events-none absolute -top-0.5 -end-0.5 z-10 h-2 w-2 rounded-full bg-slate-800 ring-2 ring-slate-200 dark:bg-white dark:ring-slate-800"
                            aria-hidden
                          />
                        )}
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">{groupTooltipText}</TooltipContent>
                  </Tooltip>
                </div>
              )}
              {onRefresh && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="square"
                      size="sm"
                      onClick={onRefresh}
                      aria-label={refreshLabel}
                      className={FILTER_PANE_ICON_BUTTON_CLASS}
                    >
                      <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">{refreshLabel}</TooltipContent>
                </Tooltip>
              )}
              </div>
              <div className="flex min-w-0 shrink-0 flex-nowrap items-center gap-1 sm:gap-1.5">
              <ViewSwitcher
                currentView={viewMode}
                onViewChange={onViewModeChange}
                className="shrink-0 max-sm:h-8 max-sm:[&_button]:h-7! max-sm:[&_button]:w-7! max-sm:[&_button]:min-h-7! max-sm:[&_button]:min-w-7! max-sm:[&_button]:max-h-7! max-sm:[&_button]:max-w-7!"
                showHierarchy={showHierarchy}
                showOnly={showOnlyViews}
                onExpandAll={showGroupExpandCollapse && onExpandAllGroups ? onExpandAllGroups : onExpandAllHierarchy}
                onCollapseAll={showGroupExpandCollapse && onCollapseAllGroups ? onCollapseAllGroups : onCollapseAllHierarchy}
                showExpandCollapse={
                  ((viewMode === 'hierarchy' ||
                    (viewMode === 'table' && schema?.allowHierarchicalParent === true)) &&
                    !!onExpandAllHierarchy &&
                    !!onCollapseAllHierarchy) ||
                  (showGroupExpandCollapse && !!onExpandAllGroups && !!onCollapseAllGroups)
                }
              />
              {(customActions || (hasListRelationCalculations && onRelationCalculationsHiddenChange)) && (
                <div className="flex shrink-0 flex-nowrap items-center gap-1.5 border-s border-slate-300 ps-1.5 dark:border-slate-500 sm:gap-2 sm:ps-2 [&_label_span]:max-sm:sr-only">
                  {customActions}
                  {hasListRelationCalculations && onRelationCalculationsHiddenChange ? (
                    <Switch
                      compact
                      config={{
                        name: 'hide-relation-calculations-switch',
                        label: labelHideRelationCalculations,
                      }}
                      checked={relationCalculationsHidden}
                      onChange={onRelationCalculationsHiddenChange}
                    />
                  ) : null}
                </div>
              )}
              {showIds !== undefined && onShowIdsChange && (
                <div className="shrink-0 border-s border-slate-300 ps-1.5 dark:border-slate-500 sm:ps-2 [&_label_span]:max-sm:sr-only">
                  <Switch
                    compact
                    config={{
                      name: 'show-ids-switch-filter',
                      label: 'Show IDs',
                    }}
                    checked={showIds}
                    onChange={onShowIdsChange}
                  />
                </div>
              )}
              </div>
            </div>
            {showPrimaryActions ? (
              <div className="ms-auto hidden shrink-0 flex-wrap items-center justify-end gap-1.5 sm:gap-2 lg:flex">
                {primaryActionButtons}
              </div>
            ) : null}
          </div>
        </motion.div>
      </TooltipProvider>

      {/* Sort Dialog */}
      {schema && onSortChange && (
        <DraggableCheckboxDialog
          open={isSortDialogOpen}
          onOpenChange={setIsSortDialogOpen}
          componentType="sorting"
          schema={schema}
          value={sortConfig}
          onChange={onSortChange}
          excludedFieldIds={excludedFieldIds}
          relationCalculationSortOptions={relationCalculationSortOptions}
          requireApply
          onApply={() => setIsSortDialogOpen(false)}
          title={getT(TRANSLATION_KEYS.TITLE_SORT_DATA, language ?? defaultLang, defaultLang)}
        />
      )}
      {/* Group Dialog */}
      {schema && onGroupChange && (
        <DraggableCheckboxDialog
          open={isGroupDialogOpen}
          onOpenChange={setIsGroupDialogOpen}
          componentType="grouping"
          schema={schema}
          value={groupConfig}
          onChange={onGroupChange}
          excludedFieldIds={excludedFieldIds}
          requireApply
          onApply={() => setIsGroupDialogOpen(false)}
          title={getT(TRANSLATION_KEYS.TITLE_GROUP_BY, language ?? defaultLang, defaultLang)}
        />
      )}
      {/* Filter Dialog */}
      {schema && onFilterChange && !onFilterButtonClick && (
        <DataFilterDialog
          open={isFilterDialogOpen}
          onOpenChange={setIsFilterDialogOpen}
          schema={schema}
          value={filterConfig ?? { id: 'root', logicalOperator: 'and', conditions: [], groups: [] }}
          onChange={onFilterChange}
          excludedFieldIds={excludedFieldIds}
          onApply={() => setIsFilterDialogOpen(false)}
          title={getT(TRANSLATION_KEYS.LABEL_FILTERS, language ?? defaultLang, defaultLang)}
          sortConfig={sortConfig}
          onSortChange={onSortChange}
          groupConfig={groupConfig}
          onGroupChange={onGroupChange}
          pageSize={pageSize}
          onPageSizeChange={onPageSizeChange}
          companyIds={companyIds}
          onApplySchemaDefaultView={(view) => {
            onFilterChange(getDefaultViewFilterGroup(view));
            if (onSortChange) {
              onSortChange(Array.isArray(view.sorting) ? view.sorting : []);
            }
            if (onGroupChange) {
              onGroupChange(Array.isArray(view.grouping) ? view.grouping : []);
            }
            setIsFilterDialogOpen(false);
          }}
          onClearSchemaDefaultView={() => {
            if (onSortChange) {
              onSortChange(getInitialSortConfig(schema?.defaultSettings));
            }
            if (onGroupChange) {
              onGroupChange(getInitialGroupConfig(schema?.defaultSettings));
            }
          }}
        />
      )}
    </>
  );
};
