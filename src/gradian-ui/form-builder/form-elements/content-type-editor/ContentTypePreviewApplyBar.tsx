'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { useFormContext } from '@/gradian-ui/form-builder/components/FormLifecycleManager';
import type { FormData } from '@/gradian-ui/schema-manager/types/form-schema';
import { cn } from '@/gradian-ui/shared/utils';

export interface ContentTypePreviewApplyBarProps {
  /** When set without `applyDisabled` / `rulesInsightDisabled`, disables both actions (legacy). */
  disabled?: boolean;
  /** When true, the Apply button is not rendered (read-only previews). */
  hideApplyButton?: boolean;
  /** Overrides `disabled` for the Apply button only. */
  applyDisabled?: boolean;
  /** Overrides `disabled` for the Rules insight button only. */
  rulesInsightDisabled?: boolean;
  applyLabel: string;
  rulesInsightLabel?: string;
  hint?: string;
  onApply: (getValues: () => FormData) => void;
  onOpenRulesInsight?: () => void;
}

export function ContentTypePreviewApplyBar({
  disabled,
  hideApplyButton,
  applyDisabled,
  rulesInsightDisabled,
  applyLabel,
  rulesInsightLabel,
  hint,
  onApply,
  onOpenRulesInsight,
}: ContentTypePreviewApplyBarProps) {
  const { actions } = useFormContext();
  const legacyDisabled = Boolean(disabled);
  const applyBtnDisabled = applyDisabled ?? legacyDisabled;
  const insightBtnDisabled = rulesInsightDisabled ?? legacyDisabled;

  return (
    <div
      className={cn(
        'sticky top-0 z-20 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between',
        'pb-3 mb-4 border-b border-slate-200 dark:border-slate-700 shrink-0',
        'bg-white/95 dark:bg-slate-900/95 backdrop-blur supports-backdrop-filter:bg-white/85 supports-backdrop-filter:dark:bg-slate-900/85',
      )}
    >
      {hint ? (
        <p className="text-xs text-slate-600 dark:text-slate-400 max-w-prose">{hint}</p>
      ) : (
        <span />
      )}
      <div className="flex items-center gap-2 self-end sm:self-auto">
        {onOpenRulesInsight ? (
          <Button
            type="button"
            variant="secondary"
            disabled={insightBtnDisabled}
            className="shrink-0"
            onClick={onOpenRulesInsight}
          >
            {rulesInsightLabel || 'Rules insight'}
          </Button>
        ) : null}
        {hideApplyButton ? null : (
          <Button
            type="button"
            disabled={applyBtnDisabled}
            className="shrink-0"
            onClick={() => {
              const getValues = () => (actions.getValues ? actions.getValues() : {});
              onApply(getValues);
            }}
          >
            {applyLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
