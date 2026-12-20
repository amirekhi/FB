'use client';

import { AuthMobileHeroBackground } from '@/components/authentication/AuthMobileHeroBackground';
import { useLanguageDir } from '@/gradian-ui/shared/hooks/use-language-dir';
import { cn } from '@/lib/utils';


function SignInBone({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-md bg-slate-200/90 motion-reduce:animate-none dark:bg-slate-700/55',
        className,
      )}
    />
  );
}

/** Pill field shell matching GlassInputWrapper (icon + text). */
function SignInFieldBone({
  className,
  showTrailingIcon,
}: {
  className?: string;
  showTrailingIcon?: boolean;
}) {
  return (
    <div
      className={cn(
        'relative flex w-full items-center overflow-hidden rounded-full border border-slate-200/80',
        'bg-white/65 shadow-[0_1px_2px_rgba(15,23,42,0.04)] backdrop-blur-sm',
        'dark:border-white/[0.08] dark:bg-white/[0.055] dark:shadow-none',
        className,
      )}
    >
      <SignInBone className="absolute start-3.5 top-1/2 z-10 h-5 w-5 -translate-y-1/2 rounded-full" />
      <SignInBone className="h-3.5 w-full rounded-full opacity-0" />
      {showTrailingIcon ? (
        <SignInBone className="absolute end-3.5 top-1/2 z-10 h-5 w-5 -translate-y-1/2 rounded-full" />
      ) : null}
    </div>
  );
}

export interface SignInPageSkeletonProps {
  /** Mirrors SignInPage — login hides this; sign-up may show it. */
  showCreateAccountLink?: boolean;
  /**
   * Form-only shell for login-modal / embeds.
   * Must match SignInPage `embed` height — no full-viewport split layout.
   */
  embed?: boolean;
}

function SignInFormSkeleton({
  embed,
  showCreateAccountLink,
}: {
  embed: boolean;
  showCreateAccountLink: boolean;
}) {
  const fieldHeight = embed ? 'h-11 sm:h-12' : 'h-12 sm:h-14';

  return (
    <div
      className={cn(
        'flex flex-col',
        embed ? 'w-full min-w-0 gap-3 p-1 sm:gap-5 sm:p-0' : 'gap-4 sm:gap-5 md:gap-6',
      )}
    >
      {/* Title */}
      <SignInBone
        className={cn(
          'self-start rounded-lg',
          embed ? 'h-7 w-[min(100%,9rem)] sm:h-8' : 'h-9 w-[min(100%,11rem)] sm:h-10 md:h-12',
        )}
      />

      {/* Description */}
      <div className="flex flex-col gap-2">
        <SignInBone className={cn('w-full rounded-md', embed ? 'h-3.5' : 'h-4')} />
        <SignInBone
          className={cn('w-[88%] self-start rounded-md', embed ? 'h-3.5' : 'h-4')}
        />
      </div>

      <div className={cn(embed ? 'space-y-3 sm:space-y-5' : 'space-y-3 sm:space-y-4 md:space-y-5')}>
        {/* Email / username */}
        <div className="flex flex-col gap-2">
          <SignInBone className="hidden h-3.5 w-36 self-start rounded-md md:block" />
          <SignInFieldBone className={fieldHeight} />
        </div>

        {/* Password */}
        <div className="flex flex-col gap-2">
          <SignInBone className="hidden h-3.5 w-24 self-start rounded-md md:block" />
          <SignInFieldBone className={fieldHeight} showTrailingIcon />
        </div>

        {/* Mode toggle + language switcher */}
        <div className="flex items-center justify-between gap-3">
          <SignInBone className="h-9 w-9 shrink-0 rounded-full" />
          <div className="relative w-[168px] shrink-0">
            <SignInBone className="absolute start-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 rounded-full" />
            <SignInBone className="h-10 w-full rounded-full border border-slate-200/70 bg-white dark:border-white/10 dark:bg-white/[0.05]" />
          </div>
        </div>

        {/* Submit */}
        <SignInBone
          className={cn(
            'w-full rounded-full bg-slate-800/80 dark:bg-white/20',
            fieldHeight,
          )}
        />

        {/* Version */}
        <div className="flex justify-center pt-0.5">
          <SignInBone className="h-3 w-14 rounded-full" />
        </div>
      </div>

      {showCreateAccountLink ? (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <SignInBone className="h-4 w-36 rounded-md" />
          <SignInBone className="h-4 w-28 rounded-md" />
        </div>
      ) : null}
    </div>
  );
}

/**
 * Placeholder matching SignInPage.
 * Use `embed` for login-modal so the skeleton is form-height only (not h-dvh + testimonials).
 */
export function SignInPageSkeleton({
  showCreateAccountLink = false,
  embed = false,
}: SignInPageSkeletonProps) {
  const dir = useLanguageDir();

  if (embed) {
    return (
      <div
        className="w-full min-w-0 font-estedad"
        dir={dir}
        suppressHydrationWarning
        role="status"
        aria-busy="true"
        aria-label="Loading sign in"
      >
        <SignInFormSkeleton embed showCreateAccountLink={showCreateAccountLink} />
      </div>
    );
  }

  return (
    <div
      className="relative flex h-dvh min-h-dvh flex-col overflow-hidden font-estedad md:flex-row"
      dir={dir}
      suppressHydrationWarning
      role="status"
      aria-busy="true"
      aria-label="Loading sign in"
    >
      <AuthMobileHeroBackground />
      <main className="relative z-10 flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-4 py-6 hide-scrollbar sm:p-6 md:p-8">
        <div className="relative z-10 w-full max-w-md pt-14 sm:pt-10 md:pt-4">
          <SignInFormSkeleton embed={false} showCreateAccountLink={showCreateAccountLink} />
        </div>
      </main>

      <section
        className="relative z-10 hidden flex-1 overflow-hidden p-4 md:block"
        aria-hidden
      >
        <div className="absolute inset-4 overflow-hidden rounded-[2.5rem] border border-slate-200/70 bg-white/35 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.12)] backdrop-blur-xl dark:border-white/15 dark:bg-[#050a18]/45 dark:shadow-[0_8px_30px_-12px_rgba(0,0,0,0.45)]">
          <div className="absolute inset-0 bg-[radial-gradient(70%_55%_at_50%_40%,rgba(124,58,237,0.12)_0%,transparent_65%)] dark:bg-[radial-gradient(70%_55%_at_50%_40%,rgba(124,58,237,0.2)_0%,transparent_65%)]" />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-10">
            <SignInBone className="h-7 w-40 max-w-full rounded-full bg-white/50 dark:bg-slate-700/40" />
            <SignInBone className="h-3.5 w-56 max-w-full rounded-full bg-white/40 dark:bg-slate-700/30" />
            <SignInBone className="h-3.5 w-44 max-w-full rounded-full bg-white/35 dark:bg-slate-700/25" />
          </div>
        </div>
      </section>
    </div>
  );
}
