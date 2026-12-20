'use client';

import React, { createContext, useContext } from 'react';

export type WhiteboardDesignerFormContextValue = {
  referenceSchemaId: string;
  referenceInstanceId: string | null;
};

const WhiteboardDesignerFormContext =
  createContext<WhiteboardDesignerFormContextValue | null>(null);

export function WhiteboardDesignerFormProvider({
  children,
  value,
}: {
  children: React.ReactNode;
  value: WhiteboardDesignerFormContextValue;
}) {
  return (
    <WhiteboardDesignerFormContext.Provider value={value}>
      {children}
    </WhiteboardDesignerFormContext.Provider>
  );
}

export function useWhiteboardDesignerFormContext(): WhiteboardDesignerFormContextValue | null {
  return useContext(WhiteboardDesignerFormContext);
}
