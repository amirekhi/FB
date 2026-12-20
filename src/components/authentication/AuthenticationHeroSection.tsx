'use client';

import { NeonOrbs } from '@/components/ui/neon-orbs';
import { TestimonialsSection } from './TestimonialsSection';
import { SAMPLE_TESTIMONIALS } from './testimonials-data';

interface AuthenticationHeroSectionProps {
  heroImageSrc?: string;
  showTestimonials?: boolean;
  neonOrbsTitle?: string;
  neonOrbsSubtitle?: string;
}

export function AuthenticationHeroSection({
  heroImageSrc,
  showTestimonials = true,
  neonOrbsTitle,
  neonOrbsSubtitle,
}: AuthenticationHeroSectionProps) {
  return (
    <section className="relative z-10 hidden flex-1 overflow-hidden p-4 md:block">
      {heroImageSrc ? (
        <>
          <div
            className="animate-slide-right animate-delay-300 absolute inset-4 rounded-[2.5rem] border border-slate-200/50 bg-cover bg-center dark:border-violet-300/50"
            style={{ backgroundImage: `url(${heroImageSrc})` }}
          />
          {showTestimonials && <TestimonialsSection testimonials={SAMPLE_TESTIMONIALS} />}
        </>
      ) : (
        <>
          <NeonOrbs title={neonOrbsTitle} subtitle={neonOrbsSubtitle} />
          {showTestimonials && <TestimonialsSection testimonials={SAMPLE_TESTIMONIALS} />}
        </>
      )}
    </section>
  );
}
