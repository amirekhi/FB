'use client';

import { useMemo } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PickerInput } from '@/gradian-ui/form-builder/form-elements/components/PickerInput';
import { useOptionsFromUrl } from '@/gradian-ui/form-builder/form-elements';
import { buildReferenceFilterUrl } from '@/gradian-ui/form-builder/utils/reference-filter-builder';
import { ALL_RELATIONS_GROUPED_DATA_PATH } from '@/gradian-ui/shared/utils/column-mapper';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { getDefaultLanguage, getT, isRTL, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { cn } from '@/lib/utils';

export type EntityTypeOption = {
  id: string;
  label: string;
  icon?: string;
  color?: string;
};

export const DEFAULT_AI_ENTITY_TYPE_GROUP_ID = '01KAIGROUPAITYPES0000000001';

type EntityTypeSelectorProps = {
  lang: string;
  value: string;
  onValueChange: (value: string) => void;
  entityTypeGroupId?: string;
  placeholder?: string;
  allTypesLabel?: string;
  triggerClassName?: string;
  className?: string;
  /** `select` = compact dropdown (dashboards). `picker` = nested PopupPicker (AI agents filter). */
  variant?: 'select' | 'picker';
};

type PickerSelection = {
  id?: string;
  label?: string | Array<Record<string, string>>;
  icon?: string;
  color?: string;
};

export function EntityTypeSelector({
  lang,
  value,
  onValueChange,
  entityTypeGroupId = DEFAULT_AI_ENTITY_TYPE_GROUP_ID,
  placeholder,
  allTypesLabel,
  triggerClassName,
  className,
  variant = 'select',
}: EntityTypeSelectorProps) {
  const defaultLang = getDefaultLanguage();
  const rtl = isRTL(lang);

  const entityTypeSourceUrl = useMemo(
    () =>
      buildReferenceFilterUrl({
        referenceSchema: 'parameter-groups',
        referenceRelationTypeId: 'HAS_PARAMETER_ITEM',
        referenceEntityId: entityTypeGroupId,
        targetSchema: 'parameter-items',
        queryParams: { parameterType: 'entity-type' },
      }),
    [entityTypeGroupId],
  );

  const { options } = useOptionsFromUrl({
    sourceUrl: entityTypeSourceUrl,
    transform: (groups: unknown[]) => {
      if (!Array.isArray(groups)) return [];
      const items: Array<Record<string, unknown>> = [];
      for (const group of groups) {
        const g = group as { data?: unknown[] };
        if (Array.isArray(g?.data)) {
          items.push(...(g.data as Array<Record<string, unknown>>));
        }
      }
      return items;
    },
  });

  const normalizedOptions = useMemo<EntityTypeOption[]>(
    () =>
      options
        .map((opt) => ({
          id: String(opt.id ?? ''),
          label: resolveDisplayLabel(opt.label ?? opt.id ?? '', lang, defaultLang),
          icon: opt.icon != null ? String(opt.icon) : undefined,
          color: opt.color != null ? String(opt.color) : undefined,
        }))
        // Reserve "all" for the synthetic row — duplicate Radix item values break selection / can freeze the UI.
        .filter((t) => t.id.length > 0 && t.id !== 'all')
        .sort((a, b) => a.label.localeCompare(b.label)),
    [options, lang, defaultLang],
  );

  const resolvedPlaceholder =
    placeholder ?? getT(TRANSLATION_KEYS.LABEL_BY_TYPE, lang, defaultLang);
  const resolvedAllTypesLabel =
    allTypesLabel ?? getT(TRANSLATION_KEYS.LABEL_ALL_TYPES, lang, defaultLang);

  const pickerValue = useMemo(() => {
    if (!value || value === 'all') return [];
    const match = normalizedOptions.find((opt) => opt.id === value);
    return [
      {
        id: value,
        label: match?.label ?? value,
        icon: match?.icon,
        color: match?.color,
      },
    ];
  }, [value, normalizedOptions]);

  if (variant === 'picker') {
    return (
      <PickerInput
        className={className}
        config={{
          name: 'ai-agents-filter-entity-type',
          component: 'picker',
          targetSchema: 'parameter-items',
          sourceUrl: entityTypeSourceUrl,
          referenceSchema: 'parameter-groups',
          referenceRelationTypeId: 'HAS_PARAMETER_ITEM',
          referenceEntityId: entityTypeGroupId,
          columnMap: {
            response: { data: ALL_RELATIONS_GROUPED_DATA_PATH },
            item: {
              id: 'id',
              label: 'label',
              icon: 'icon',
              color: 'color',
            },
          },
          queryParams: {
            parameterType: 'entity-type',
          },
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
    );
  }

  return (
    <Select
      dir={rtl ? 'rtl' : 'ltr'}
      value={value ?? 'all'}
      onValueChange={onValueChange}
    >
      <SelectTrigger className={cn('h-10 w-full min-w-0 rounded-xl', rtl && 'text-right', triggerClassName, className)}>
        <SelectValue placeholder={resolvedPlaceholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{resolvedAllTypesLabel}</SelectItem>
        {normalizedOptions.map((type) => (
          <SelectItem
            key={type.id}
            value={type.id}
            className={cn(rtl && 'ps-3 pe-8 [&>span]:left-auto [&>span]:right-2')}
          >
            <div className={cn('flex min-w-0 items-center gap-2', rtl && 'justify-end text-right')}>
              {type.icon ? <IconRenderer iconName={type.icon} className="h-4 w-4 shrink-0" /> : null}
              <span className="truncate">{type.label}</span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
