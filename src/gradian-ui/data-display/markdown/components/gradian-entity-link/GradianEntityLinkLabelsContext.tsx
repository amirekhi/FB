'use client';

import React, { createContext, useContext } from 'react';
import type { GradianEntityLabelEntry } from '../../utils/gradian-entity-link/gradian-entity-link.util';

export type GradianEntityLinkLabelsContextValue = {
  labels: Map<string, GradianEntityLabelEntry>;
  reload: () => void;
  getLabel: (schemaId: string, entityId: string) => GradianEntityLabelEntry | undefined;
};

const GradianEntityLinkLabelsContext =
  createContext<GradianEntityLinkLabelsContextValue | null>(null);

export function GradianEntityLinkLabelsProvider({
  value,
  children,
}: {
  value: GradianEntityLinkLabelsContextValue;
  children: React.ReactNode;
}) {
  return (
    <GradianEntityLinkLabelsContext.Provider value={value}>
      {children}
    </GradianEntityLinkLabelsContext.Provider>
  );
}

export function useGradianEntityLinkLabelsContext(): GradianEntityLinkLabelsContextValue | null {
  return useContext(GradianEntityLinkLabelsContext);
}
