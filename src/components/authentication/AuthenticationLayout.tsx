'use client';

import { ReactNode } from 'react';
import { ModeToggle } from '@/gradian-ui/layout/mode-toggle';
import { AuthMobileHeroBackground } from './AuthMobileHeroBackground';
import { AuthenticationHeroSection } from './AuthenticationHeroSection';

interface AuthenticationLayoutProps {
  children: ReactNode;
  heroImageSrc?: string;
  showTestimonials?: boolean;
  showModeToggle?: boolean;
  neonOrbsTitle?: string;
  neonOrbsSubtitle?: string;
}

export function AuthenticationLayout({
  children,
  heroImageSrc,
  showTestimonials = true,
  showModeToggle = true,
  neonOrbsTitle,
  neonOrbsSubtitle,
}: AuthenticationLayoutProps) {
  return (
    <div className="relative flex h-dvh min-h-dvh flex-col overflow-hidden font-estedad md:flex-row">
      <AuthMobileHeroBackground />
      <main className="relative z-10 flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-4 py-6 hide-scrollbar sm:p-6 md:p-8">
        {showModeToggle && (
          <div className="absolute top-4 right-4 z-10 sm:top-6 sm:right-6 md:top-8 md:right-8">
            <ModeToggle />
          </div>
        )}
        <div className="relative z-10 flex w-full items-center justify-center">
          {children}
        </div>
      </main>
      <AuthenticationHeroSection
        heroImageSrc={heroImageSrc}
        showTestimonials={showTestimonials}
        neonOrbsTitle={neonOrbsTitle}
        neonOrbsSubtitle={neonOrbsSubtitle}
      />
    </div>
  );
}
