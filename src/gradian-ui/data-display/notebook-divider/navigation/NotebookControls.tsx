'use client';

import {
  ChevronLeft,
  ChevronRight,
  FolderTree,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/gradian-ui/shared/utils';

interface NotebookControlsProps {
  onPrev?: () => void;
  onNext?: () => void;
  onBackCategory?: () => void;
  showCategories?: boolean;
  /** Icon-only Category on narrow toolbars. */
  compact?: boolean;
  className?: string;
}

export function NotebookControls({
  onPrev,
  onNext,
  onBackCategory,
  showCategories = true,
  compact = false,
  className,
}: NotebookControlsProps) {
  const showNav = Boolean(onPrev || onNext);
  const showCategory = Boolean(showCategories && onBackCategory);

  if (!showCategory && !showNav) return null;

  return (
    <TooltipProvider delayDuration={200}>
      <div
        className={cn(
          'flex shrink-0 items-center gap-1',
          className,
        )}
      >
        {showCategory ? (
          <div className="inline-flex items-center gap-0.5 rounded-full border border-border/40 bg-transparent p-0.5">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onBackCategory}
                  aria-label="Category"
                  className={cn(
                    'h-8 rounded-full text-xs font-medium text-muted-foreground hover:bg-teal-50/80 hover:text-teal-800 dark:hover:bg-teal-950/40 dark:hover:text-teal-200',
                    compact ? 'w-8 px-0' : 'gap-1.5 px-3',
                  )}
                >
                  <FolderTree className="h-3.5 w-3.5 opacity-80" />
                  {!compact ? 'Category' : null}
                </Button>
              </TooltipTrigger>
              {compact ? <TooltipContent>Category</TooltipContent> : null}
            </Tooltip>
          </div>
        ) : null}

        {showNav ? (
          <div className="inline-flex items-center gap-0.5 rounded-full border border-border/40 bg-transparent p-0.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onPrev}
              disabled={!onPrev}
              className="h-8 gap-1 rounded-full px-2.5 text-xs font-medium text-muted-foreground hover:bg-teal-50/80 hover:text-teal-800 disabled:opacity-35 dark:hover:bg-teal-950/40 dark:hover:text-teal-200"
              aria-label="Previous"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              {!compact ? 'Prev' : null}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onNext}
              disabled={!onNext}
              className="h-8 gap-1 rounded-full px-2.5 text-xs font-medium text-muted-foreground hover:bg-teal-50/80 hover:text-teal-800 disabled:opacity-35 dark:hover:bg-teal-950/40 dark:hover:text-teal-200"
              aria-label="Next"
            >
              {!compact ? 'Next' : null}
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        ) : null}
      </div>
    </TooltipProvider>
  );
}
