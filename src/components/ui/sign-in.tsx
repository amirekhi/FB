'use client';

import React, { useRef, useState } from 'react';
import { Eye, EyeOff, Loader2, LockIcon, UserIcon } from 'lucide-react';
import { AuthenticationLayout } from '@/components/authentication/AuthenticationLayout';
import { GlassInputWrapper } from '@/components/authentication/GlassInputWrapper';
import { AuthLanguageSwitcher } from '@/components/authentication/AuthLanguageSwitcher';
import { useSignUpAllowed } from '@/domains/auth/hooks/useSignUpAllowed';
import { Badge } from '@/components/ui/badge';
import { ModeToggle } from '@/gradian-ui/layout/mode-toggle';
import { useLanguageStore } from '@/stores/language.store';
import { AUTH_PAGE_KEYS, getAuthPageT } from '@/gradian-ui/shared/utils/auth-page-i18n';
import { isRTL } from '@/gradian-ui/shared/utils/language-utils';
import { APP_VERSION } from '@/gradian-ui/shared/constants/app-version';
import { cn } from '@/lib/utils';

export { SignInPageSkeleton } from '@/components/ui/sign-in-skeleton';

interface SignInPageProps {
  title?: React.ReactNode;
  description?: React.ReactNode;
  heroImageSrc?: string;
  showTestimonials?: boolean;
  neonOrbsTitle?: string;
  neonOrbsSubtitle?: string;
  onSignIn?: (event: React.FormEvent<HTMLFormElement>) => void;
  onCreateAccount?: () => void;
  error?: string | null;
  statusCode?: number | null;
  isLoading?: boolean;
  /** When false, hides "New to our platform? Create Account". Defaults to true. */
  showCreateAccountLink?: boolean;
  /** When true, render only the form (no full-page layout). Use for embed/modal/popup. */
  embed?: boolean;
}

// --- MAIN COMPONENT ---

export const SignInPage: React.FC<SignInPageProps> = ({
  title,
  description,
  heroImageSrc,
  showTestimonials = true,
  neonOrbsTitle,
  neonOrbsSubtitle,
  onSignIn,
  onCreateAccount,
  error,
  statusCode,
  isLoading = false,
  showCreateAccountLink = true,
  embed = false,
}) => {
  const { signUpAllowed, signUpReady } = useSignUpAllowed(showCreateAccountLink);
  const language = useLanguageStore((s) => s.language);
  const rtl = isRTL(language ?? 'en');
  const labelAlignClass = rtl ? 'text-right' : 'text-left';
  const [showPassword, setShowPassword] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const t = (key: string) => getAuthPageT(key, language);

  const readCredentialsFromDom = () => ({
    email: emailRef.current?.value ?? '',
    password: passwordRef.current?.value ?? '',
  });

  // Do not gate the button on React-detected credentials: password managers often
  // paint autofill before onChange/hydration sync, which left Sign in looking
  // disabled while the page still downloaded chunks. Submit still validates DOM values.

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    // Always stop native submit first. Without this, a missing/late JS handler
    // lets the browser GET the form fields into the URL (?email=&password=).
    event.preventDefault();

    // Prefer DOM values so autofill works before React state catches up.
    const { email, password } = readCredentialsFromDom();
    if (isLoading || !email.trim() || !password.trim()) {
      return;
    }

    onSignIn?.(event);
  };

  const formInner = (
    <>
      <div className={embed ? 'w-full min-w-0 p-1 sm:p-0' : 'w-full max-w-md pt-14 sm:pt-10 md:pt-4'}>
        <div className={`flex flex-col ${embed ? 'gap-3 sm:gap-5' : 'gap-4 sm:gap-5'}`}>
          <h1
            className={
              embed
                ? 'animate-element animate-delay-100 text-lg font-semibold leading-normal whitespace-normal wrap-break-word sm:text-xl md:text-2xl'
                : 'animate-element animate-delay-100 overflow-visible font-semibold leading-tight tracking-tight whitespace-normal text-slate-900 sm:leading-normal dark:text-slate-50'
            }
            style={embed ? undefined : { fontSize: 'clamp(1.5rem, 4.5vw, 2.5rem)' }}
          >
            {title !== undefined && title !== null ? title : t(AUTH_PAGE_KEYS.AUTH_LOGIN_TITLE)}
          </h1>
          <p className={`animate-element animate-delay-200 leading-relaxed text-slate-500 dark:text-slate-400 ${embed ? 'text-xs sm:text-sm' : 'text-sm'}`}>
            {description !== undefined && description !== null ? description : t(AUTH_PAGE_KEYS.AUTH_LOGIN_DESCRIPTION)}
          </p>

          <form
            method="post"
            action="#"
            autoComplete="on"
            className={embed ? 'space-y-3 sm:space-y-5' : 'space-y-3 sm:space-y-4 md:space-y-5'}
            dir={rtl ? 'rtl' : 'ltr'}
            onSubmit={handleFormSubmit}
          >
            <div className="animate-element animate-delay-300 flex flex-col gap-2">
              <label
                className={cn(
                  'hidden md:block text-sm font-medium text-muted-foreground leading-normal pb-0.5',
                  labelAlignClass,
                )}
              >
                {t(AUTH_PAGE_KEYS.AUTH_LABEL_EMAIL_OR_USERNAME)}
              </label>
              <GlassInputWrapper dir="ltr">
                <UserIcon
                  className="pointer-events-none absolute start-3.5 top-1/2 z-10 h-5 w-5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <input
                  ref={emailRef}
                  name="email"
                  type="text"
                  autoComplete="username"
                  dir="ltr"
                  placeholder={t(AUTH_PAGE_KEYS.AUTH_PLACEHOLDER_EMAIL_OR_USERNAME)}
                  className="w-full min-w-0 rounded-full bg-transparent py-3.5 pe-4 ps-11 text-left text-sm tracking-tight text-slate-900 placeholder:text-slate-400 focus:outline-none sm:py-4 dark:text-slate-100 dark:placeholder:text-slate-500"
                  defaultValue=""
                  required
                />
              </GlassInputWrapper>
            </div>

            <div className="animate-element animate-delay-400 flex flex-col gap-2">
              <label
                className={cn(
                  'hidden md:block text-sm font-medium text-muted-foreground leading-normal pb-0.5',
                  labelAlignClass,
                )}
              >
                {t(AUTH_PAGE_KEYS.AUTH_LABEL_PASSWORD)}
              </label>
              <GlassInputWrapper dir="ltr">
                <LockIcon
                  className="pointer-events-none absolute start-3.5 top-1/2 z-10 h-5 w-5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <input
                  ref={passwordRef}
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  dir="ltr"
                  placeholder={t(AUTH_PAGE_KEYS.AUTH_PLACEHOLDER_PASSWORD)}
                  className="w-full min-w-0 rounded-full bg-transparent py-3.5 pe-12 ps-11 text-left text-sm tracking-tight text-slate-900 placeholder:text-slate-400 focus:outline-none sm:py-4 dark:text-slate-100 dark:placeholder:text-slate-500"
                  defaultValue=""
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={
                    showPassword
                      ? t(AUTH_PAGE_KEYS.AUTH_ARIA_HIDE_PASSWORD)
                      : t(AUTH_PAGE_KEYS.AUTH_ARIA_SHOW_PASSWORD)
                  }
                  className="absolute inset-y-0 end-1.5 z-10 flex min-h-11 min-w-11 items-center justify-center rounded-full"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5 text-muted-foreground transition-colors hover:text-foreground" />
                  ) : (
                    <Eye className="h-5 w-5 text-muted-foreground transition-colors hover:text-foreground" />
                  )}
                </button>
              </GlassInputWrapper>
            </div>

            {/* No entrance delay — theme + language must paint with first form frame. */}
            <div className="flex items-center justify-between gap-3 text-sm">
              <div className="flex items-center">
                <ModeToggle />
              </div>
              <div className="w-[168px] shrink-0">
                <AuthLanguageSwitcher />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              dir={rtl ? 'rtl' : 'ltr'}
              className={cn(
                'animate-element animate-delay-600 w-full cursor-pointer rounded-full py-3.5 sm:py-4',
                'text-sm font-semibold tracking-tight',
                'bg-slate-900 text-white shadow-none',
                'hover:bg-slate-800',
                'active:scale-[0.985]',
                'dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#fafafa]',
                'dark:focus-visible:ring-white/25 dark:focus-visible:ring-offset-[#121214]',
                'transition-all duration-200 ease-out',
                'disabled:pointer-events-none disabled:cursor-not-allowed',
                'disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none',
                'dark:disabled:bg-white/[0.08] dark:disabled:text-slate-500',
              )}
            >
              {isLoading ? (
                <span className="inline-flex items-center justify-center gap-2 text-sm">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                  {t(AUTH_PAGE_KEYS.AUTH_BUTTON_SIGNING_IN)}
                </span>
              ) : (
                t(AUTH_PAGE_KEYS.AUTH_BUTTON_SIGN_IN)
              )}
            </button>

            <p className="text-xs text-slate-500 dark:text-slate-400 text-center">v{APP_VERSION}</p>

            {error && (
              <div className="rounded-2xl border border-red-500/50 bg-red-500/10 dark:bg-red-500/5 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-red-600 dark:text-red-400 flex-1">{error}</p>
                  {statusCode != null && (
                    <Badge variant="destructive" className="shrink-0">
                      {statusCode}
                    </Badge>
                  )}
                </div>
              </div>
            )}
          </form>

          {showCreateAccountLink && signUpReady && signUpAllowed && (
            <p className={`animate-element animate-delay-700 text-center text-muted-foreground ${embed ? 'text-xs sm:text-sm' : 'text-sm'}`}>
              {t(AUTH_PAGE_KEYS.AUTH_NEW_TO_PLATFORM)}{' '}
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  onCreateAccount?.();
                }}
                className="font-medium text-violet-700 transition-colors hover:underline dark:text-violet-300"
              >
                {t(AUTH_PAGE_KEYS.AUTH_LINK_CREATE_ACCOUNT)}
              </a>
            </p>
          )}
        </div>
      </div>
    </>
  );

  if (embed) {
    return formInner;
  }

  return (
    <AuthenticationLayout
      heroImageSrc={heroImageSrc}
      showTestimonials={showTestimonials}
      neonOrbsTitle={neonOrbsTitle}
      neonOrbsSubtitle={neonOrbsSubtitle}
      showModeToggle={false}
    >
      {formInner}
    </AuthenticationLayout>
  );
};

