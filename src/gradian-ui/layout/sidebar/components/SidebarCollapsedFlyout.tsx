'use client';

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/gradian-ui/shared/utils';
import {
  claimCollapsedFlyout,
  releaseCollapsedFlyout,
  subscribeCollapsedFlyout,
} from '../utils/sidebar-collapsed-flyout-exclusive';
import {
  SIDEBAR_COLLAPSED_FLYOUT_CONTENT,
  SIDEBAR_COLLAPSED_FLYOUT_HEADER,
  SIDEBAR_COLLAPSED_FLYOUT_LIST,
  SIDEBAR_COLLAPSED_FLYOUT_TRIGGER,
  SIDEBAR_COLLAPSED_FLYOUT_TRIGGER_OPEN,
  SIDEBAR_COLLAPSED_ROOT_ACTIVE,
  SIDEBAR_COLLAPSED_TILE_IDLE,
  SIDEBAR_TOOLTIP_CLASS,
} from '../utils/sidebar-theme';

const HOVER_OPEN_DELAY_MS = 280;
const HOVER_CLOSE_DELAY_MS = 220;

export interface SidebarCollapsedFlyoutProps {
  /** Group title — tooltip when closed, header inside the flyout. */
  label: string;
  side?: 'left' | 'right';
  /** True when this group contains the active route. */
  isActive?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Icon (or other content) for the collapsed rail trigger. */
  trigger: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Collapsed-rail group control: one icon in the rail, labeled children in a
 * side flyout — opens on hover (with delay) or click. Tooltip shows the group
 * label while the flyout is closed.
 */
export function SidebarCollapsedFlyout({
  label,
  side = 'right',
  isActive = false,
  open,
  onOpenChange,
  trigger,
  children,
  className,
}: SidebarCollapsedFlyoutProps) {
  const flyoutId = useId();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isControlled = open !== undefined;
  const isOpen = isControlled ? Boolean(open) : uncontrolledOpen;
  const isOpenRef = useRef(isOpen);
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  const clearTimers = useCallback(() => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const setOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) setUncontrolledOpen(next);
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange],
  );

  // Exclusive open: latest hover/click wins; peers (menu ↔ bookmarks ↔ apps) close.
  useEffect(() => {
    if (isOpen) {
      claimCollapsedFlyout(flyoutId);
    } else {
      releaseCollapsedFlyout(flyoutId);
    }
  }, [flyoutId, isOpen]);

  useEffect(() => {
    return subscribeCollapsedFlyout((activeId) => {
      if (activeId == null || activeId === flyoutId) return;
      // Drop pending hover timers so a stale open can't race the latest claim.
      clearTimers();
      // Only the currently open peer should close — avoid onOpenChange(false)
      // from idle siblings clearing a sibling's just-claimed parent key.
      if (!isOpenRef.current) return;
      setOpen(false);
    });
  }, [clearTimers, flyoutId, setOpen]);

  useEffect(
    () => () => {
      releaseCollapsedFlyout(flyoutId);
    },
    [flyoutId],
  );

  const scheduleOpen = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (isOpen) return;
    if (openTimerRef.current) return;
    openTimerRef.current = setTimeout(() => {
      openTimerRef.current = null;
      setOpen(true);
    }, HOVER_OPEN_DELAY_MS);
  }, [isOpen, setOpen]);

  const scheduleClose = useCallback(() => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current) return;
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      setOpen(false);
    }, HOVER_CLOSE_DELAY_MS);
  }, [setOpen]);

  const cancelClose = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  return (
    <Popover
      open={isOpen}
      onOpenChange={(next) => {
        clearTimers();
        setOpen(next);
      }}
    >
      <Tooltip delayDuration={200} disableHoverableContent>
        <PopoverTrigger asChild>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label={label}
              aria-expanded={isOpen}
              aria-haspopup="dialog"
              className={cn(
                SIDEBAR_COLLAPSED_FLYOUT_TRIGGER,
                isActive ? SIDEBAR_COLLAPSED_ROOT_ACTIVE : SIDEBAR_COLLAPSED_TILE_IDLE,
                isOpen && !isActive && SIDEBAR_COLLAPSED_FLYOUT_TRIGGER_OPEN,
                className,
              )}
              onMouseEnter={scheduleOpen}
              onMouseLeave={scheduleClose}
              onFocus={scheduleOpen}
              onBlur={scheduleClose}
            >
              {trigger}
            </button>
          </TooltipTrigger>
        </PopoverTrigger>
        {!isOpen ? (
          <TooltipContent side={side} className={SIDEBAR_TOOLTIP_CLASS}>
            <p className="leading-relaxed">{label}</p>
          </TooltipContent>
        ) : null}
      </Tooltip>
      <PopoverContent
        side={side}
        align="start"
        sideOffset={10}
        collisionPadding={12}
        className={SIDEBAR_COLLAPSED_FLYOUT_CONTENT}
        onOpenAutoFocus={(event) => {
          // Avoid stealing focus scroll inside the narrow rail.
          event.preventDefault();
        }}
        onMouseEnter={cancelClose}
        onMouseLeave={scheduleClose}
      >
        <div className={SIDEBAR_COLLAPSED_FLYOUT_HEADER}>{label}</div>
        <div className={SIDEBAR_COLLAPSED_FLYOUT_LIST}>{children}</div>
      </PopoverContent>
    </Popover>
  );
}

SidebarCollapsedFlyout.displayName = 'SidebarCollapsedFlyout';
