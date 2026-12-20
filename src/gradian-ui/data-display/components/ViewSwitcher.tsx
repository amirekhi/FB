'use client';

// View Switcher Component

import React from 'react';
import { Button } from '../../../components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '../../shared/utils';
import { Columns3, Grid3X3, List, ListTree, ScatterChart, Table2 } from 'lucide-react';
import { HierarchyExpandCollapseControls } from './HierarchyExpandCollapseControls';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  TOOLBAR_ICON_IDLE_HOVER,
  TOOLBAR_ICON_SELECTED_HOVER,
} from '@/gradian-ui/data-display/utils/toolbar-icon-hover';
import type { DisplayViewMode } from './SchemaGroupAccordionNode';

export interface ViewSwitcherProps {
  currentView: DisplayViewMode;
  onViewChange: (view: DisplayViewMode) => void;
  className?: string;
  /** `sm` fits dense toolbars (accordion headers); `default` matches page toolbars. */
  size?: 'default' | 'sm';
  showHierarchy?: boolean; // Only show hierarchy view if enabled
  showOnly?: DisplayViewMode[]; // Only show specified views
  onExpandAll?: () => void;
  onCollapseAll?: () => void;
  showExpandCollapse?: boolean; // Show expand/collapse controls
}

const viewButtonSelectedClass = TOOLBAR_ICON_SELECTED_HOVER;
const viewButtonIdleClass = TOOLBAR_ICON_IDLE_HOVER;

export const ViewSwitcher: React.FC<ViewSwitcherProps> = ({
  currentView,
  onViewChange,
  className,
  size = 'default',
  showHierarchy = false,
  showOnly,
  onExpandAll,
  onCollapseAll,
  showExpandCollapse = false,
}) => {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const isSm = size === 'sm';
  const viewButtonBaseClass = isSm
    ? 'h-7 w-7 min-h-7 min-w-7 max-h-7 max-w-7 shrink-0 rounded-full p-0 shadow-none box-border'
    : 'h-8 w-8 min-h-8 min-w-8 max-h-8 max-w-8 shrink-0 rounded-full p-0 shadow-none box-border sm:h-9 sm:w-9 sm:min-h-9 sm:min-w-9 sm:max-h-9 sm:max-w-9';
  const iconClass = isSm ? 'h-3.5 w-3.5' : 'h-4 w-4';

  const viewLabels: Record<DisplayViewMode, string> = {
    hierarchy: getT(TRANSLATION_KEYS.LABEL_HIERARCHY_VIEW, language ?? defaultLang, defaultLang),
    table: getT(TRANSLATION_KEYS.ARIA_TABLE_VIEW, language ?? defaultLang, defaultLang),
    list: getT(TRANSLATION_KEYS.ARIA_LIST_VIEW, language ?? defaultLang, defaultLang),
    grid: getT(TRANSLATION_KEYS.ARIA_GRID_VIEW, language ?? defaultLang, defaultLang),
    kanban: getT(TRANSLATION_KEYS.ARIA_KANBAN_VIEW, language ?? defaultLang, defaultLang),
    quadrant: getT(TRANSLATION_KEYS.ARIA_QUADRANT_VIEW, language ?? defaultLang, defaultLang),
  };

  const shouldShowView = (view: DisplayViewMode) => {
    if (showOnly) {
      return showOnly.includes(view);
    }
    if (view === 'hierarchy') {
      return showHierarchy;
    }
    return true;
  };

  const viewButtonClass = (view: DisplayViewMode) =>
    cn(viewButtonBaseClass, currentView === view ? viewButtonSelectedClass : viewButtonIdleClass);

  const handleViewClick = (
    e: React.MouseEvent<HTMLButtonElement>,
    view: DisplayViewMode,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    onViewChange(view);
    (e.currentTarget as HTMLElement).blur();
  };

  const renderViewButton = (view: DisplayViewMode, icon: React.ReactNode) => {
    if (!shouldShowView(view)) return null;
    const label = viewLabels[view];
    const isActive = currentView === view;
    return (
      <Tooltip key={view}>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={(e) => handleViewClick(e, view)}
            className={viewButtonClass(view)}
            aria-label={label}
            aria-pressed={isActive}
          >
            {icon}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">{label}</TooltipContent>
      </Tooltip>
    );
  };

  return (
    <TooltipProvider delayDuration={300}>
      <div
        role="group"
        aria-label="View mode"
        className={cn(
          'inline-flex items-center gap-0.5 rounded-full',
          'bg-zinc-100 p-0.5 ring-1 ring-inset ring-slate-200/80',
          'dark:bg-zinc-900 dark:ring-white/10',
          isSm ? 'h-8' : 'h-9 sm:h-10',
          className,
        )}
      >
        {renderViewButton('hierarchy', <ListTree className={iconClass} />)}
        {renderViewButton('table', <Table2 className={iconClass} />)}
        {renderViewButton('list', <List className={iconClass} />)}
        {renderViewButton('grid', <Grid3X3 className={iconClass} />)}
        {renderViewButton('kanban', <Columns3 className={iconClass} />)}
        {renderViewButton('quadrant', <ScatterChart className={iconClass} />)}
        {showExpandCollapse && onExpandAll && onCollapseAll && (
          <div className="ms-0.5 flex h-full items-center border-s border-slate-300/80 ps-1 dark:border-white/10">
            <HierarchyExpandCollapseControls
              onExpandAll={onExpandAll}
              onCollapseAll={onCollapseAll}
              variant="nobackground"
              size="icon"
              showBorder={false}
              className={isSm ? '[&_button]:h-7 [&_button]:w-7 [&_button]:min-h-7 [&_button]:min-w-7 [&_button]:max-h-7 [&_button]:max-w-7 sm:[&_button]:h-7 sm:[&_button]:w-7' : undefined}
            />
          </div>
        )}
      </div>
    </TooltipProvider>
  );
};

ViewSwitcher.displayName = 'ViewSwitcher';
