"use client";

import React from "react";

type TicketCardContextValue = {
  showActions: boolean;
};

const TicketCardContext = React.createContext<TicketCardContextValue>({
  showActions: false,
});

export function TicketCardProvider({
  showActions,
  children,
}: {
  showActions: boolean;
  children: React.ReactNode;
}) {
  return (
    <TicketCardContext.Provider value={{ showActions }}>
      {children}
    </TicketCardContext.Provider>
  );
}

export function useTicketCardContext() {
  return React.useContext(TicketCardContext);
}
