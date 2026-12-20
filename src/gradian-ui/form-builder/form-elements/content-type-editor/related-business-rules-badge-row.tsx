'use client';

import { Badge } from '@/gradian-ui/form-builder/form-elements';
import { cn } from '@/gradian-ui/shared/utils';

/** Visible characters before ellipsis (full label stays on `title` / `aria-label`). */
const BADGE_LABEL_MAX_CHARS = 56;

export type RelatedBusinessRulesBadgeRowProps = {
  heading: string;
  ruleIds: string[] | undefined;
  ruleLabels: Record<string, string>;
  graphOpenLabel: string;
  onOpenGraph: (ruleId: string) => void;
  disabled: boolean;
  containerClassName: string;
};

export function RelatedBusinessRulesBadgeRow({
  heading,
  ruleIds,
  ruleLabels,
  graphOpenLabel,
  onOpenGraph,
  disabled,
  containerClassName,
}: RelatedBusinessRulesBadgeRowProps) {
  const ids = [...new Set((ruleIds ?? []).map((id) => String(id).trim()).filter(Boolean))];
  if (ids.length === 0) return null;

  return (
    <div className={cn('shrink-0', containerClassName)}>
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{heading}</p>
      <div className="flex flex-wrap gap-1.5" role="list">
        {ids.map((id) => {
          const label = ruleLabels[id] || id;
          return (
            <button
              key={id}
              type="button"
              role="listitem"
              disabled={disabled}
              className={cn(
                'rounded-md outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900',
                disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
              )}
              title={`${graphOpenLabel}: ${label}`}
              aria-label={`${graphOpenLabel}: ${label}`}
              onClick={() => onOpenGraph(id)}
            >
              <Badge
                size="sm"
                color="violet"
                className={cn(
                  disabled ? '' : 'cursor-pointer',
                  'max-w-[min(22rem,92vw)] whitespace-normal wrap-break-word text-start leading-snug inline-flex! items-start!',
                )}
              >
                {label.length > BADGE_LABEL_MAX_CHARS ? `${label.slice(0, BADGE_LABEL_MAX_CHARS)}…` : label}
              </Badge>
            </button>
          );
        })}
      </div>
    </div>
  );
}
