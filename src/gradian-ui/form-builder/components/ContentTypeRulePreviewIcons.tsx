'use client';

import React from 'react';
import { Asterisk, EyeOff, Lock, Pencil } from 'lucide-react';
import { cn } from '@/gradian-ui/shared/utils';
import type { ContentTypeRuleType } from '@/gradian-ui/schema-manager/types/form-schema';

export type ContentTypeRulePreviewIconsProps = {
  ruleType: ContentTypeRuleType;
  /** From the content-type rule row (`required === true`); shown in builder preview chrome only. */
  showRuleRequiredAsterisk?: boolean;
  className?: string;
};

/** Amber icons for content-type editor preview (wizard / section / field dashed chrome). */
export function ContentTypeRulePreviewIcons({
  ruleType,
  showRuleRequiredAsterisk,
  className,
}: ContentTypeRulePreviewIconsProps) {
  const iconClass = 'h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400';
  return (
    <span className={cn('inline-flex items-center gap-0.5 shrink-0', className)} aria-hidden>
      {ruleType === 'hidden' ? (
        <span className="inline-flex" title="Hidden">
          <EyeOff className={iconClass} />
        </span>
      ) : ruleType === 'read-only' ? (
        <span className="inline-flex" title="Read-only">
          <Lock className={iconClass} />
        </span>
      ) : (
        <span className="inline-flex" title="Editable">
          <Pencil className={iconClass} />
        </span>
      )}
      {showRuleRequiredAsterisk ? (
        <span className="inline-flex" title="Required">
          <Asterisk className={cn(iconClass, 'opacity-95')} strokeWidth={2.8} />
        </span>
      ) : null}
    </span>
  );
}
