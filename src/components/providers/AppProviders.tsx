'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { ThemeProvider } from '@/components/theme-provider';
import { LayoutPropsProvider } from '@/gradian-ui/layout/contexts/LayoutPropsContext';
import { Toaster } from '@/components/ui/sonner';
import { SessionBootstrap } from '@/components/providers/SessionBootstrap';
import { HostSessionBootstrap } from '@/components/auth/HostSessionBootstrap';
import { TooltipProvider } from '@/components/ui/tooltip';
import { DialogProvider } from '@/gradian-ui/shared/contexts/DialogContext';

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
      storageKey="theme"
      disableTransitionOnChange
    >
      <QueryClientProvider client={queryClient}>
        <HostSessionBootstrap />
        <TooltipProvider delayDuration={200}>
          <DialogProvider>
            <LayoutPropsProvider>
              <SessionBootstrap />
              {children}
              <Toaster />
            </LayoutPropsProvider>
          </DialogProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
