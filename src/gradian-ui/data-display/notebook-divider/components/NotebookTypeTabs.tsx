'use client';

import type { CSSProperties } from 'react';
import { PanelLeftClose, PanelLeftOpen, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { cn } from '@/lib/utils';
import type { ParameterItem } from '../types/notebook.types';
import { resolveLocalizedText } from '../utils/resolveLocalizedText';
import { tabColorForIndex } from '../utils/notebookColors';

interface NotebookTypeTabsProps {
  types: ParameterItem[];
  locale: string;
  selectedTypeId?: string;
  disabled?: boolean;
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  onSelectType: (typeId: string) => void;
  /** Return to notebook home (closed cover). */
  onHome?: () => void;
}

/**
 * FloatingSidebar-style type divider rail — collapsible pastel index tabs.
 */
export function NotebookTypeTabs({
  types,
  locale,
  selectedTypeId,
  disabled,
  collapsed = false,
  onCollapsedChange,
  onSelectType,
  onHome,
}: NotebookTypeTabsProps) {
  const isRtl = locale === 'fa' || locale === 'ar';
  /* Rail is always on the physical right — tooltips open inward */
  const tooltipSide = 'left' as const;
  const railLabel = isRtl ? 'ناوبری انواع' : 'Entity type navigation';
  const hideLabel = isRtl ? 'جمع‌کردن نوار' : 'Collapse dividers';
  const showLabel = isRtl ? 'باز کردن نوار' : 'Expand dividers';
  const homeLabel = isRtl ? 'خانه' : 'Home';

  const CollapseIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <TooltipProvider delayDuration={220} skipDelayDuration={80}>
      <nav
        className={cn('flip-book__tabs', collapsed && 'is-collapsed')}
        aria-label={railLabel}
        data-collapsed={collapsed ? 'true' : 'false'}
        dir="ltr"
      >
        <div className="flip-book__tabs-header">
          {onCollapsedChange ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="flip-book__tabs-toggle h-8 w-8 shrink-0 rounded-full p-0 text-violet-700 hover:bg-violet-50 dark:text-violet-200 dark:hover:bg-violet-500/15"
                  aria-label={collapsed ? showLabel : hideLabel}
                  aria-expanded={!collapsed}
                  disabled={disabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCollapsedChange(!collapsed);
                  }}
                >
                  <CollapseIcon className="h-3.5 w-3.5" aria-hidden />
                </Button>
              </TooltipTrigger>
              <TooltipContent side={tooltipSide}>
                {collapsed ? showLabel : hideLabel}
              </TooltipContent>
            </Tooltip>
          ) : null}

          {onHome ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="flip-book__tabs-home h-8 w-8 shrink-0 rounded-full p-0 text-teal-700 hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-teal-500/15"
                  aria-label={homeLabel}
                  disabled={disabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    onHome();
                  }}
                >
                  <Home className="h-3.5 w-3.5" aria-hidden />
                </Button>
              </TooltipTrigger>
              <TooltipContent side={tooltipSide}>{homeLabel}</TooltipContent>
            </Tooltip>
          ) : null}
        </div>

        <div className="flip-book__tabs-list">
          {types.map((type, i) => {
            const label = resolveLocalizedText(type.label, locale);
            const active = type.id === selectedTypeId;
            const color = tabColorForIndex(i, type.color);
            return (
              <Tooltip key={type.id}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    className={cn('flip-book__tab', active && 'is-active')}
                    style={{ ['--tab-color']: color } as CSSProperties}
                    aria-current={active ? 'page' : undefined}
                    aria-label={label}
                    disabled={disabled}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectType(type.id);
                    }}
                  >
                    <span className="flip-book__tab-body">
                      {!collapsed ? (
                        <span
                          className="flip-book__tab-label"
                          dir={isRtl ? 'rtl' : 'ltr'}
                        >
                          {label}
                        </span>
                      ) : null}
                      {type.icon ? (
                        <IconRenderer
                          iconName={type.icon}
                          className="flip-book__tab-icon h-3 w-3 shrink-0"
                        />
                      ) : (
                        <span
                          className="flip-book__tab-dot"
                          aria-hidden
                          style={{ background: color }}
                        />
                      )}
                    </span>
                  </button>
                </TooltipTrigger>
                <TooltipContent side={tooltipSide}>{label}</TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </nav>
    </TooltipProvider>
  );
}
