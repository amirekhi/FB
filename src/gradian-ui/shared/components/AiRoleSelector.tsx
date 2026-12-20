'use client';

import { useMemo } from 'react';
import { PickerInput } from '@/gradian-ui/form-builder/form-elements/components/PickerInput';
import { Button } from '@/components/ui/button';
import type { AiRoleRecord } from '@/gradian-ui/ai/builder/types/ai-role';
import { aiRoleDisplayLabel } from '@/domains/chat/utils/ai-role.util';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { cn } from '@/lib/utils';

export const AI_ROLE_FILTER_NONE_ID = 'none';

export type AiRoleFilterValue = 'all' | typeof AI_ROLE_FILTER_NONE_ID | string;

type AiRoleSelectorProps = {
  lang: string;
  value: AiRoleFilterValue;
  onValueChange: (value: AiRoleFilterValue) => void;
  roles: AiRoleRecord[];
  placeholder?: string;
  noneLabel?: string;
  disabled?: boolean;
  className?: string;
};

type PickerSelection = {
  id?: string;
  label?: string | Array<Record<string, string>>;
  avatarUrl?: string;
};

/**
 * Nested PopupPicker filter for AI roles (`ai-roles` schema), not a Select.
 * Clear = all roles; explicit None chip = agents with no role.
 */
export function AiRoleSelector({
  lang,
  value,
  onValueChange,
  roles,
  placeholder,
  noneLabel,
  disabled = false,
  className,
}: AiRoleSelectorProps) {
  const defaultLang = getDefaultLanguage();
  const resolvedNoneLabel = noneLabel ?? getT(TRANSLATION_KEYS.LABEL_NONE, lang, defaultLang);
  const resolvedPlaceholder =
    placeholder ?? getT(TRANSLATION_KEYS.AI_AGENTS_FILTER_BY_ROLE, lang, defaultLang);
  const isNoneSelected = value === AI_ROLE_FILTER_NONE_ID;

  const rolesById = useMemo(() => {
    const map = new Map<string, AiRoleRecord>();
    for (const role of roles) {
      const id = String(role.id ?? '').trim();
      if (id) map.set(id, role);
    }
    return map;
  }, [roles]);

  const pickerValue = useMemo(() => {
    if (!value || value === 'all' || value === AI_ROLE_FILTER_NONE_ID) return [];
    const role = rolesById.get(value);
    return [
      {
        id: value,
        label: role ? aiRoleDisplayLabel(role, lang, defaultLang) || value : value,
        avatarUrl: role?.avatarUrl,
      },
    ];
  }, [value, rolesById, lang, defaultLang]);

  return (
    <div className={cn('flex min-w-0 items-stretch gap-1.5', className)}>
      <div className="min-w-0 flex-1">
        <PickerInput
          disabled={disabled}
          config={{
            name: 'ai-agents-filter-ai-role',
            component: 'picker',
            targetSchema: 'ai-roles',
            placeholder: resolvedPlaceholder,
            metadata: {
              allowMultiselect: false,
              inputPlaceholder: resolvedPlaceholder,
            },
          }}
          value={pickerValue}
          onChange={(selections) => {
            const first = Array.isArray(selections) ? (selections[0] as PickerSelection | undefined) : undefined;
            const id = typeof first?.id === 'string' ? first.id.trim() : '';
            onValueChange(id || 'all');
          }}
        />
      </div>
      <Button
        type="button"
        variant={isNoneSelected ? 'default' : 'outline'}
        size="sm"
        disabled={disabled}
        className={cn(
          'h-auto shrink-0 self-stretch rounded-xl px-3 text-xs',
          isNoneSelected && 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900',
        )}
        onClick={() => onValueChange(isNoneSelected ? 'all' : AI_ROLE_FILTER_NONE_ID)}
        title={resolvedNoneLabel}
      >
        {resolvedNoneLabel}
      </Button>
    </div>
  );
}
