'use client';

import React from 'react';
import { cn } from '@/gradian-ui/shared/utils';
import { useStickyStuck } from '../hooks/use-sticky-stuck';
import {
  FORM_STICKY_ACTIONS_BAR,
  FORM_STICKY_ACTIONS_BAR_COMPACT,
  FORM_STICKY_ACTIONS_BAR_STUCK,
} from '../utils/form-chrome-styles';

type FormStickyActionsShellProps = {
  children: React.ReactNode;
  compact?: boolean;
  className?: string;
  /** Render a portal target below the actions (e.g. editor toolbars that must stay pinned). */
  showToolbarSlot?: boolean;
  /** Receives the portal target element (use a state setter). */
  toolbarSlotRef?: (el: HTMLDivElement | null) => void;
};

/**
 * Sticky form toolbar that drops top rounding while pinned to the scroll top.
 * Single root node so parent `space-y-*` does not insert a header gap.
 */
export function FormStickyActionsShell({
  children,
  compact = false,
  className,
  showToolbarSlot = false,
  toolbarSlotRef,
}: FormStickyActionsShellProps) {
  const { stickyRef, isStuck } = useStickyStuck();

  return (
    <div
      ref={stickyRef}
      className={cn(
        compact ? FORM_STICKY_ACTIONS_BAR_COMPACT : FORM_STICKY_ACTIONS_BAR,
        isStuck && FORM_STICKY_ACTIONS_BAR_STUCK,
        className,
      )}
      data-sticky-stuck={isStuck ? 'true' : 'false'}
    >
      {children}
      {showToolbarSlot ? (
        <div ref={toolbarSlotRef} className="min-w-0 empty:hidden" data-form-toolbar-slot />
      ) : null}
    </div>
  );
}
