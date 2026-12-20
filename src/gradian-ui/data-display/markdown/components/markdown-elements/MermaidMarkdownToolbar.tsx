'use client';

import React from 'react';
import { Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CopyContent } from '@/gradian-ui/form-builder/form-elements/components/CopyContent';
import { cn } from '@/gradian-ui/shared/utils';

export interface MermaidMarkdownToolbarProps {
  source: string;
  className?: string;
  children?: React.ReactNode;
  onMaximize?: () => void;
}

/** Shared markdown mermaid header: label + actions + maximize + copy source. */
export function MermaidMarkdownToolbar({
  source,
  className,
  children,
  onMaximize,
}: MermaidMarkdownToolbarProps) {
  return (
    <div
      className={cn(
        'no-print flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800',
        className,
      )}
      dir="ltr"
    >
      <span className="text-xs font-medium text-slate-900 dark:text-slate-100">Mermaid</span>
      <div className="flex items-center gap-2">
        {children}
        {onMaximize && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onMaximize}
            className="h-7 w-7 p-0"
            title="Maximize"
            aria-label="Maximize diagram"
          >
            <Maximize2 className="h-4 w-4" />
          </Button>
        )}
        <CopyContent content={source} />
      </div>
    </div>
  );
}
