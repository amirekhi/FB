'use client';

import './streaming-dot-pulse.css';

import { useReducedMotion } from 'framer-motion';

import { cn } from '@/gradian-ui/shared/utils';
import { MayaAvatar } from '@/gradian-ui/shared/maya/MayaAvatar';

export interface StreamingDotPulseProps {
  className?: string;
  /** Accessible label for screen readers */
  label?: string;
  /** Show Maya (working) after the dots. Default true. */
  showMaya?: boolean;
}

/** Three-dot pulse + Maya for inline AI streaming indicators in markdown. */
export function StreamingDotPulse({
  className,
  label = 'Generating response',
  showMaya = true,
}: StreamingDotPulseProps) {
  const reduceMotion = useReducedMotion();

  return (
    <div
      dir="ltr"
      className={cn('gradian-streaming-dot-pulse-stage mx-2 not-prose', className)}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <span className="gradian-streaming-dot-pulse-dots" aria-hidden="true">
        <span className="gradian-streaming-dot" />
        <span className="gradian-streaming-dot" />
        <span className="gradian-streaming-dot" />
      </span>
      {showMaya ? (
        <MayaAvatar
          size="sm"
          state="working"
          muted
          allowOverhang={false}
          reducedMotion={Boolean(reduceMotion)}
          className="gradian-streaming-dot-pulse-maya shrink-0"
        />
      ) : null}
    </div>
  );
}
