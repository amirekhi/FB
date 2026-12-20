// Code Badge Component
// Minimal badge for displaying code values

import React from 'react';
import { cn } from '../../../shared/utils';
import { CopyContent } from './CopyContent';
import { renderHighlightedText } from '../../../shared/utils/highlighter';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

export interface CodeBadgeProps {
  code: string | number;
  className?: string;
  highlightQuery?: string; // Optional search query for highlighting matches
  /** When false, hides the copy control. Defaults to true. */
  showCopy?: boolean;
}

export const CodeBadge: React.FC<CodeBadgeProps> = ({
  code,
  className,
  highlightQuery,
  showCopy = true,
}) => {
  if (!code && code !== 0) return null;

  const codeString = String(code);
  const highlightedCode = highlightQuery 
    ? renderHighlightedText(codeString, highlightQuery, 'bg-yellow-300 text-slate-900 rounded px-0.5')
    : codeString;

  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            className={cn(
              'inline-flex max-w-full min-w-0 items-center gap-1 rounded-xl border px-2 py-px text-[11px] font-mono font-bold leading-snug',
              'bg-cyan-50 text-cyan-700 border-cyan-200/80',
              'dark:bg-cyan-950/70 dark:text-cyan-100 dark:border-cyan-500/50',
              'hover:border-cyan-300 dark:hover:border-cyan-400',
              // Prefer wrapping inside the parent (picker cards / table cells) over overflowing neighbors.
              // Allow selecting/copying codes even when the badge sits inside a chip link.
              'select-text whitespace-normal break-words',
              className
            )}
            onMouseDown={(event) => {
              // Keep drag-select working inside picker chip <a> wrappers.
              event.stopPropagation();
            }}
            onClick={(event) => {
              event.stopPropagation();
              event.preventDefault();
            }}
          >
            <span dir="ltr" className="min-w-0 [unicode-bidi:isolate] break-words">
              {highlightedCode}
            </span>
            {showCopy && (
              <CopyContent content={code} className="h-3.5 w-3.5 shrink-0 opacity-70" />
            )}
          </span>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-sm font-mono text-xs">
          <span>{codeString}</span>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

CodeBadge.displayName = 'CodeBadge';
