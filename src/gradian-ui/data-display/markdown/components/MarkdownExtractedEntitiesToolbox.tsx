'use client';

import React from 'react';
import { ListTree, Loader2, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TagInput } from '@/gradian-ui/form-builder/form-elements/components/TagInput';
import { Slider } from '@/gradian-ui/form-builder/form-elements/components/Slider';
import { cn } from '@/lib/utils';

import { DEFAULT_ENTITY_THRESHOLD } from '../types/entities';

export interface MarkdownExtractedEntitiesToolboxProps {
  entityLabels?: string[];
  onEntityLabelsChange?: (labels: string[]) => void;
  entityThreshold?: number;
  onEntityThresholdChange?: (threshold: number) => void;
  onExtractClick?: () => void;
  onStopExtract?: () => void;
  isExtracting?: boolean;
  hasContent?: boolean;
  className?: string;
}

const ENTITY_LABELS_CONFIG = {
  name: 'entity-labels',
  label: 'Entity types',
} as const;

const ENTITY_THRESHOLD_CONFIG = {
  name: 'gliner-threshold',
  label: 'Threshold',
} as const;

export function MarkdownExtractedEntitiesToolbox({
  entityLabels = [],
  onEntityLabelsChange,
  entityThreshold = DEFAULT_ENTITY_THRESHOLD,
  onEntityThresholdChange,
  onExtractClick,
  onStopExtract,
  isExtracting = false,
  hasContent = false,
  className,
}: MarkdownExtractedEntitiesToolboxProps) {
  if (!hasContent || !onEntityLabelsChange) {
    return null;
  }

  return (
    <div
      className={cn(
        'mb-4 rounded-xl border border-slate-200/80 bg-slate-50/90 p-3 shadow-sm backdrop-blur-sm',
        'dark:border-slate-700/80 dark:bg-slate-900/50',
        'sm:p-4',
        className,
      )}
    >
      <div className="flex flex-row flex-wrap items-end gap-x-3 gap-y-3">
        <div className="min-w-0 w-full flex-[1_1_14rem] sm:min-w-[12rem] sm:flex-[1_1_18rem]">
          <TagInput
            config={ENTITY_LABELS_CONFIG}
            value={entityLabels}
            onChange={onEntityLabelsChange}
            placeholder="Add type, Enter"
            disabled={isExtracting}
          />
        </div>

        {onEntityThresholdChange && (
          <div
            className={cn(
              'w-full shrink-0 sm:w-32 md:w-36',
              'min-w-[8.5rem] max-w-[11rem] sm:max-w-none',
              '[&>div>div:first-child]:mb-1',
              '[&_label]:text-xs [&_label]:font-medium [&_label]:text-slate-600 dark:[&_label]:text-slate-400',
              '[&_.pt-8]:pt-6',
              '[&_span[aria-hidden]]:text-[11px] [&_span[aria-hidden]]:px-1.5 [&_span[aria-hidden]]:py-px',
            )}
          >
            <Slider
              config={ENTITY_THRESHOLD_CONFIG}
              value={entityThreshold}
              onChange={(v) =>
                onEntityThresholdChange(typeof v === 'number' ? v : entityThreshold)
              }
              min={0}
              max={1}
              step={0.05}
              disabled={isExtracting}
            />
          </div>
        )}

        {onExtractClick && (
          <div className="flex shrink-0 items-center gap-1.5 self-end">
            {isExtracting ? (
              <>
                <Button
                  type="button"
                  size="default"
                  variant="default"
                  disabled
                  className="h-10 shrink-0 gap-2 bg-violet-600 px-4 text-white shadow-sm"
                >
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
                  <span className="sr-only sm:not-sr-only sm:inline">Extracting…</span>
                </Button>
                {onStopExtract && (
                  <Button
                    type="button"
                    onClick={onStopExtract}
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 shrink-0 shadow-sm"
                    title="Stop extraction"
                    aria-label="Stop extraction"
                  >
                    <Square
                      className="h-4 w-4 fill-slate-600 text-slate-600 dark:fill-slate-400 dark:text-slate-400"
                      aria-hidden
                    />
                  </Button>
                )}
              </>
            ) : (
              <Button
                type="button"
                size="default"
                variant="default"
                disabled={entityLabels.length === 0}
                onClick={onExtractClick}
                className="h-10 shrink-0 gap-2 bg-violet-600 px-4 text-white shadow-sm hover:bg-violet-700"
              >
                <ListTree className="h-4 w-4 shrink-0" />
                Extract
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

MarkdownExtractedEntitiesToolbox.displayName = 'MarkdownExtractedEntitiesToolbox';
