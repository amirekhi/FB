'use client';

import React, { createContext, useContext, useMemo } from 'react';

type NewItemHighlightContextValue = {
  isNewlyAdded: (id: string) => boolean;
};

const NewItemHighlightContext = createContext<NewItemHighlightContextValue | null>(null);

export function NewItemHighlightProvider({
  isNewlyAdded,
  children,
}: {
  isNewlyAdded: (id: string) => boolean;
  children: React.ReactNode;
}) {
  const value = useMemo(() => ({ isNewlyAdded }), [isNewlyAdded]);
  return (
    <NewItemHighlightContext.Provider value={value}>{children}</NewItemHighlightContext.Provider>
  );
}

export function useNewItemHighlightContext(): NewItemHighlightContextValue | null {
  return useContext(NewItemHighlightContext);
}

export function resolveIsNewlyAdded(
  id: string | undefined | null,
  explicit: boolean | undefined,
  ctx: NewItemHighlightContextValue | null,
): boolean {
  if (explicit === true) return true;
  if (explicit === false) return false;
  if (!id || !ctx) return false;
  return ctx.isNewlyAdded(id);
}
