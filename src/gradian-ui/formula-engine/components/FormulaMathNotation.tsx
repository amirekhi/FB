'use client';

import { cn } from '@/gradian-ui/shared/utils';

export interface FormulaMathNotationProps {
  katexHtml?: string | null;
  plainNotation?: string | null;
  /** Translated section title (defaults to English for callers that omit it). */
  title?: string;
  className?: string;
}

/** KaTeX / plain-text math block shown under "Mathematical Notation" in Formula Details. */
export function FormulaMathNotation({
  katexHtml,
  plainNotation,
  title = 'Mathematical Notation',
  className,
}: FormulaMathNotationProps) {
  if (!katexHtml && !plainNotation) return null;

  return (
    <div className={cn('min-w-0 max-w-full', className)}>
      <div className="mb-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </div>
      {katexHtml ? (
        <div
          dir="ltr"
          className="formula-details-math max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-900/50"
          dangerouslySetInnerHTML={{ __html: katexHtml }}
        />
      ) : (
        <code
          dir="ltr"
          className="formula-details-math block max-w-full min-w-0 whitespace-pre-wrap break-all [overflow-wrap:anywhere] rounded-lg border border-slate-200 bg-slate-100 p-2 text-[11px] leading-snug font-sans text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          {plainNotation}
        </code>
      )}
    </div>
  );
}
