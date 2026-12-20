'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';

type FormStickyPanelContextValue = {
  panelOpen: boolean;
  setPanelOpen: Dispatch<SetStateAction<boolean>>;
  /** DialogContent host so sticky portals stay inside the modal focus/inert scope. */
  portalNode: HTMLElement | null;
  setPortalNode: Dispatch<SetStateAction<HTMLElement | null>>;
};

const FormStickyPanelContext = createContext<FormStickyPanelContextValue | null>(null);

/** Lifts sticky panel open state so toggling survives form toolbar re-renders. */
export function FormStickyPanelProvider({ children }: { children: ReactNode }) {
  const [panelOpen, setPanelOpen] = useState(false);
  const [portalNode, setPortalNode] = useState<HTMLElement | null>(null);
  const value = useMemo(
    () => ({
      panelOpen,
      setPanelOpen,
      portalNode,
      setPortalNode,
    }),
    [panelOpen, portalNode],
  );
  return (
    <FormStickyPanelContext.Provider value={value}>
      {children}
    </FormStickyPanelContext.Provider>
  );
}

export function useFormStickyPanel(): FormStickyPanelContextValue | null {
  return useContext(FormStickyPanelContext);
}

/**
 * Renders inside DialogContent. Sticky list/respond panels portal here so Radix
 * does not mark them aria-hidden/inert (body siblings of a modal are locked).
 */
export function FormStickyPanelPortalHost() {
  const ctx = useFormStickyPanel();
  const setPortalNode = ctx?.setPortalNode;
  const portalHostRef = useCallback(
    (node: HTMLDivElement | null) => {
      setPortalNode?.(node);
    },
    [setPortalNode],
  );
  if (!ctx) return null;
  return (
    <div
      ref={portalHostRef}
      className="pointer-events-none absolute inset-0 z-50 overflow-visible"
      data-sticky-portal-host=""
    />
  );
}
