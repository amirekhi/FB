'use client';

import React, { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import { FormElementRef, ToggleGroupProps } from '../types';
import { cn, validateField } from '../../../shared/utils';
import { ToggleGroup as ToggleGroupRoot, ToggleGroupItem } from '@/components/ui/toggle-group';
import { NormalizedOption, normalizeOptionArray } from '../utils/option-normalizer';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { useOptionsFromUrl } from '../hooks/useOptionsFromUrl';
import { useReferenceBasedOptionSource } from '../hooks/useReferenceBasedOptionSource';
import { sortNormalizedOptions, SortType } from '@/gradian-ui/shared/utils/sort-utils';
import {
  getLabelClasses,
  errorTextClasses,
  segmentedFieldTrackWrappableClasses,
  segmentedFieldTrackDisabledClasses,
} from '../utils/field-styles';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { isRTL } from '@/gradian-ui/shared/utils/language-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { resolveLocalizedField } from '@/gradian-ui/shared/utils/localization';
import { Skeleton } from '@/components/ui/skeleton';

function getOptionDisplayLabel(raw: unknown, lang: string | undefined, defaultLang: string): string {
  if (raw == null) return '';
  if (typeof raw === 'string') return resolveDisplayLabel(raw, lang, defaultLang);
  return resolveLocalizedField(raw as Parameters<typeof resolveLocalizedField>[0], lang ?? defaultLang, defaultLang);
}

/** Strip heavy defaults from `@/components/ui/toggle-group`; selected items get a subtle 1px border. */
const SELECTED_STATE_OVERRIDES =
  'data-[state=on]:!border data-[state=on]:!border-slate-200/90 dark:data-[state=on]:!border-slate-600/80 data-[state=on]:!shadow-none data-[state=on]:!bg-gradient-to-r data-[state=on]:!from-transparent data-[state=on]:!to-transparent dark:data-[state=on]:!from-transparent dark:data-[state=on]:!to-transparent data-[state=on]:![background-image:none] dark:data-[state=on]:![background-image:none] hover:data-[state=on]:!border-slate-200/90 dark:hover:data-[state=on]:!border-slate-600/80';

const SELECTED_INACTIVE_CLASSES = 'cursor-not-allowed';

/** Apply selected utility classes without requiring Radix `data-state=on` (read-only/disabled). */
function activateSelectedClasses(classNames: string): string {
  return classNames
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((token) => {
      const match = token.match(/^(?:(dark):)?data-\[state=on\]:(!?)(.+)$/);
      if (!match) return [];
      const [, variant, important, utility] = match;
      if (!utility) return [];
      return variant ? [`${variant}:${important}${utility}`] : [`${important}${utility}`];
    })
    .join(' ');
}

/** Flat tinted chips — no gradients or heavy borders. */
const MINIMAL_SELECTED_TINT = {
  default:
    'data-[state=on]:!bg-white data-[state=on]:!text-slate-900 dark:data-[state=on]:!bg-slate-800/90 dark:data-[state=on]:!text-slate-100',
  secondary:
    'data-[state=on]:!bg-slate-100 data-[state=on]:!text-slate-800 dark:data-[state=on]:!bg-slate-700/90 dark:data-[state=on]:!text-slate-100',
  muted:
    'data-[state=on]:!bg-slate-100 data-[state=on]:!text-slate-800 dark:data-[state=on]:!bg-slate-700/90 dark:data-[state=on]:!text-slate-100',
  destructive:
    'data-[state=on]:!bg-red-50 data-[state=on]:!text-red-700 data-[state=on]:!border-red-200/80 dark:data-[state=on]:!bg-red-950/50 dark:data-[state=on]:!text-red-300 dark:data-[state=on]:!border-red-900/50',
  success:
    'data-[state=on]:!bg-emerald-50 data-[state=on]:!text-emerald-700 data-[state=on]:!border-emerald-200/80 dark:data-[state=on]:!bg-emerald-950/50 dark:data-[state=on]:!text-emerald-300 dark:data-[state=on]:!border-emerald-800/50',
  warning:
    'data-[state=on]:!bg-amber-50 data-[state=on]:!text-amber-800 data-[state=on]:!border-amber-200/80 dark:data-[state=on]:!bg-amber-950/50 dark:data-[state=on]:!text-amber-300 dark:data-[state=on]:!border-amber-800/50',
  info:
    'data-[state=on]:!bg-sky-50 data-[state=on]:!text-sky-700 data-[state=on]:!border-sky-200/80 dark:data-[state=on]:!bg-sky-950/50 dark:data-[state=on]:!text-sky-300 dark:data-[state=on]:!border-sky-800/50',
  outline:
    'data-[state=on]:!bg-white data-[state=on]:!text-slate-800 data-[state=on]:!border-slate-300/80 dark:data-[state=on]:!bg-slate-800/90 dark:data-[state=on]:!text-slate-100 dark:data-[state=on]:!border-slate-600/70',
  gradient:
    'data-[state=on]:!bg-white data-[state=on]:!text-slate-800 data-[state=on]:!border-slate-300/80 dark:data-[state=on]:!bg-slate-800/90 dark:data-[state=on]:!text-slate-100 dark:data-[state=on]:!border-slate-600/70',
} as const satisfies Record<string, string>;

const MINIMAL_SEMANTIC_TINT_BASE = {
  slate: 'data-[state=on]:!bg-slate-100 data-[state=on]:!text-slate-800 dark:data-[state=on]:!bg-slate-800 dark:data-[state=on]:!text-slate-200',
  gray: 'data-[state=on]:!bg-slate-100 data-[state=on]:!text-slate-800 dark:data-[state=on]:!bg-slate-800 dark:data-[state=on]:!text-slate-200',
  zinc: 'data-[state=on]:!bg-zinc-100 data-[state=on]:!text-zinc-800 dark:data-[state=on]:!bg-zinc-800 dark:data-[state=on]:!text-zinc-200',
  neutral: 'data-[state=on]:!bg-neutral-100 data-[state=on]:!text-neutral-800 dark:data-[state=on]:!bg-neutral-800 dark:data-[state=on]:!text-neutral-200',
  stone: 'data-[state=on]:!bg-stone-100 data-[state=on]:!text-stone-800 dark:data-[state=on]:!bg-stone-800 dark:data-[state=on]:!text-stone-200',
  red: 'data-[state=on]:!bg-red-50 data-[state=on]:!text-red-700 dark:data-[state=on]:!bg-red-950/50 dark:data-[state=on]:!text-red-300',
  orange: 'data-[state=on]:!bg-orange-50 data-[state=on]:!text-orange-700 dark:data-[state=on]:!bg-orange-950/50 dark:data-[state=on]:!text-orange-300',
  amber: 'data-[state=on]:!bg-amber-50 data-[state=on]:!text-amber-800 dark:data-[state=on]:!bg-amber-950/50 dark:data-[state=on]:!text-amber-300',
  yellow: 'data-[state=on]:!bg-amber-50 data-[state=on]:!text-amber-800 dark:data-[state=on]:!bg-amber-950/50 dark:data-[state=on]:!text-amber-300',
  lime: 'data-[state=on]:!bg-lime-50 data-[state=on]:!text-lime-700 dark:data-[state=on]:!bg-lime-950/50 dark:data-[state=on]:!text-lime-300',
  green: 'data-[state=on]:!bg-green-50 data-[state=on]:!text-green-700 dark:data-[state=on]:!bg-green-950/50 dark:data-[state=on]:!text-green-300',
  emerald: 'data-[state=on]:!bg-emerald-50 data-[state=on]:!text-emerald-700 dark:data-[state=on]:!bg-emerald-950/50 dark:data-[state=on]:!text-emerald-300',
  teal: 'data-[state=on]:!bg-teal-50 data-[state=on]:!text-teal-700 dark:data-[state=on]:!bg-teal-950/50 dark:data-[state=on]:!text-teal-300',
  cyan: 'data-[state=on]:!bg-cyan-50 data-[state=on]:!text-cyan-700 dark:data-[state=on]:!bg-cyan-950/50 dark:data-[state=on]:!text-cyan-300',
  sky: 'data-[state=on]:!bg-sky-50 data-[state=on]:!text-sky-700 dark:data-[state=on]:!bg-sky-950/50 dark:data-[state=on]:!text-sky-300',
  blue: 'data-[state=on]:!bg-blue-50 data-[state=on]:!text-blue-700 dark:data-[state=on]:!bg-blue-950/50 dark:data-[state=on]:!text-blue-300',
  indigo: 'data-[state=on]:!bg-indigo-50 data-[state=on]:!text-indigo-700 dark:data-[state=on]:!bg-indigo-950/50 dark:data-[state=on]:!text-indigo-300',
  violet: 'data-[state=on]:!bg-violet-50 data-[state=on]:!text-violet-700 dark:data-[state=on]:!bg-violet-950/50 dark:data-[state=on]:!text-violet-300',
  purple: 'data-[state=on]:!bg-purple-50 data-[state=on]:!text-purple-700 dark:data-[state=on]:!bg-purple-950/50 dark:data-[state=on]:!text-purple-300',
  fuchsia: 'data-[state=on]:!bg-fuchsia-50 data-[state=on]:!text-fuchsia-700 dark:data-[state=on]:!bg-fuchsia-950/50 dark:data-[state=on]:!text-fuchsia-300',
  pink: 'data-[state=on]:!bg-pink-50 data-[state=on]:!text-pink-700 dark:data-[state=on]:!bg-pink-950/50 dark:data-[state=on]:!text-pink-300',
  rose: 'data-[state=on]:!bg-rose-50 data-[state=on]:!text-rose-700 dark:data-[state=on]:!bg-rose-950/50 dark:data-[state=on]:!text-rose-300',
} as const satisfies Record<string, string>;

const SEMANTIC_BORDER_SUFFIX: Record<keyof typeof MINIMAL_SEMANTIC_TINT_BASE, string> = {
  slate: 'data-[state=on]:!border-slate-200/80 dark:data-[state=on]:!border-slate-600/70',
  gray: 'data-[state=on]:!border-slate-200/80 dark:data-[state=on]:!border-slate-600/70',
  zinc: 'data-[state=on]:!border-zinc-200/80 dark:data-[state=on]:!border-zinc-600/70',
  neutral: 'data-[state=on]:!border-neutral-200/80 dark:data-[state=on]:!border-neutral-600/70',
  stone: 'data-[state=on]:!border-stone-200/80 dark:data-[state=on]:!border-stone-600/70',
  red: 'data-[state=on]:!border-red-200/80 dark:data-[state=on]:!border-red-800/50',
  orange: 'data-[state=on]:!border-orange-200/80 dark:data-[state=on]:!border-orange-800/50',
  amber: 'data-[state=on]:!border-amber-200/80 dark:data-[state=on]:!border-amber-800/50',
  yellow: 'data-[state=on]:!border-amber-200/80 dark:data-[state=on]:!border-amber-800/50',
  lime: 'data-[state=on]:!border-lime-200/80 dark:data-[state=on]:!border-lime-800/50',
  green: 'data-[state=on]:!border-green-200/80 dark:data-[state=on]:!border-green-800/50',
  emerald: 'data-[state=on]:!border-emerald-200/80 dark:data-[state=on]:!border-emerald-800/50',
  teal: 'data-[state=on]:!border-teal-200/80 dark:data-[state=on]:!border-teal-800/50',
  cyan: 'data-[state=on]:!border-cyan-200/80 dark:data-[state=on]:!border-cyan-800/50',
  sky: 'data-[state=on]:!border-sky-200/80 dark:data-[state=on]:!border-sky-800/50',
  blue: 'data-[state=on]:!border-blue-200/80 dark:data-[state=on]:!border-blue-800/50',
  indigo: 'data-[state=on]:!border-indigo-200/80 dark:data-[state=on]:!border-indigo-800/50',
  violet: 'data-[state=on]:!border-violet-200/80 dark:data-[state=on]:!border-violet-800/50',
  purple: 'data-[state=on]:!border-purple-200/80 dark:data-[state=on]:!border-purple-800/50',
  fuchsia: 'data-[state=on]:!border-fuchsia-200/80 dark:data-[state=on]:!border-fuchsia-800/50',
  pink: 'data-[state=on]:!border-pink-200/80 dark:data-[state=on]:!border-pink-800/50',
  rose: 'data-[state=on]:!border-rose-200/80 dark:data-[state=on]:!border-rose-800/50',
};

const MINIMAL_SEMANTIC_TINT = Object.fromEntries(
  (Object.keys(MINIMAL_SEMANTIC_TINT_BASE) as Array<keyof typeof MINIMAL_SEMANTIC_TINT_BASE>).map((key) => [
    key,
    cn(MINIMAL_SEMANTIC_TINT_BASE[key], SEMANTIC_BORDER_SUFFIX[key]),
  ]),
) as { [K in keyof typeof MINIMAL_SEMANTIC_TINT_BASE]: string };

const isBadgeVariant = (color?: string): color is keyof typeof MINIMAL_SELECTED_TINT => {
  if (!color) return false;
  return Object.prototype.hasOwnProperty.call(MINIMAL_SELECTED_TINT, color);
};

const isSemanticColorName = (color?: string): color is keyof typeof MINIMAL_SEMANTIC_TINT => {
  if (!color) return false;
  return Object.prototype.hasOwnProperty.call(MINIMAL_SEMANTIC_TINT, color.toLowerCase());
};

const isHexColor = (color?: string): boolean => {
  if (!color) return false;
  return color.startsWith('#');
};

const isTailwindClasses = (color?: string): color is string => {
  if (!color) return false;
  return color.includes('bg-') || color.includes('text-') || color.includes('border-') || /^[a-z]+-[a-z0-9-]+/.test(color);
};

const DEFAULT_SELECTED_CLASSES = cn(SELECTED_STATE_OVERRIDES, MINIMAL_SELECTED_TINT.default);

type SelectedStyleResult = { classes: string; style?: React.CSSProperties };

function resolveSelectedStyles(color: string | undefined, isInactive: boolean): SelectedStyleResult {
  let classes = DEFAULT_SELECTED_CLASSES;
  let style: React.CSSProperties | undefined;

  if (isBadgeVariant(color)) {
    classes = cn(SELECTED_STATE_OVERRIDES, MINIMAL_SELECTED_TINT[color] ?? MINIMAL_SELECTED_TINT.default);
  } else if (isSemanticColorName(color)) {
    const semanticKey = color.toLowerCase() as keyof typeof MINIMAL_SEMANTIC_TINT;
    classes = cn(SELECTED_STATE_OVERRIDES, MINIMAL_SEMANTIC_TINT[semanticKey]);
  } else if (isTailwindClasses(color)) {
    classes = cn(SELECTED_STATE_OVERRIDES, color);
  } else if (isHexColor(color)) {
    style = {
      backgroundColor: `${color}1a`,
      color,
      borderColor: `${color}40`,
    };
    classes = cn(
      SELECTED_STATE_OVERRIDES,
      'data-[state=on]:![background-image:none] dark:data-[state=on]:![background-image:none]'
    );
  }

  if (isInactive) {
    classes = cn(classes, SELECTED_INACTIVE_CLASSES);
  }

  return { classes, style };
}

/** Reset base `toggle-group` chrome; keep items flat inside the segmented track. */
const ITEM_RESET_CLASSES =
  '!rounded-lg !border !border-transparent !shadow-none !font-normal active:scale-100 hover:!shadow-none dark:hover:!shadow-none dark:!bg-transparent';

const ITEM_BASE_CLASSES = cn(
  ITEM_RESET_CLASSES,
  'inline-flex max-w-full shrink-0 items-center justify-center gap-1 rounded-lg px-3 text-xs font-normal leading-snug whitespace-normal text-slate-500 transition-colors duration-150',
  'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-300 focus-visible:ring-offset-1 dark:focus-visible:ring-slate-500',
  'dark:text-slate-400'
);

const ITEM_UNSELECTED_CLASSES =
  '!bg-transparent hover:!bg-slate-200/60 hover:!text-slate-700 dark:hover:!bg-slate-700/50 dark:hover:!text-slate-200';

const ITEM_UNSELECTED_INACTIVE_CLASSES =
  '!bg-transparent text-slate-400 dark:text-slate-500 cursor-not-allowed';

const ToggleGroupComponent = forwardRef<FormElementRef, ToggleGroupProps>(
  (
    {
      config,
      value,
      defaultValue,
      onChange,
      onBlur,
      onFocus,
      error,
      disabled = false,
      readOnly = false,
      required = false,
      options,
      type,
      orientation,
      size = 'md',
      selectionBehavior,
      onNormalizedChange,
      className,
      sourceUrl,
      queryParams,
      transform,
      sortType = null,
      ...props
    },
    ref
  ) => {
    const groupRef = useRef<React.ElementRef<typeof ToggleGroupRoot>>(null);
    const isInactive =
      disabled ||
      readOnly ||
      Boolean((config as any)?.disabled) ||
      Boolean((config as any)?.readonly) ||
      Boolean((config as any)?.readOnly);
    const allowMultiselectSetting =
      config?.metadata?.allowMultiselect ??
      (config as any)?.allowMultiselect;
    const allowMultiselect =
      allowMultiselectSetting === undefined
        ? undefined
        : Boolean(allowMultiselectSetting);

    const language = useLanguageStore((s) => s.getLanguage?.()) ?? undefined;
    const defaultLang = getDefaultLanguage();
    const rtl = isRTL(language ?? defaultLang);

    const {
      effectiveSourceUrl,
      effectiveColumnMap,
      effectiveQueryParams,
      isLoadingQueryParams,
    } = useReferenceBasedOptionSource({
      config,
      sourceUrl,
      queryParams,
    });

    const {
      options: urlOptions,
      isLoading: isLoadingOptions,
      error: optionsError,
    } = useOptionsFromUrl({
      sourceUrl: effectiveSourceUrl,
      enabled: Boolean(effectiveSourceUrl) && !isLoadingQueryParams,
      transform,
      queryParams: effectiveQueryParams,
      columnMap: effectiveColumnMap,
      skipLookupContext: true,
    });

    const resolvedType: 'single' | 'multiple' = useMemo(() => {
      const explicitType =
        type === 'multiple' || type === 'multi'
          ? 'multiple'
          : type === 'single'
            ? 'single'
            : undefined;

      if (allowMultiselect === true) {
        return 'multiple';
      }

      if (allowMultiselect === false) {
        return explicitType ?? 'single';
      }

      if (explicitType) {
        return explicitType;
      }

      const configMode =
        config?.selectionType ||
        config?.selectionMode ||
        config?.mode ||
        (config?.multiple ? 'multiple' : undefined) ||
        config?.typeMode;

      return configMode === 'multiple' || configMode === 'multi'
        ? 'multiple'
        : 'single';
    }, [allowMultiselect, config, type]);

    const resolvedOrientation: 'horizontal' | 'vertical' =
      orientation || config?.orientation || 'horizontal';

    // Use URL options if sourceUrl is provided, otherwise use provided options or config options
    const rawOptions = effectiveSourceUrl
      ? urlOptions
      : options && options.length > 0
        ? options
        : config?.options || [];
    const normalizedValue = useMemo(() => normalizeOptionArray(value), [value]);

    const normalizedOptions: NormalizedOption[] = useMemo(
      () => {
        const valueColorById = new Map(
          normalizedValue
            .filter((opt) => opt.color)
            .map((opt) => [opt.id, opt.color] as const)
        );
        const normalized = normalizeOptionArray(rawOptions).map((opt) => ({
          ...opt,
          label: getOptionDisplayLabel(opt.label ?? opt.id, language ?? undefined, defaultLang) || (opt.id ?? ''),
          color: opt.color ?? valueColorById.get(opt.id),
        }));
        return sortNormalizedOptions(normalized, sortType);
      },
      [rawOptions, sortType, language, defaultLang, normalizedValue]
    );

    const selectedIds = useMemo(() => {
      const optionIds = new Set(normalizedOptions.map((opt) => opt.id));
      const resolvedIds: string[] = [];

      for (const opt of normalizedValue) {
        if (optionIds.has(opt.id)) {
          resolvedIds.push(opt.id);
          continue;
        }

        const businessId = (opt as { businessId?: string }).businessId;
        if (businessId && optionIds.has(String(businessId))) {
          resolvedIds.push(String(businessId));
        }
      }

      return resolvedIds;
    }, [normalizedValue, normalizedOptions]);

    const defaultIds = useMemo(() => {
      if (defaultValue === undefined || defaultValue === null) return undefined;
      const normalizedDefault = normalizeOptionArray(defaultValue);
      return resolvedType === 'single'
        ? normalizedDefault[0]?.id
        : normalizedDefault.map((opt) => opt.id);
    }, [defaultValue, resolvedType]);

    const sizeClasses = {
      sm: 'min-h-6 h-auto px-2 py-1',
      md: 'min-h-7 h-auto px-2.5 py-1',
      lg: 'min-h-8 h-auto px-3 py-1',
    } as const;

    useImperativeHandle(ref, () => ({
      focus: () => {
        const firstItem = groupRef.current?.querySelector('button[data-state]');
        (firstItem as HTMLButtonElement | null)?.focus();
      },
      blur: () => {
        const active = document.activeElement as HTMLElement | null;
        if (groupRef.current && active && groupRef.current.contains(active)) {
          active.blur();
        }
        onBlur?.();
      },
      validate: () => {
        if (!config?.validation) return true;
        const payload = resolvedType === 'single' ? selectedIds[0] ?? '' : selectedIds;
        const result = validateField(payload, config.validation);
        return result.isValid;
      },
      reset: () => {
        if (resolvedType === 'single') {
          onChange?.(null);
          onNormalizedChange?.([]);
        } else {
          onChange?.([]);
          onNormalizedChange?.([]);
        }
      },
      getValue: () => (resolvedType === 'single' ? selectedIds[0] ?? null : selectedIds),
      setValue: (newValue) => onChange?.(newValue),
    }));

    const emitChange = (ids: string[]) => {
      const normalizedSelection = ids
        .map((id) => normalizedOptions.find((opt) => opt.id === id))
        .filter((opt): opt is NormalizedOption => Boolean(opt));

      if (resolvedType === 'single') {
        onChange?.(ids[0] ?? null);
      } else {
        onChange?.(ids);
      }

      onNormalizedChange?.(normalizedSelection);
    };

    const handleSingleChange = (nextValue: string) => {
      if (isInactive) return;
      emitChange(nextValue ? [nextValue] : []);
    };

    const handleMultipleChange = (nextValues: string[]) => {
      if (isInactive) return;
      emitChange(nextValues);
    };

    const rootClasses = cn(
      segmentedFieldTrackWrappableClasses,
      '!flex flex-wrap items-start justify-start gap-2 !overflow-visible',
      resolvedOrientation === 'vertical' && 'flex-col h-auto min-h-10 items-stretch',
      isInactive && cn('select-none', segmentedFieldTrackDisabledClasses),
      error && 'border-red-500 dark:border-red-500',
      className
    );

    const renderOption = (option: NormalizedOption) => {
      const isSelected = selectedIds.includes(option.id);
      const isOptionInactive = isInactive || Boolean(option.disabled);
      const { classes: selectedClasses, style } = isSelected
        ? resolveSelectedStyles(option.color, isOptionInactive)
        : { classes: '', style: undefined };
      const directSelectedClasses =
        isSelected && isOptionInactive ? activateSelectedClasses(selectedClasses) : '';

      return (
        <ToggleGroupItem
          key={option.id}
          value={option.id}
          disabled={isInactive ? false : option.disabled}
          className={cn(
            ITEM_BASE_CLASSES,
            sizeClasses[size],
            isSelected
              ? cn(
                  'font-medium',
                  selectedClasses,
                  directSelectedClasses,
                  isOptionInactive &&
                    'disabled:opacity-100! disabled:pointer-events-auto! disabled:cursor-not-allowed!'
                )
              : cn(
                  isOptionInactive ? ITEM_UNSELECTED_INACTIVE_CLASSES : ITEM_UNSELECTED_CLASSES,
                  'data-[state=on]:bg-transparent! data-[state=on]:text-inherit! data-[state=on]:shadow-none!'
                ),
            error && isSelected && 'ring-1 ring-red-300/50 dark:ring-red-500/50',
            error && !isSelected && 'ring-1 ring-red-200/60 dark:ring-red-600/60'
          )}
          style={isSelected ? style : undefined}
          onFocus={onFocus}
          onBlur={onBlur}
        >
          {option.icon && (
            <IconRenderer iconName={option.icon} className="h-3 w-3 shrink-0 opacity-80" />
          )}
          <span className="text-center whitespace-normal">{getOptionDisplayLabel(option.label ?? option.id, language ?? undefined, defaultLang)}</span>
        </ToggleGroupItem>
      );
    };

    const fieldLabel = resolveDisplayLabel(config?.label, language ?? undefined, defaultLang);
    const fieldHelper = resolveDisplayLabel(config?.helper, language ?? undefined, defaultLang).trim();
    const fieldDescription = resolveDisplayLabel(
      config?.description,
      language ?? undefined,
      defaultLang,
    ).trim();
    const hasLabel = Boolean(fieldLabel);

    const toggleGroupTypeProps =
      resolvedType === 'single'
        ? {
            type: 'single' as const,
            value: selectedIds[0] ?? undefined,
            defaultValue: typeof defaultIds === 'string' ? defaultIds : undefined,
            onValueChange: handleSingleChange,
          }
        : {
            type: 'multiple' as const,
            value: selectedIds,
            defaultValue: Array.isArray(defaultIds) ? defaultIds : undefined,
            onValueChange: handleMultipleChange,
          };

    const fieldName = config?.name || 'toggle-group';
    
    return (
      <div className="w-full" dir={rtl ? 'rtl' : 'ltr'}>
        {hasLabel && (
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={fieldName}
              dir="auto"
              className={getLabelClasses({ error: Boolean(error), required, disabled: isInactive })}
            >
              {fieldLabel}
            </label>
            {fieldHelper ? (
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">{fieldHelper}</span>
            ) : null}
          </div>
        )}
        {isLoadingOptions ? (
          <div className={cn('flex flex-wrap gap-2 py-2', rtl ? 'justify-end' : 'justify-start')}>
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton
                key={index}
                className="h-8 w-24 rounded-lg bg-slate-100 dark:bg-slate-800/40"
              />
            ))}
          </div>
        ) : optionsError ? (
          <div className="text-xs text-red-600 py-2">{optionsError}</div>
        ) : (
          <ToggleGroupRoot
            ref={groupRef}
            dir={rtl ? 'rtl' : 'ltr'}
            orientation={resolvedOrientation}
            rovingFocus={!isInactive}
            aria-disabled={isInactive || undefined}
            aria-readonly={readOnly || undefined}
            {...(selectionBehavior
              ? { selectionBehavior }
              : config?.selectionBehavior
                ? { selectionBehavior: config.selectionBehavior }
                : {})}
            className={rootClasses}
            {...props}
            {...toggleGroupTypeProps}
          >
            {normalizedOptions.length > 0 ? (
              normalizedOptions.map(renderOption)
            ) : (
              <div className="text-xs text-slate-500">
                {getT(TRANSLATION_KEYS.MESSAGE_NO_OPTIONS_AVAILABLE, language, defaultLang)}
              </div>
            )}
          </ToggleGroupRoot>
        )}
        {fieldDescription ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">{fieldDescription}</p>
        ) : null}
        {error && (
          <p className={errorTextClasses} role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }
);

ToggleGroupComponent.displayName = 'ToggleGroup';

export const ToggleGroup = ToggleGroupComponent;


