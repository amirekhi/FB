'use client';

import { cn } from '@/gradian-ui/shared/utils';
import { SIDEBAR_NAV_GROUP_LABEL_TRUNCATE } from '../utils/sidebar-theme';
import { SidebarAccordionTrigger } from './SidebarAccordionTrigger';

export interface SidebarApplicationGroupTriggerProps {
  /** Plain-text for tooltip. */
  tooltipLabel: string;
  label: React.ReactNode;
  icon?: React.ReactNode;
  isCollapsed: boolean;
  isMobile: boolean;
  tooltipSide: 'left' | 'right';
  nestedInOpenGroup?: boolean;
  isActive?: boolean;
}

export function SidebarApplicationGroupTrigger({
  tooltipLabel,
  label,
  icon,
  isCollapsed,
  isMobile,
  tooltipSide,
  nestedInOpenGroup = false,
  isActive = false,
}: SidebarApplicationGroupTriggerProps) {
  const showExpanded = !isCollapsed || isMobile;

  return (
    <SidebarAccordionTrigger
      isCollapsed={isCollapsed}
      isMobile={isMobile}
      tooltipLabel={tooltipLabel}
      tooltipSide={tooltipSide}
      nestedInOpenGroup={nestedInOpenGroup}
      nested
      isActive={isActive}
    >
      <div
        className={cn(
          'flex min-w-0 items-center overflow-hidden',
          showExpanded ? 'min-w-0 flex-1 justify-start gap-2.5 text-start' : 'justify-center',
        )}
      >
        {icon}
        {showExpanded ? (
          <span className={cn(SIDEBAR_NAV_GROUP_LABEL_TRUNCATE, 'block overflow-hidden')}>
            {label}
          </span>
        ) : null}
      </div>
    </SidebarAccordionTrigger>
  );
}

SidebarApplicationGroupTrigger.displayName = 'SidebarApplicationGroupTrigger';
