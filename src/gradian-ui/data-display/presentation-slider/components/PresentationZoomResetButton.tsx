'use client';

import React from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function PresentationZoomResetButton({
  onReset,
  className,
}: {
  onReset: () => void;
  className?: string;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={onReset}
      className={cn(
        'absolute top-2 end-2 z-30 h-8 w-8 rounded-full',
        'border border-white/20 bg-black/15 text-white/90 backdrop-blur-sm',
        'hover:bg-white/15 hover:text-white',
        'shadow-none',
        className,
      )}
      title="Reset zoom and pan"
      aria-label="Reset zoom and pan"
    >
      <RotateCcw className="h-4 w-4" />
    </Button>
  );
}
