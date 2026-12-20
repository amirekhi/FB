'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { FileQuestion, LayoutDashboard, Loader2, Lock, RefreshCw, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type ResourceStatusKind = 'forbidden' | 'unauthorized' | 'not-found';

export type ResourceStatusPanelProps = {
  kind: ResourceStatusKind;
  status: number;
  title: string;
  description: string;
  helperLabel: string;
  helperText: string;
  details?: string[];
  onGoBack?: () => void;
  goBackLabel?: string;
  showGoBackButton?: boolean;
  BackIcon?: React.ComponentType<{ className?: string }>;
  homeHref?: string;
  homeLabel?: string;
  showHomeButton?: boolean;
  listHref?: string;
  listLabel?: string;
  showListButton?: boolean;
  onRefresh?: () => void | Promise<void>;
  refreshLabel?: string;
  refreshingLabel?: string;
  refreshing?: boolean;
  loginHref?: string;
  loginLabel?: string;
  showLoginButton?: boolean;
  /** Full viewport (shareable /response pages). Inset fits the app shell. */
  layout?: 'inset' | 'full';
};

const KIND_THEME: Record<
  ResourceStatusKind,
  { seal: string; icon: typeof Lock; watermark: string }
> = {
  forbidden: {
    seal: 'bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-200',
    icon: Lock,
    watermark: 'text-violet-200/70 dark:text-violet-900/50',
  },
  unauthorized: {
    seal: 'bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-200',
    icon: UserRound,
    watermark: 'text-violet-200/70 dark:text-violet-900/50',
  },
  'not-found': {
    seal: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-500/15 dark:text-cyan-200',
    icon: FileQuestion,
    watermark: 'text-cyan-200/80 dark:text-cyan-900/45',
  },
};

export function ResourceStatusPanel({
  kind,
  status,
  title,
  description,
  helperLabel,
  helperText,
  details = [],
  onGoBack,
  goBackLabel,
  showGoBackButton = true,
  BackIcon,
  homeHref = '/apps',
  homeLabel,
  showHomeButton = true,
  listHref,
  listLabel,
  showListButton = false,
  onRefresh,
  refreshLabel,
  refreshingLabel,
  refreshing = false,
  loginHref = '/authentication/login',
  loginLabel,
  showLoginButton = false,
  layout = 'inset',
}: ResourceStatusPanelProps) {
  const theme = KIND_THEME[kind];
  const SealIcon = theme.icon;

  const handleGoBack = () => {
    if (onGoBack) {
      onGoBack();
      return;
    }
    window.history.back();
  };

  const actions: ReactNode[] = [];
  if (showGoBackButton && BackIcon) {
    actions.push(
      <Button
        key="back"
        type="button"
        onClick={handleGoBack}
        variant="outline"
        className="h-10 rounded-full border-slate-200 px-4 dark:border-slate-700"
      >
        <BackIcon className="h-4 w-4" />
        <span>{goBackLabel}</span>
      </Button>,
    );
  } else if (showGoBackButton) {
    actions.push(
      <Button
        key="back"
        type="button"
        onClick={handleGoBack}
        variant="outline"
        className="h-10 rounded-full border-slate-200 px-4 dark:border-slate-700"
      >
        <span>{goBackLabel}</span>
      </Button>,
    );
  }
  if (showListButton && listHref) {
    actions.push(
      <Button
        key="list"
        type="button"
        variant="outline"
        asChild
        className="h-10 rounded-full border-slate-200 px-4 dark:border-slate-700"
      >
        <Link href={listHref}>{listLabel}</Link>
      </Button>,
    );
  }
  if (onRefresh) {
    actions.push(
      <Button
        key="refresh"
        type="button"
        variant="outline"
        onClick={() => onRefresh()}
        disabled={refreshing}
        className="h-10 rounded-full border-slate-200 px-4 dark:border-slate-700"
      >
        {refreshing ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <RefreshCw className="h-4 w-4" />
        )}
        <span>{refreshing ? refreshingLabel : refreshLabel}</span>
      </Button>,
    );
  }
  if (showLoginButton) {
    actions.push(
      <Button
        key="login"
        type="button"
        asChild
        className="h-10 rounded-full bg-slate-900 px-4 text-white hover:bg-slate-800 dark:bg-violet-500 dark:text-slate-950 dark:hover:bg-violet-400"
      >
        <Link href={loginHref}>
          <UserRound className="h-4 w-4" />
          <span>{loginLabel}</span>
        </Link>
      </Button>,
    );
  }
  if (showHomeButton) {
    actions.push(
      <Button
        key="home"
        type="button"
        asChild
        className="h-10 rounded-full bg-slate-900 px-4 text-white hover:bg-slate-800 dark:bg-violet-500 dark:text-slate-950 dark:hover:bg-violet-400"
      >
        <Link href={homeHref}>
          <LayoutDashboard className="h-4 w-4" />
          <span>{homeLabel}</span>
        </Link>
      </Button>,
    );
  }

  return (
    <div
      className={cn(
        'flex w-full min-w-0 items-center justify-center overflow-x-hidden px-4 py-10',
        layout === 'full' ? 'min-h-dvh bg-slate-100 dark:bg-slate-950' : 'min-h-[calc(100dvh-14rem)]',
      )}
    >
      <section
        role="alert"
        className="relative w-full min-w-0 max-w-lg overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white px-6 py-8 shadow-sm sm:px-8 sm:py-10 dark:border-slate-800 dark:bg-slate-900"
      >
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute -end-3 -top-6 select-none font-pitch-display text-[7.5rem] font-semibold leading-none tracking-tight sm:text-[8.5rem]',
            theme.watermark,
          )}
        >
          {status}
        </span>

        <div className="relative w-full min-w-0 space-y-6">
          <div
            className={cn(
              'flex h-14 w-14 items-center justify-center rounded-2xl',
              theme.seal,
            )}
          >
            <SealIcon className="h-6 w-6" strokeWidth={1.75} aria-hidden />
          </div>

          <div className="w-full min-w-0 space-y-2 text-start">
            <p className="font-pitch-mono text-[10px] uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">
              {status}
            </p>
            <h1
              dir="auto"
              className="font-pitch-display text-2xl font-semibold tracking-tight text-slate-900 wrap-break-word [overflow-wrap:anywhere] sm:text-[1.75rem] dark:text-slate-50"
            >
              {title}
            </h1>
            <p
              dir="auto"
              className="w-full min-w-0 max-w-full whitespace-pre-wrap text-sm leading-relaxed text-slate-600 break-words [overflow-wrap:break-word] hyphens-none dark:text-slate-300"
            >
              {description}
            </p>
          </div>

          <div className="w-full min-w-0 rounded-2xl border border-slate-200/80 bg-slate-50 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-950/50">
            <p className="font-pitch-mono text-[10px] uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">
              {helperLabel}
            </p>
            <p
              dir="auto"
              className="mt-1.5 w-full min-w-0 whitespace-normal text-sm leading-relaxed text-slate-700 break-words [overflow-wrap:break-word] hyphens-none dark:text-slate-200"
            >
              {helperText}
            </p>
          </div>

          {actions.length > 0 ? (
            <div className="flex flex-wrap gap-2">{actions}</div>
          ) : null}

          {details.length > 0 ? (
            <p
              dir="ltr"
              className="break-all font-pitch-mono text-[11px] leading-relaxed text-slate-400 dark:text-slate-500"
            >
              {details.join(' · ')}
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
