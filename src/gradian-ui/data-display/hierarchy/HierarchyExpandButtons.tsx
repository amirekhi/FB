'use client';

import React from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsDown,
  ChevronsLeft,
  ChevronsRight,
  Loader2,
} from 'lucide-react';
import { cn } from '@/gradian-ui/shared/utils';
import { isRTL } from '@/gradian-ui/shared/utils/translation-utils';

export interface HierarchyExpandButtonsProps {
  isExpanded: boolean;
  hasChildren: boolean;
  rtl?: boolean;
  isLoadingLevel?: boolean;
  isLoadingSubtree?: boolean;
  /** When true, the deep-expand button shows collapse (down) instead of expand (right). */
  isSubtreeExpanded?: boolean;
  showDeepExpand?: boolean;
  /** Compact tree rows use smaller hit targets. */
  size?: 'default' | 'sm';
  onToggleLevel: () => void;
  onToggleSubtree?: () => void;
  className?: string;
}

export const HierarchyExpandButtons: React.FC<HierarchyExpandButtonsProps> = ({
  isExpanded,
  hasChildren,
  rtl = false,
  isLoadingLevel = false,
  isLoadingSubtree = false,
  isSubtreeExpanded = false,
  showDeepExpand = false,
  size = 'default',
  onToggleLevel,
  onToggleSubtree,
  className,
}) => {
  const effectiveRtl = rtl || isRTL('en');
  const CollapsedIcon = effectiveRtl ? ChevronLeft : ChevronRight;
  const CollapsedDeepIcon = effectiveRtl ? ChevronsLeft : ChevronsRight;
  const compact = size === 'sm';

  const baseBtn = cn(
    'flex items-center justify-center rounded-full border text-slate-700 dark:text-slate-200 shrink-0 transition-colors',
    compact ? 'h-5 w-5' : 'h-6 w-6',
  );
  const iconClass = compact ? 'h-3 w-3' : 'h-4 w-4';
  const iconClassSm = compact ? 'h-3 w-3' : 'h-3.5 w-3.5';
  const activeBorder =
    'border-slate-300 dark:border-slate-500 bg-slate-200 dark:bg-slate-700';
  const deepBtn =
    'border-slate-300 dark:border-slate-500 bg-slate-200/90 dark:bg-slate-700/90 hover:text-violet-700 hover:border-violet-400 dark:hover:border-violet-500 dark:hover:text-violet-300';

  if (!hasChildren && !isLoadingLevel) {
    return (
      <span
        className={cn(baseBtn, activeBorder, 'opacity-50 cursor-default', className)}
        aria-hidden
      >
        <span className={cn('rounded-full bg-slate-500 dark:bg-slate-300', compact ? 'h-1 w-1' : 'h-1 w-1')} />
      </span>
    );
  }

  return (
    <div className={cn('flex items-center gap-0.5 shrink-0', className)}>
      <button
        type="button"
        onMouseDown={(e) => {
          // Keep focus from moving the viewport when toggling near the fold.
          e.preventDefault();
          e.stopPropagation();
        }}
        onClick={(e) => {
          e.stopPropagation();
          onToggleLevel();
        }}
        disabled={isLoadingLevel}
        className={cn(
          baseBtn,
          activeBorder,
          isLoadingLevel && 'opacity-70 cursor-wait',
        )}
        aria-expanded={isExpanded}
        aria-label={isExpanded ? 'Collapse' : 'Expand one level'}
      >
        {isLoadingLevel ? (
          <Loader2 className={cn(iconClassSm, 'animate-spin text-violet-500')} />
        ) : isExpanded ? (
          <ChevronDown className={iconClass} />
        ) : (
          <CollapsedIcon className={iconClass} />
        )}
      </button>

      {showDeepExpand && onToggleSubtree && hasChildren && (
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSubtree();
          }}
          disabled={isLoadingSubtree}
          className={cn(
            baseBtn,
            deepBtn,
            isLoadingSubtree && 'opacity-70 cursor-wait',
          )}
          aria-expanded={isSubtreeExpanded}
          aria-label={isSubtreeExpanded ? 'Collapse all descendants' : 'Expand all descendants'}
          title={isSubtreeExpanded ? 'Collapse all descendants' : 'Expand all descendants'}
        >
          {isLoadingSubtree ? (
            <Loader2 className={cn(iconClassSm, 'animate-spin text-violet-500')} />
          ) : isSubtreeExpanded ? (
            <ChevronsDown className={iconClassSm} />
          ) : (
            <CollapsedDeepIcon className={iconClassSm} />
          )}
        </button>
      )}
    </div>
  );
};

HierarchyExpandButtons.displayName = 'HierarchyExpandButtons';
