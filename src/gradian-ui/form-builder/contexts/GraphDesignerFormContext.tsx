'use client';

import React, { createContext, useContext } from 'react';

export type GraphDesignerFormContextValue = {
  referenceSchemaId: string;
  referenceInstanceId: string | null;
};

const GraphDesignerFormContext = createContext<GraphDesignerFormContextValue | null>(null);

export function GraphDesignerFormProvider({
  children,
  value,
}: {
  children: React.ReactNode;
  value: GraphDesignerFormContextValue;
}) {
  return (
    <GraphDesignerFormContext.Provider value={value}>{children}</GraphDesignerFormContext.Provider>
  );
}

export function useGraphDesignerFormContext(): GraphDesignerFormContextValue | null {
  return useContext(GraphDesignerFormContext);
}
