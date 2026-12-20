import * as React from 'react';
import {
  GRADIAN_DIALOG_HISTORY_KEY,
  registerOverlayBackLayer,
} from './history-marker.util';

export interface BackButtonCloseOptions {
  /**
   * When true (default), a history entry with a lightweight marker is pushed when
   * the layer opens so that the browser back button will first pop that entry and
   * give the layer a chance to close instead of immediately navigating away.
   */
  enableHistoryIntercept?: boolean;
  /**
   * Optional unique marker key when multiple independent stacks are used.
   * Defaults to '__gradianDialog'.
   */
  markerKey?: string;
}

/**
 * Hook to close a layered UI element (dialog, drawer, sheet, etc.) when the user
 * presses the browser back button on mobile, instead of navigating away.
 *
 * Behaviour:
 * - When `open` transitions to true, registers a LIFO overlay history layer.
 * - Back closes the topmost registered layer only (e.g. prompt preview first,
 *   then AiAgentDialog).
 * - React Strict Mode remounts while still open keep the same registration so
 *   history is not double-pushed or prematurely popped.
 *
 * Consumers should ensure `onRequestClose(false)` follows the same path as their
 * normal close button, including any confirmation UI.
 */
export function useBackButtonClose(
  open: boolean,
  onRequestClose: (nextOpen: boolean) => void,
  options?: BackButtonCloseOptions
): void {
  const { enableHistoryIntercept = true, markerKey = GRADIAN_DIALOG_HISTORY_KEY } = options ?? {};
  const onRequestCloseRef = React.useRef(onRequestClose);
  const openRef = React.useRef(open);
  const unregisterRef = React.useRef<(() => void) | null>(null);

  React.useLayoutEffect(() => {
    openRef.current = open;
  }, [open]);

  React.useEffect(() => {
    onRequestCloseRef.current = onRequestClose;
  }, [onRequestClose]);

  React.useEffect(() => {
    if (!enableHistoryIntercept) return;
    if (typeof window === 'undefined') return;

    if (open) {
      if (!unregisterRef.current) {
        unregisterRef.current = registerOverlayBackLayer(markerKey, () => {
          // Closed via Back — registration already popped from the stack.
          unregisterRef.current = null;
          onRequestCloseRef.current(false);
        });
      }

      return () => {
        // Strict Mode re-runs effects while still open — keep history registration.
        if (openRef.current) return;
        unregisterRef.current?.();
        unregisterRef.current = null;
      };
    }

    unregisterRef.current?.();
    unregisterRef.current = null;
  }, [open, enableHistoryIntercept, markerKey]);
}
