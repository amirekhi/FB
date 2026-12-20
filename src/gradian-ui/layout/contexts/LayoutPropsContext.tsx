/* Stand-in for host layout props — form-builder app uses a thin shell instead. */
'use client';

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

type LayoutProps = Record<string, unknown>;

const LayoutPropsContext = createContext<LayoutProps>({});
const SetLayoutPropsContext = createContext<(patch: LayoutProps) => void>(() => undefined);

export function LayoutPropsProvider({ children }: { children: React.ReactNode }) {
  const [props, setProps] = useState<LayoutProps>({});
  const setLayoutProps = useCallback((patch: LayoutProps) => {
    setProps((prev) => ({ ...prev, ...patch }));
  }, []);
  const value = useMemo(() => props, [props]);
  return (
    <LayoutPropsContext.Provider value={value}>
      <SetLayoutPropsContext.Provider value={setLayoutProps}>
        {children}
      </SetLayoutPropsContext.Provider>
    </LayoutPropsContext.Provider>
  );
}

export const LayoutPropsState = LayoutPropsContext;
export function useLayoutProps() {
  return useContext(LayoutPropsContext);
}
export function useSetLayoutProps() {
  return useContext(SetLayoutPropsContext);
}

export default function Stub() {
  return null;
}
