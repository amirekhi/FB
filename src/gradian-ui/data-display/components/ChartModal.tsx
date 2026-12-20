// Chart Modal Wrapper
'use client';

import React from 'react';
import { Modal } from './Modal';

export interface ChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  defaultMaximized?: boolean;
  // Chart / KPI: AI + refresh sit beside the close control (Modal pins headerActions).
  headerActions?: React.ReactNode;
  /** Fires when the built-in maximize toggle changes (use to reflow charts). */
  onMaximizeChange?: (maximized: boolean) => void;
  /**
   * Stack above elevated drawers / Show graph dialog so chart expand is not hidden behind them.
   * Defaults to elevated stack 3.
   */
  elevated?: boolean;
  elevatedStack?: 1 | 2 | 3 | 4;
}

/**
 * Opens the provided chart contents in a dialog modal with the built-in
 * maximize/minimize toggle from `Modal`.
 * On small screens the dialog is edge-to-edge (`w-full` / `h-dvh`) so chart
 * maximize from dashboards or process-flow analytics fills the viewport.
 */
export const ChartModal: React.FC<ChartModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  defaultMaximized = false,
  headerActions,
  onMaximizeChange,
  elevated = true,
  elevatedStack = 3,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description={description}
      enableMaximize
      defaultMaximized={defaultMaximized}
      onMaximizeChange={onMaximizeChange}
      elevated={elevated}
      elevatedStack={elevatedStack}
      // Keep UX predictable: don't close on outside clicks.
      closeOnOutsideClick={false}
      // Fixed viewport height + flex body so charts get real width/height, not content shrink-wrap.
      fillBodyHeight
      // Mobile: true full-bleed sheet; sm+: centered large dialog.
      responsiveFullScreen
      className="max-sm:!inset-0 max-sm:!h-dvh max-sm:!max-h-dvh max-sm:!w-screen max-sm:!max-w-none max-sm:!p-0 max-sm:!m-0 max-sm:!translate-x-0 max-sm:!translate-y-0 max-sm:!rounded-none"
      // No footer strip — use the dialog’s top-right close control; saves vertical space for the chart.
      showCloseButton={false}
      // Avoid accidental empty titles for a11y; `Modal` handles aria specifics.
      headerActions={headerActions}
    >
      <div className="flex h-full min-h-0 min-w-0 w-full flex-1 flex-col overflow-hidden">{children}</div>
    </Modal>
  );
};
