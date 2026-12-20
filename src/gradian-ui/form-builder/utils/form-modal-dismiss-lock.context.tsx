'use client';

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

type FormModalDismissLockContextValue = {
  /** True while form save or process-flow send should block FormModal dismiss. */
  dismissLocked: boolean;
  setProcessFlowBusy: (busy: boolean) => void;
  setLifecycleSubmitting: (submitting: boolean) => void;
};

const FormModalDismissLockContext =
  createContext<FormModalDismissLockContextValue | null>(null);

/** Hosted by FormModal so nested Save/Send controls can lock the shell close button. */
export function FormModalDismissLockProvider({ children }: { children: ReactNode }) {
  const [processFlowBusy, setProcessFlowBusy] = useState(false);
  const [lifecycleSubmitting, setLifecycleSubmitting] = useState(false);
  const dismissLocked = processFlowBusy || lifecycleSubmitting;

  const value = useMemo(
    () => ({
      dismissLocked,
      setProcessFlowBusy,
      setLifecycleSubmitting,
    }),
    [dismissLocked],
  );

  return (
    <FormModalDismissLockContext.Provider value={value}>
      {children}
    </FormModalDismissLockContext.Provider>
  );
}

export function useFormModalDismissLock(): FormModalDismissLockContextValue | null {
  return useContext(FormModalDismissLockContext);
}

/** Stable setter helpers for children that should not re-bind on every lock flip. */
export function useFormModalDismissLockSetters(): Pick<
  FormModalDismissLockContextValue,
  'setProcessFlowBusy' | 'setLifecycleSubmitting'
> | null {
  const ctx = useFormModalDismissLock();
  const setProcessFlowBusy = ctx?.setProcessFlowBusy;
  const setLifecycleSubmitting = ctx?.setLifecycleSubmitting;
  return useMemo(() => {
    if (!setProcessFlowBusy || !setLifecycleSubmitting) return null;
    return { setProcessFlowBusy, setLifecycleSubmitting };
  }, [setProcessFlowBusy, setLifecycleSubmitting]);
}
