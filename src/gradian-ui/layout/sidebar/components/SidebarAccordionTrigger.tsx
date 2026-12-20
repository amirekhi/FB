'use client';

import { AccordionTrigger } from '@/components/ui/accordion';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/gradian-ui/shared/utils';
import {
  SIDEBAR_ACCORDION_COLLAPSED,
  SIDEBAR_ACCORDION_TRIGGER_BASE,
  SIDEBAR_ACCORDION_TRIGGER_EXPANDED,
  SIDEBAR_COLLAPSED_GROUP_TRIGGER_NESTED,
  SIDEBAR_COLLAPSED_ROOT_ACTIVE,
  SIDEBAR_COLLAPSED_TILE_IDLE,
  SIDEBAR_COLLAPSED_TILE_OPEN,
  SIDEBAR_NAV_GROUP_ACTIVE,
  SIDEBAR_NAV_GROUP_TRIGGER,
  SIDEBAR_NAV_GROUP_TRIGGER_NESTED,
  SIDEBAR_TOOLTIP_CLASS,
} from '../utils/sidebar-theme';

export interface SidebarAccordionTriggerProps {
  isCollapsed: boolean;
  isMobile: boolean;
  /** Shown in tooltip when the rail is icon-only. */
  tooltipLabel?: string;
  tooltipSide?: 'left' | 'right';
  /** Inside an open collapsed group shell — no standalone tile chrome. */
  nestedInOpenGroup?: boolean;
  /** Nested under a first-level accordion (no open-state violet highlight). */
  nested?: boolean;
  /** Parent group contains the active schema page. */
  isActive?: boolean;
  /** Sibling of the trigger button (not nested) — e.g. refresh control. */
  trailing?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export function SidebarAccordionTrigger({
  isCollapsed,
  isMobile,
  tooltipLabel,
  tooltipSide = 'right',
  nestedInOpenGroup = false,
  nested = false,
  isActive = false,
  trailing,
  className,
  children,
}: SidebarAccordionTriggerProps) {
  const isIconOnly = isCollapsed && !isMobile;

  const trigger = (
    <AccordionTrigger
      trailing={trailing}
      className={cn(
        SIDEBAR_ACCORDION_TRIGGER_BASE,
        isIconOnly && 'overflow-visible',
        isIconOnly
          ? nestedInOpenGroup
            ? cn(
                SIDEBAR_COLLAPSED_GROUP_TRIGGER_NESTED,
                isActive && 'text-slate-800 dark:text-slate-100',
              )
            : cn(
                SIDEBAR_ACCORDION_COLLAPSED,
                isActive ? SIDEBAR_COLLAPSED_ROOT_ACTIVE : SIDEBAR_COLLAPSED_TILE_IDLE,
                SIDEBAR_COLLAPSED_TILE_OPEN,
              )
          : cn(
              SIDEBAR_ACCORDION_TRIGGER_EXPANDED,
              nested ? SIDEBAR_NAV_GROUP_TRIGGER_NESTED : SIDEBAR_NAV_GROUP_TRIGGER,
              isActive && SIDEBAR_NAV_GROUP_ACTIVE,
            ),
        className,
      )}
    >
      {children}
    </AccordionTrigger>
  );

  if (!isIconOnly || !tooltipLabel) {
    return trigger;
  }

  return (
    <Tooltip>
      {/*
       * Wrap in a non-button host. AccordionTrigger forwards its ref to an
       * inner <button>, so TooltipTrigger asChild must not target it directly
       * or Radix can compose nested buttons.
       */}
      <TooltipTrigger asChild>
        <span className="flex min-w-0 w-full overflow-visible">{trigger}</span>
      </TooltipTrigger>
      <TooltipContent side={tooltipSide} className={SIDEBAR_TOOLTIP_CLASS}>
        <p className="leading-relaxed">{tooltipLabel}</p>
      </TooltipContent>
    </Tooltip>
  );
}

SidebarAccordionTrigger.displayName = 'SidebarAccordionTrigger';
