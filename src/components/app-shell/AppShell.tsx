/* AUTO-GENERATED stand-in — third-app / host module excluded from form-builder extraction */
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Blocks } from 'lucide-react';
import type { ReactNode } from 'react';
import { SidebarNavigationDynamic } from '@/gradian-ui/layout/sidebar/components/SidebarNavigationDynamic';
import { RoleSwitcher } from '@/components/app-shell/RoleSwitcher';
import { cn } from '@/lib/utils';

/**
 * gradian-app's MainLayout (header, full Sidebar, notifications, AI, presence…) pulls in
 * ~1.5k excluded files. This shell keeps the real schema navigation
 * (SidebarNavigationDynamic, verbatim) and links to the schema builder.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '';
  const builderActive = pathname.startsWith('/builder');

  return (
    <div className="flex min-h-screen w-full">
      <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-e border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="px-4 py-4 text-base font-semibold">Gradian Form Builder</div>
        <nav className="flex-1 overflow-y-auto px-2 pb-4">
          <Link
            href="/builder/schemas"
            className={cn(
              'mb-2 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
              builderActive
                ? 'bg-violet-600 text-white'
                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800',
            )}
          >
            <Blocks className="h-4 w-4" />
            Schema Builder
          </Link>
          <SidebarNavigationDynamic isCollapsed={false} isMobile={false} />
        </nav>
        <div className="border-t border-slate-200 px-4 py-3 dark:border-slate-800">
          <RoleSwitcher />
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
