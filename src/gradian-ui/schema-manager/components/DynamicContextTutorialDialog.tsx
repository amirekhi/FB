'use client';

import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, Copy, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/gradian-ui/shared/utils';
import {
  DYNAMIC_CONTEXT_TUTORIAL_CATEGORIES,
  describeComponentForTutorial,
  getInitialTutorialCategoryId,
  getRecommendedTutorialCategoryIds,
  type DynamicTutorialCategoryId,
  type DynamicTutorialSample,
  type DynamicTutorialUsage,
} from '../utils/dynamic-context-tutorial';

export interface DynamicContextTutorialDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Current field component — used to recommend tabs and samples */
  component?: string;
  /** When set, sample rows show “Use” to insert into the default-value template */
  onInsertTemplate?: (template: string) => void;
}

const USAGE_LABELS: Record<DynamicTutorialUsage, string> = {
  defaultValue: 'Default value',
  sourceUrl: 'Source URL',
  queryParams: 'Query params',
  moreInfo: 'More info URL',
  excludeIds: 'Exclude IDs',
  any: 'Anywhere',
};

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '0';
    textArea.style.top = '0';
    textArea.style.opacity = '0';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textArea);
    return ok;
  } catch {
    return false;
  }
}

function SampleRow({
  sample,
  onInsert,
}: {
  sample: DynamicTutorialSample;
  onInsert?: (template: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyText(sample.template);
    if (ok) {
      setCopied(true);
      toast.success('Template copied');
      window.setTimeout(() => setCopied(false), 1600);
    } else {
      toast.error('Could not copy');
    }
  };

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white/90 p-3 shadow-sm dark:border-slate-700 dark:bg-slate-950/50">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <code className="rounded-md bg-slate-100 px-2 py-1 text-[12px] font-medium text-violet-800 dark:bg-slate-800 dark:text-violet-200">
          {sample.template}
        </code>
        <div className="flex shrink-0 gap-1.5">
          <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5" onClick={handleCopy}>
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </Button>
          {onInsert ? (
            <Button
              type="button"
              size="sm"
              className="h-8 gap-1.5"
              onClick={() => onInsert(sample.template)}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Use
            </Button>
          ) : null}
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{sample.description}</p>
      <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="font-medium text-slate-600 dark:text-slate-300">Example result:</span>{' '}
        <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">{sample.resultExample}</code>
      </p>
    </div>
  );
}

export function DynamicContextTutorialDialog({
  open,
  onOpenChange,
  component,
  onInsertTemplate,
}: DynamicContextTutorialDialogProps) {
  const recommendedIds = useMemo(
    () => getRecommendedTutorialCategoryIds(component),
    [component],
  );
  const [activeTab, setActiveTab] = useState<DynamicTutorialCategoryId>(() =>
    getInitialTutorialCategoryId(component),
  );

  useEffect(() => {
    if (open) {
      setActiveTab(getInitialTutorialCategoryId(component));
    }
  }, [open, component]);

  const componentBlurb = describeComponentForTutorial(component);

  const handleInsert = (template: string) => {
    onInsertTemplate?.(template);
    onOpenChange(false);
    toast.success('Template applied to default value');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        elevated
        elevatedStack={4}
        className="flex max-h-[90vh] w-[min(960px,96vw)] max-w-[960px] flex-col gap-0 overflow-hidden p-0"
      >
        <DialogHeader className="border-b border-slate-200/80 px-5 py-4 dark:border-slate-700">
          <DialogTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-4 w-4 text-violet-600 dark:text-violet-300" />
            Dynamic template tutorial
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Placeholders like <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">{'{{context.path}}'}</code>{' '}
            resolve at runtime for defaults, URLs, and query params. Viewing guidance for{' '}
            <span className="font-medium text-slate-800 dark:text-slate-200">{componentBlurb}</span>
            {recommendedIds.length > 0 ? (
              <>
                {' '}
                — start with{' '}
                {recommendedIds.map((id, index) => {
                  const title =
                    DYNAMIC_CONTEXT_TUTORIAL_CATEGORIES.find((c) => c.id === id)?.title ?? id;
                  return (
                    <span key={id}>
                      {index > 0 ? ', ' : ''}
                      <Badge
                        variant="secondary"
                        className="ms-0.5 align-middle text-[10px] font-normal"
                      >
                        {title}
                      </Badge>
                    </span>
                  );
                })}
                .
              </>
            ) : (
              '.'
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-hidden px-5 py-4">
          <Tabs
            value={activeTab}
            onValueChange={(value) => setActiveTab(value as DynamicTutorialCategoryId)}
            className="flex h-full min-h-0 flex-col gap-3"
          >
            <div className="overflow-x-auto pb-1">
              <TabsList className="h-auto min-h-10 w-max flex-wrap justify-start">
                {DYNAMIC_CONTEXT_TUTORIAL_CATEGORIES.map((category) => {
                  const isRecommended = recommendedIds.includes(category.id);
                  return (
                    <TabsTrigger
                      key={category.id}
                      value={category.id}
                      className={cn(
                        'rounded-full px-3 text-xs',
                        isRecommended &&
                          'data-[state=inactive]:bg-violet-50 data-[state=inactive]:text-violet-800 dark:data-[state=inactive]:bg-violet-950/40 dark:data-[state=inactive]:text-violet-200',
                      )}
                    >
                      {category.title}
                      {isRecommended ? (
                        <span className="ms-1 text-[10px] opacity-70">★</span>
                      ) : null}
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto pe-1">
              {DYNAMIC_CONTEXT_TUTORIAL_CATEGORIES.map((category) => (
                <TabsContent key={category.id} value={category.id} className="mt-0 space-y-3">
                  <div className="rounded-xl border border-slate-200/70 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-slate-900/40">
                    <p className="text-sm text-slate-800 dark:text-slate-100">{category.summary}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {category.usages.map((usage) => (
                        <Badge key={usage} variant="outline" className="text-[10px] font-normal">
                          {USAGE_LABELS[usage]}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {category.notes && category.notes.length > 0 ? (
                    <ul className="list-disc space-y-1 ps-5 text-xs text-slate-600 dark:text-slate-400">
                      {category.notes.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="space-y-2.5">
                    {category.samples.map((sample) => (
                      <SampleRow
                        key={`${category.id}:${sample.template}`}
                        sample={sample}
                        onInsert={onInsertTemplate ? handleInsert : undefined}
                      />
                    ))}
                  </div>
                </TabsContent>
              ))}
            </div>
          </Tabs>
        </div>

        <DialogFooter className="border-t border-slate-200/80 px-5 py-3 dark:border-slate-700">
          <p className="me-auto hidden text-[11px] text-slate-500 sm:block dark:text-slate-400">
            ★ tabs are recommended for the current field component
          </p>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
