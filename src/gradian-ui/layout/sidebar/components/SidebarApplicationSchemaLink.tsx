'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { FilePenLine, Loader2 } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { cn } from '@/gradian-ui/shared/utils';
import { useSidebarNavLinkBusy } from '../hooks/use-sidebar-nav-link-busy';
import {
  SIDEBAR_APP_SCHEMA_ICON,
  SIDEBAR_COLLAPSED_SCHEMA_NESTED,
  SIDEBAR_COLLAPSED_SCHEMA_NESTED_ACTIVE,
  SIDEBAR_COLLAPSED_SCHEMA_NESTED_IDLE,
  SIDEBAR_COLLAPSED_TILE_ACTIVE,
  SIDEBAR_COLLAPSED_TILE_IDLE,
  SIDEBAR_NAV_ITEM_ACTIVE,
  SIDEBAR_NAV_ITEM_COLLAPSED,
  SIDEBAR_NAV_ITEM_FOCUS,
  SIDEBAR_NAV_ITEM_INACTIVE,
  SIDEBAR_NAV_ITEM_EXPANDED_ROW,
  SIDEBAR_NAV_ITEM_RADIUS,
  SIDEBAR_NAV_LABEL_ROW,
  SIDEBAR_NAV_LABEL_TEXT,
  SIDEBAR_NAV_ROW_CLASS,
  SIDEBAR_TOOLTIP_CLASS,
} from '../utils/sidebar-theme';

export interface SidebarApplicationSchemaLinkProps {
  href: string;
  /** Plain-text label for tooltip (and fallback display). */
  label: string;
  /** Optional rich label (e.g. search highlights). */
  labelContent?: React.ReactNode;
  iconName?: string | null;
  isActive: boolean;
  isCollapsed: boolean;
  isMobile: boolean;
  tooltipSide: 'left' | 'right';
  onNavigate?: () => void;
  animationIndex?: number;
  /** Schema row inside an open collapsed application group shell. */
  nestedInOpenGroup?: boolean;
  /** Show draft indicator when schema is unpublished for the current tenant. */
  isDraft?: boolean;
}

export function SidebarApplicationSchemaLink({
  href,
  label,
  labelContent,
  iconName,
  isActive,
  isCollapsed,
  isMobile,
  tooltipSide,
  onNavigate,
  animationIndex = 0,
  nestedInOpenGroup = false,
  isDraft = false,
}: SidebarApplicationSchemaLinkProps) {
  const showExpanded = !isCollapsed || isMobile;
  const isIconOnly = isCollapsed && !isMobile;
  const showTooltip = showExpanded || isIconOnly;
  const { isBusy, onNavClick } = useSidebarNavLinkBusy(href);

  const iconNode = (
    <div
      className={cn(
        'relative shrink-0',
        showExpanded && 'flex h-8 w-8 items-center justify-center',
      )}
    >
      {isBusy ? (
        <Loader2 className={cn(SIDEBAR_APP_SCHEMA_ICON, 'animate-spin')} aria-hidden />
      ) : iconName ? (
        <IconRenderer iconName={iconName} className={SIDEBAR_APP_SCHEMA_ICON} />
      ) : (
        <div className={cn(SIDEBAR_APP_SCHEMA_ICON, 'rounded bg-slate-300 dark:bg-slate-700')} />
      )}
    </div>
  );

  const row = (
    <Link
      href={href}
      prefetch={false}
      aria-busy={isBusy || undefined}
      className={cn(
        'block min-w-0 w-full max-w-full touch-manipulation',
        isIconOnly && 'flex justify-center',
        isBusy && 'cursor-wait',
      )}
      onClick={(event) => onNavClick(event, onNavigate)}
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35, delay: animationIndex * 0.03, ease: 'easeIn' }}
        className={cn(
          'relative min-w-0 max-w-full transition-[colors,border-radius] duration-150',
          !isIconOnly && SIDEBAR_NAV_ITEM_RADIUS,
          SIDEBAR_NAV_ITEM_FOCUS,
          isIconOnly
            ? nestedInOpenGroup
              ? cn(
                  SIDEBAR_COLLAPSED_SCHEMA_NESTED,
                  isActive ? SIDEBAR_COLLAPSED_SCHEMA_NESTED_ACTIVE : SIDEBAR_COLLAPSED_SCHEMA_NESTED_IDLE,
                )
              : cn(
                  SIDEBAR_NAV_ITEM_COLLAPSED,
                  isActive ? SIDEBAR_COLLAPSED_TILE_ACTIVE : SIDEBAR_COLLAPSED_TILE_IDLE,
                )
            : cn(SIDEBAR_NAV_ROW_CLASS, SIDEBAR_NAV_ITEM_EXPANDED_ROW),
          !isIconOnly && (isActive ? SIDEBAR_NAV_ITEM_ACTIVE : SIDEBAR_NAV_ITEM_INACTIVE),
          isBusy && 'opacity-70',
        )}
      >
        {iconNode}
        {showExpanded ? (
          <span className={SIDEBAR_NAV_LABEL_ROW}>
            <span className={SIDEBAR_NAV_LABEL_TEXT}>{labelContent ?? label}</span>
            {isDraft ? (
              <FilePenLine
                className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400"
                aria-hidden
              />
            ) : null}
          </span>
        ) : isDraft ? (
          <FilePenLine
            className="absolute bottom-0.5 right-0.5 h-2.5 w-2.5 text-slate-500 dark:text-slate-400"
            aria-label="Draft"
          />
        ) : null}
      </motion.div>
    </Link>
  );

  if (!showTooltip) {
    return row;
  }

  return (
    <Tooltip disableHoverableContent delayDuration={200}>
      <TooltipTrigger asChild>
        <span
          className={cn(
            'block min-w-0 w-full max-w-full',
            isIconOnly ? 'overflow-visible' : 'overflow-hidden',
          )}
        >
          {row}
        </span>
      </TooltipTrigger>
      <TooltipContent side={tooltipSide} className={SIDEBAR_TOOLTIP_CLASS}>
        <p className="max-w-[min(90vw,20rem)] break-words leading-relaxed">
          {label}
          {isDraft ? ' (Draft)' : ''}
        </p>
      </TooltipContent>
    </Tooltip>
  );
}

SidebarApplicationSchemaLink.displayName = 'SidebarApplicationSchemaLink';
