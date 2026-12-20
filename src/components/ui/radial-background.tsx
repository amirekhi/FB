import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';

/** Full-bleed survey / page backdrop (apply on `motion.main`, not a small inner card). */
export const radialBackgroundClassName = [
  'bg-no-repeat bg-cover',
  'bg-zinc-50',
  'bg-[radial-gradient(ellipse_90%_32%_at_50%_0%,#e4e4e7_0%,#fafafa_52%,transparent_100%)]',
  'dark:bg-zinc-950',
  'dark:bg-[radial-gradient(ellipse_90%_32%_at_50%_100%,#27272a_0%,#09090b_48%,transparent_100%)]',
].join(' ');

export type RadialBackgroundProps = {
  className?: string;
};

/**
 * Default violet radial backdrop for light and dark themes.
 * Prefer applying `radialBackgroundClassName` on a full-height parent instead of this
 * component when possible — avoids z-index flicker behind the app shell.
 */
export function RadialBackground({ className }: RadialBackgroundProps) {
  return (
    <div
      aria-hidden
      className={cn('pointer-events-none absolute inset-0 z-0', radialBackgroundClassName, className)}
    />
  );
}

export const surveyPageShellClassName =
  'relative isolate flex w-full min-h-0 flex-1 flex-col items-center justify-center p-4 sm:p-6';

export function surveyImageBackgroundStyle(url: string): CSSProperties {
  return {
    backgroundImage: `linear-gradient(rgba(9,9,11,0.78), rgba(9,9,11,0.78)), url(${url})`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundAttachment: 'fixed',
  };
}
