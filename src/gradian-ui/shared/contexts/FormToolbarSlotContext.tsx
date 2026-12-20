'use client';

import { createContext, useContext, useEffect } from 'react';

/**
 * Lets a form field render its own toolbar inside the form's sticky actions bar
 * (via a React portal) so it stays pinned while the form scrolls.
 *
 * The form provides `slotEl` (a DOM node inside the sticky bar) only after a field
 * calls `requestSlot()`. Nested dialogs should reset the context to `null` so their
 * toolbars stay inside the dialog.
 */
export interface FormToolbarSlotContextValue {
  /** DOM node inside the form's sticky actions bar, or null until requested/mounted. */
  slotEl: HTMLElement | null;
  /** Ask the form to render the slot. Returns a release function. */
  requestSlot: () => () => void;
}

const FormToolbarSlotContext = createContext<FormToolbarSlotContextValue | null>(null);

export const FormToolbarSlotProvider = FormToolbarSlotContext.Provider;

/**
 * Returns the form's sticky-bar slot element while `enabled`, otherwise null.
 * Callers should render the toolbar inline when this returns null.
 */
export function useFormToolbarSlot(enabled: boolean): HTMLElement | null {
  const ctx = useContext(FormToolbarSlotContext);
  const requestSlot = ctx?.requestSlot;

  useEffect(() => {
    if (!enabled || !requestSlot) return;
    return requestSlot();
  }, [enabled, requestSlot]);

  return enabled && ctx ? ctx.slotEl : null;
}
