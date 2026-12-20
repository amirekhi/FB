// Select Component
'use client';

import React, { useMemo, useEffect, useLayoutEffect } from 'react';
import {
  Select as RadixSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
  SelectLabel,
} from '../../../../components/ui/select';
import { SelectProps } from '../types';
import { cn } from '../../../shared/utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { Badge } from '../../../../components/ui/badge';
import { motion } from 'framer-motion';
import { UI_PARAMS } from '@/gradian-ui/shared/configs/ui-config';
import { extractFirstId, normalizeOptionArray, NormalizedOption } from '../utils/option-normalizer';
import { normalizePickerCalculationValue } from '@/gradian-ui/shared/utils/picker-field-storage.util';
import { ChevronDown, Search, X } from 'lucide-react';
import { useOptionsFromSchemaOrUrl } from '../hooks/useOptionsFromSchemaOrUrl';
import { useReferenceBasedOptionSource } from '../hooks/useReferenceBasedOptionSource';
import { getLabelClasses, errorTextClasses, selectTriggerBaseClasses, selectErrorBorderClasses, readOnlyControlVisualClasses } from '../utils/field-styles';
import { sortNormalizedOptions, SortType } from '@/gradian-ui/shared/utils/sort-utils';
import { ColumnMapConfig } from '@/gradian-ui/shared/utils/column-mapper';
import { scrollInputIntoView } from '@/gradian-ui/shared/utils/dom-utils';
import { getValidBadgeVariant } from '@/gradian-ui/data-display/utils/badge-variant-mapper';
import { getT, getDefaultLanguage, isRTL, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { renderHighlightedText } from '@/gradian-ui/shared/utils/highlighter';
import { resolveLocalizedField } from '@/gradian-ui/shared/utils/localization';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';
import { KeyValueNotApplicableSwitch } from './KeyValueNotApplicableSwitch';
import {
  createNotApplicableFieldValue,
  isNotApplicableFieldValue,
  resolveAllowNotApplicable,
  shouldShowFieldNotApplicableSwitch,
} from '../utils/field-not-applicable-utils';
import { filterSelectOptionsByIds } from '../utils/select-option-id-filters.util';

/** Resolve option label (string or API localized shape) to display string. */
function getOptionDisplayLabel(raw: unknown, lang: string, defaultLang: string): string {
  if (raw == null) return '';
  if (typeof raw === 'string') return resolveDisplayLabel(raw, lang, defaultLang);
  return resolveLocalizedField(raw as Parameters<typeof resolveLocalizedField>[0], lang, defaultLang);
}

const SELECT_HIGHLIGHT_CLASS =
  'rounded-sm bg-slate-200 text-slate-800 dark:bg-slate-600/50 dark:text-slate-100';

export interface SelectOption {
  id?: string;
  value?: string;
  label: string;
  disabled?: boolean;
  icon?: string;
  preview?: React.ReactNode;
  /** Optional content rendered after the option label (e.g. trailing badges). */
  trailingPreview?: React.ReactNode;
  /** Inline L-codes rendered inside the option badge after the label. */
  levelCodes?: number[];
  /** ISO 3166-1 alpha-2 country code for flag-icons (e.g. 'gb', 'ir'). When set, flag is shown instead of icon. */
  flagCode?: string;
  color?: string; // Can be a badge variant (success, warning, etc.), custom hex color, or Tailwind classes
  category?: string; // Category for grouping options
  isRTL?: boolean; // Right-to-left script (e.g. Arabic, Persian)
  /** BCP 47 locale string (e.g. 'en-US', 'fa-IR') for date/number formatting. Used by LanguageSelector. */
  locale?: string;
}

export interface SelectWithBadgesProps extends Omit<SelectProps, 'children'> {
  config?: any;
  options?: Array<SelectOption | string | number | null | undefined>;
  children?: React.ReactNode;
  placeholder?: string;
  error?: string;
  required?: boolean;
  onNormalizedChange?: (selection: NormalizedOption[]) => void;
  onOpenChange?: (open: boolean) => void;
  /**
   * Schema ID to fetch options from (e.g., 'users', 'companies')
   * If provided, will fetch from /api/data/{schemaId}
   * Takes precedence over options prop if provided
   */
  schemaId?: string;
  /**
   * URL to fetch options from (overrides options prop if provided)
   * If both schemaId and sourceUrl are provided, sourceUrl takes precedence
   */
  sourceUrl?: string;
  /**
   * Query parameters to append to sourceUrl or schemaId request
   */
  queryParams?: Record<string, string | number | boolean | string[] | Array<{ fieldId: string; op?: string; value: unknown }>>;
  /**
   * Transform function to convert API response to option format
   */
  transform?: (data: any) => Array<{ id?: string; label?: string; name?: string; title?: string; icon?: string; color?: string; disabled?: boolean; value?: string }>;
  /**
   * Column mapping configuration for API responses (primarily for sourceUrl).
   * When provided, overrides any columnMap defined in config.
   */
  columnMap?: ColumnMapConfig;
  /**
   * Sort order for options: 'ASC' (ascending), 'DESC' (descending), or null (no sorting, default)
   */
  sortType?: SortType;
  /**
   * Enable client-side search functionality (default: true)
   */
  enableSearch?: boolean;
  /**
   * Sort options alphabetically A to Z (default: true). If false, shows options in original order.
   */
  sortAtoZ?: boolean;
  /**
   * Enable grouping by category (default: true). If true and options have categories, they will be grouped. If false, shows all options directly.
   */
  enableGrouping?: boolean;
  /**
   * When grouping, sort category headers A–Z (default: true).
   * Set false to keep first-seen category order (e.g. System Section before Schema Fields).
   */
  sortGroups?: boolean;
  /**
   * When true, shows a clear (×) control on the trigger when a value is selected so the user can reset without opening the list.
   * @default true
   */
  allowClear?: boolean;
  /**
   * When true, long option labels use ellipsis in the trigger and dropdown (e.g. AI agent selector).
   * @default false
   */
  truncateOptionLabels?: boolean;
  /** Extra classes for the portaled dropdown panel (e.g. z-index inside elevated drawers). */
  contentClassName?: string;
  /**
   * Animate options on open. Defaults to `!enableSearch`.
   * Disable for compact lists so staggered enter motion does not flash a scrollbar.
   */
  animateOptions?: boolean;
  /**
   * When true and the field is required, show an N.A switch.
   * Marking N.A stores sentinel `-1` and disables the control (no schema shape change).
   * Can also be set via `config.allowNotApplicable` / `config.validation.allowNotApplicable`.
   */
  allowNotApplicable?: boolean;
  /**
   * Raw value writer used for N.A (`-1`) and clear. Prefer this over `onNormalizedChange`
   * when emitting the not-applicable sentinel.
   */
  onChange?: (value: unknown) => void;
}

const SELECT_CLEAR_AFFORDANCE_CLASS =
  'shrink-0 cursor-pointer rounded-md p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200 dark:focus-visible:ring-slate-500';

/**
 * Clear control inside {@link SelectTrigger}. Must not be a `<button>` because Radix renders the trigger as a button —
 * nested buttons are invalid HTML and cause hydration warnings.
 */
/** Radix typeahead calls `item.ref.current.focus()` without a null check; skip it when we filter via search. */
function shouldSuppressRadixTypeahead(event: React.KeyboardEvent): boolean {
  if (event.ctrlKey || event.altKey || event.metaKey) return false;
  // Printable chars, space, and IME composition must not drive Radix item focus.
  if (event.key === 'Process' || event.nativeEvent.isComposing) return true;
  if (event.key === ' ') return true;
  return event.key.length === 1;
}

function focusSelectSearchInput(
  input: HTMLInputElement | null,
  options?: { preventScroll?: boolean },
) {
  if (!input) return;
  if (document.activeElement === input) return;
  input.focus({ preventScroll: options?.preventScroll ?? true });
}

function SelectOptionMotionWrapper({
  index,
  animateOptions,
  children,
}: {
  index: number;
  animateOptions: boolean;
  children: React.ReactNode;
}) {
  if (!animateOptions) {
    return <>{children}</>;
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: 0.2,
        delay: Math.min(
          index * UI_PARAMS.CARD_INDEX_DELAY.STEP,
          UI_PARAMS.CARD_INDEX_DELAY.SKELETON_MAX
        ),
        ease: 'easeOut',
      }}
    >
      {children}
    </motion.div>
  );
}

function SelectClearAffordance({
  ariaLabel,
  onClear,
}: {
  ariaLabel: string;
  onClear: () => void;
}) {
  return (
    <span
      role="button"
      tabIndex={0}
      className={SELECT_CLEAR_AFFORDANCE_CLASS}
      aria-label={ariaLabel}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClear();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onClear();
        }
      }}
    >
      <X className="h-4 w-4" aria-hidden />
    </span>
  );
}

export const Select: React.FC<SelectWithBadgesProps> = ({
  variant = 'default',
  size = 'md',
  className,
  children,
  options,
  value,
  onValueChange,
  placeholder,
  config,
  error,
  required,
  onNormalizedChange,
  onOpenChange,
  disabled,
  schemaId,
  sourceUrl,
  queryParams,
  transform,
  columnMap,
  sortType = null,
  enableSearch = true,
  sortAtoZ = true,
  enableGrouping = true,
  sortGroups = true,
  allowClear = true,
  truncateOptionLabels = false,
  contentClassName,
  animateOptions,
  allowNotApplicable: allowNotApplicableProp,
  onChange,
  onBlur,
  onFocus,
  ...props
}) => {
  const readOnly = Boolean(
    (props as any)?.readOnly ??
    (config as any)?.readOnly ??
    (config as any)?.readonly ??
    (config as any)?.behavior?.readOnly
  );
  const isDisabled = Boolean(disabled);
  const isReadOnly = Boolean(readOnly);
  const isRequired = Boolean(required || (config as any)?.validation?.required);
  const allowNotApplicable = resolveAllowNotApplicable(config, allowNotApplicableProp);
  const showNotApplicableSwitch = shouldShowFieldNotApplicableSwitch(allowNotApplicable, isRequired);
  const isNotApplicable = isNotApplicableFieldValue(value);
  const isInteractionBlocked = isDisabled || isReadOnly || isNotApplicable;
  const readOnlyVisualClasses = isReadOnly && !isDisabled ? readOnlyControlVisualClasses : undefined;
  const language = useLanguageStore((s) => s.getLanguage()) ?? getDefaultLanguage();
  const { readOnly: _readOnlyProp, ...safeProps } = props as any;
  const defaultLang = getDefaultLanguage();
  const [isMounted, setIsMounted] = React.useState(false);
  React.useEffect(() => setIsMounted(true), []);
  const rtl = isMounted ? isRTL(language) : false;
  const noOptionsFoundLabel = getT(TRANSLATION_KEYS.MESSAGE_NO_OPTIONS_FOUND, language, defaultLang);
  const placeholderSearchOptions = getT(TRANSLATION_KEYS.PLACEHOLDER_SEARCH_OPTIONS, language, defaultLang);
  const clearSelectionAriaLabel = getT(TRANSLATION_KEYS.BUTTON_CLEAR_SELECTION, language, defaultLang);
  const notApplicableLabel = getT(TRANSLATION_KEYS.LABEL_NA, language, defaultLang);

  const emitSelectValue = React.useCallback(
    (next: unknown) => {
      if (onChange) {
        onChange(next);
        return;
      }
      if (isNotApplicableFieldValue(next)) {
        onValueChange?.(String(createNotApplicableFieldValue()));
        onNormalizedChange?.([
          {
            id: String(createNotApplicableFieldValue()),
            label: notApplicableLabel,
            value: String(createNotApplicableFieldValue()),
          },
        ]);
        return;
      }
      if (next === undefined || next === null || next === '') {
        onValueChange?.('');
        onNormalizedChange?.([]);
        return;
      }
      if (typeof next === 'string' || typeof next === 'number') {
        onValueChange?.(String(next));
      }
    },
    [onChange, onValueChange, onNormalizedChange, notApplicableLabel],
  );

  const handleEnableNotApplicable = React.useCallback(() => {
    emitSelectValue(createNotApplicableFieldValue());
  }, [emitSelectValue]);

  const handleDisableNotApplicable = React.useCallback(() => {
    emitSelectValue(undefined);
  }, [emitSelectValue]);

  const hasSelectableContent = React.useMemo(() => {
    if (isNotApplicableFieldValue(value)) return false;
    const id = extractFirstId(value);
    return Boolean(id && String(id).trim() !== '');
  }, [value]);

  // State for search functionality
  const [searchValue, setSearchValue] = React.useState('');
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const [isSelectOpen, setIsSelectOpen] = React.useState(false);
  // Controlled open state to prevent closing when keyboard opens (must be declared unconditionally)
  const [controlledOpen, setControlledOpen] = React.useState(false);
  const selectContentRef = React.useRef<HTMLDivElement | null>(null);
  /** Keyboard highlight index into flat navigable options (search mode). */
  const [highlightIndex, setHighlightIndex] = React.useState(-1);
  const searchInteractedRef = React.useRef(false);
  
  // Detect touch device
  const isTouchDevice = React.useMemo(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  }, []);
  
  // Track viewport height to detect keyboard appearance
  const viewportHeightRef = React.useRef<number>(typeof window !== 'undefined' ? window.innerHeight : 0);
  const isKeyboardOpeningRef = React.useRef(false);
  const isKeyboardClosingRef = React.useRef(false);
  // Track if we're manually closing to prevent double-closing
  const isManuallyClosingRef = React.useRef(false);
  
  // Initial focus when the menu opens (desktop only — avoid soft-keyboard fighting on touch).
  useLayoutEffect(() => {
    if (!isSelectOpen || !enableSearch || isTouchDevice) return;
    const frame = requestAnimationFrame(() => {
      focusSelectSearchInput(searchInputRef.current);
    });
    return () => cancelAnimationFrame(frame);
  }, [isSelectOpen, enableSearch, isTouchDevice]);

  // Track soft-keyboard viewport changes on touch devices.
  useLayoutEffect(() => {
    if (!isTouchDevice || !isSelectOpen) return;

    const updateViewportHeight = () => {
      const currentHeight = window.innerHeight;
      const heightDiff = viewportHeightRef.current - currentHeight;

      if (heightDiff > 80) {
        isKeyboardOpeningRef.current = true;
        isKeyboardClosingRef.current = false;
        searchInteractedRef.current = true;
        setControlledOpen(true);
        setIsSelectOpen(true);
        setTimeout(() => {
          isKeyboardOpeningRef.current = false;
        }, 800);
      } else if (heightDiff < -80) {
        isKeyboardClosingRef.current = true;
        isKeyboardOpeningRef.current = false;
        setControlledOpen(true);
        setIsSelectOpen(true);
        setTimeout(() => {
          isKeyboardClosingRef.current = false;
        }, 800);
      }
      viewportHeightRef.current = currentHeight;
    };

    viewportHeightRef.current = window.innerHeight;
    window.addEventListener('resize', updateViewportHeight);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', updateViewportHeight);
    }

    return () => {
      window.removeEventListener('resize', updateViewportHeight);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', updateViewportHeight);
      }
    };
  }, [isSelectOpen, isTouchDevice]);

  const {
    effectiveSourceUrl,
    effectiveSchemaId,
    effectiveColumnMap,
    effectiveQueryParams,
    isAwaitingReferenceUrl,
    isLoadingQueryParams,
  } = useReferenceBasedOptionSource({
    config,
    sourceUrl,
    schemaId,
    queryParams,
    columnMap,
  });

  const {
    options: fetchedOptions,
    isLoading: isLoadingOptions,
    error: optionsError,
  } = useOptionsFromSchemaOrUrl({
    schemaId: effectiveSchemaId || schemaId,
    sourceUrl: effectiveSourceUrl,
    enabled:
      Boolean(effectiveSchemaId || schemaId || effectiveSourceUrl) &&
      !isAwaitingReferenceUrl &&
      !isLoadingQueryParams,
    transform,
    queryParams: effectiveQueryParams,
    sortType,
    columnMap: effectiveColumnMap,
    callerName: (config as any)?.callerName || (config as any)?.metadata?.callerName,
    skipLookupContext: true,
  });

  const isFetchingOptions =
    isLoadingOptions || isAwaitingReferenceUrl || isLoadingQueryParams;

  const resolvedOptions =
    effectiveSchemaId || schemaId || effectiveSourceUrl ? fetchedOptions : options;
  const sizeClasses = {
    sm: 'h-8',
    md: 'h-10',
    lg: 'h-12',
  };

  const selectClasses = cn(
    selectTriggerBaseClasses,
    sizeClasses[size],
    'text-xs leading-none shadow-none',
    error && selectErrorBorderClasses,
    readOnlyVisualClasses,
    className
  );

  const fieldName = config?.name || 'unknown';
  const storeLanguage = useLanguageStore((s) => s.language);
  const selectDefaultLang = getDefaultLanguage();
  const selectLang = storeLanguage || selectDefaultLang;
  const fieldLabel = resolveDisplayLabel(config?.label, selectLang, selectDefaultLang);
  const metadataInputPlaceholder =
    typeof (config as any)?.metadata?.inputPlaceholder === 'string'
      ? String((config as any).metadata.inputPlaceholder).trim()
      : '';
  // Footer/compact fields: FormElementFactory renders the caption above; keep trigger placeholder generic.
  const usesExternalCompactLabel =
    !fieldLabel &&
    Boolean(metadataInputPlaceholder) &&
    ((config as any)?.useInputPlaceholder === true || (config as any)?.label === '');
  const fieldPlaceholder =
    resolveDisplayLabel(
      placeholder ||
        (usesExternalCompactLabel ? undefined : metadataInputPlaceholder) ||
        config?.placeholder,
      selectLang,
      selectDefaultLang,
    ) || getT(TRANSLATION_KEYS.PLACEHOLDER_SELECT_OPTION, selectLang, selectDefaultLang);

  const renderNotApplicableSwitch = () =>
    showNotApplicableSwitch ? (
      <KeyValueNotApplicableSwitch
        id={`na-switch-${fieldName}`}
        checked={isNotApplicable}
        disabled={isDisabled || isReadOnly}
        hasContent={hasSelectableContent}
        onEnable={handleEnableNotApplicable}
        onDisable={handleDisableNotApplicable}
      />
    ) : null;

  const renderFieldLabel = () => {
    if (!fieldLabel && !showNotApplicableSwitch) return null;
    return (
      <div className="mb-1 flex min-w-0 items-center justify-between gap-2">
        {fieldLabel ? (
          <label
            htmlFor={fieldName}
            className={cn(
              getLabelClasses({ error: Boolean(error), required: Boolean(required) }),
              'mb-0 min-w-0 flex-1 text-xs',
            )}
          >
            {fieldLabel}
          </label>
        ) : (
          <span className="min-w-0 flex-1" />
        )}
        {renderNotApplicableSwitch()}
      </div>
    );
  };

  const renderErrorMessage = (message?: string) =>
    message ? (
      <p className={cn(errorTextClasses, 'text-xs')} role="alert">
        {message}
      </p>
    ) : null;


  const normalizedValueArray = useMemo(
    () => normalizeOptionArray(value),
    [value]
  );

  const normalizedOptions = useMemo(() => {
    const isFetching = Boolean(schemaId || effectiveSourceUrl || isAwaitingReferenceUrl);
    
    // Keep prior options visible while a background refresh runs.
    if (isFetching && isFetchingOptions && fetchedOptions.length === 0) {
      return [] as NormalizedOption[];
    }
    // If fetching and has error with no cached options, return empty array
    if (isFetching && optionsError && fetchedOptions.length === 0) {
      return [] as NormalizedOption[];
    }
    // If fetching and has options, they're already sorted by the hook
    if (isFetching && fetchedOptions.length > 0) {
      return fetchedOptions;
    }
    // If no resolved options, return empty array
    if (!resolvedOptions || resolvedOptions.length === 0) {
      return [] as NormalizedOption[];
    }
    // Otherwise, normalize the provided options (resolve localized labels to string)
    const normalized = normalizeOptionArray(resolvedOptions).map((opt) => ({
      ...opt,
      label: getOptionDisplayLabel(opt.label ?? opt.id, selectLang, selectDefaultLang) || (opt.id ?? ''),
    }));
    
    // Sort options based on sortType or sortAtoZ
    let sorted = normalized;
    if (sortType) {
      // Use sortType if specified (takes precedence)
      sorted = sortNormalizedOptions(normalized, sortType);
    } else if (sortAtoZ) {
      // Sort alphabetically A to Z
      sorted = [...normalized].sort((a, b) => {
        const labelA = getOptionDisplayLabel(a.label ?? a.id, selectLang, selectDefaultLang).toLowerCase();
        const labelB = getOptionDisplayLabel(b.label ?? b.id, selectLang, selectDefaultLang).toLowerCase();
        return labelA.localeCompare(labelB);
      });
    }
    // If sortAtoZ is false and sortType is null, keep original order (no sorting)
    
    return sorted;
  }, [resolvedOptions, schemaId, effectiveSourceUrl, isAwaitingReferenceUrl, fetchedOptions, isFetchingOptions, optionsError, sortType, sortAtoZ, selectLang, selectDefaultLang]);

  const configExcludeIds = (config as { excludeIds?: unknown } | undefined)?.excludeIds;
  const queryExcludeIds = effectiveQueryParams?.excludeIds;
  const excludeIdsFromConfig = useMemo(() => {
    const collected = new Set<string>();
    const push = (value: unknown) => {
      if (value == null) return;
      if (Array.isArray(value)) {
        value.forEach((entry) => {
          const id = String(entry).trim();
          if (id) collected.add(id);
        });
        return;
      }
      String(value)
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean)
        .forEach((id) => collected.add(id));
    };
    push(configExcludeIds);
    push(queryExcludeIds);
    return collected;
  }, [configExcludeIds, queryExcludeIds]);

  /**
   * Whitelist for selectable options.
   * - `undefined` (property absent): no restriction
   * - `[]`: show no options
   * - non-empty: only those ids
   */
  const configIncludeIds = (config as { includeIds?: unknown } | undefined)?.includeIds;
  const queryIncludeIds = effectiveQueryParams?.includeIds;
  const includeIdsRestriction = useMemo((): Set<string> | null => {
    const hasConfig = configIncludeIds !== undefined;
    const hasQuery = queryIncludeIds !== undefined;
    if (!hasConfig && !hasQuery) return null;

    const collected = new Set<string>();
    const push = (value: unknown) => {
      if (value == null) return;
      if (Array.isArray(value)) {
        value.forEach((entry) => {
          const id = String(entry).trim();
          if (id) collected.add(id);
        });
        return;
      }
      String(value)
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean)
        .forEach((id) => collected.add(id));
    };
    if (hasConfig) push(configIncludeIds);
    if (hasQuery) push(queryIncludeIds);
    return collected;
  }, [configIncludeIds, queryIncludeIds]);

  const selectableNormalizedOptions = useMemo(() => {
    const selectedIds = new Set(
      normalizedValueArray.map((opt) => opt.id).filter(Boolean) as string[],
    );
    return filterSelectOptionsByIds({
      options: normalizedOptions,
      includeIds: includeIdsRestriction,
      excludeIds: excludeIdsFromConfig,
      selectedIds,
    });
  }, [excludeIdsFromConfig, includeIdsRestriction, normalizedOptions, normalizedValueArray]);

  const normalizedOptionsLookup = useMemo(() => {
    const map = new Map<string, NormalizedOption>();
    normalizedOptions.forEach((opt) => {
      if (opt.id) {
        map.set(opt.id, opt);
      }
    });
    normalizedValueArray.forEach((opt) => {
      if (opt.id && !map.has(opt.id)) {
        map.set(opt.id, opt);
      }
    });
    return map;
  }, [normalizedOptions, normalizedValueArray]);
  const hasNormalizedOptions = normalizedOptions.length > 0;
  const usesProvidedOptions = options !== undefined;

  // Filter options based on search value (resolve labels so translation arrays never get .toLowerCase)
  const filteredOptions = useMemo(() => {
    if (!enableSearch || !searchValue.trim()) {
      return selectableNormalizedOptions;
    }
    const searchLower = searchValue.toLowerCase().trim();
    const matchedCategories = new Set<string>();

    selectableNormalizedOptions.forEach((opt) => {
      const categoryLabel = getOptionDisplayLabel((opt as any).category ?? opt.category ?? '', selectLang, selectDefaultLang)
        .toLowerCase()
        .trim();
      if (categoryLabel && categoryLabel.includes(searchLower)) {
        matchedCategories.add(categoryLabel);
      }
    });

    return selectableNormalizedOptions.filter((opt) => {
      const labelStr = getOptionDisplayLabel(opt.label ?? opt.id ?? '', selectLang, selectDefaultLang);
      const id = (opt.id || '').toLowerCase();
      const categoryLabel = getOptionDisplayLabel((opt as any).category ?? opt.category ?? '', selectLang, selectDefaultLang)
        .toLowerCase()
        .trim();
      if (categoryLabel && matchedCategories.has(categoryLabel)) {
        return true;
      }
      return labelStr.toLowerCase().includes(searchLower) || id.includes(searchLower);
    });
  }, [selectableNormalizedOptions, searchValue, enableSearch, selectLang, selectDefaultLang]);
  
  const validOptions = useMemo(() => {
    const seen = new Set<string>();
    const out: NormalizedOption[] = [];
    for (const opt of filteredOptions) {
      if (!opt.id || opt.id === '') continue;
      if (seen.has(opt.id)) continue;
      seen.add(opt.id);
      out.push(opt);
    }
    return out;
  }, [filteredOptions]);

  // Group options by category (only if enableGrouping is true).
  // Must be computed before navigableOptions so arrow keys follow on-screen order.
  const groupedOptions = useMemo(() => {
    if (!enableGrouping) {
      return { groups: {}, ungrouped: validOptions };
    }

    const groups: Record<string, NormalizedOption[]> = {};
    const ungrouped: NormalizedOption[] = [];

    validOptions.forEach((option) => {
      const rawCategory = (option as any).category ?? option.category;
      const category = getOptionDisplayLabel(rawCategory, selectLang, selectDefaultLang);
      if (category && category.trim()) {
        const categoryKey = category.trim();
        if (!groups[categoryKey]) {
          groups[categoryKey] = [];
        }
        groups[categoryKey].push(option);
      } else {
        ungrouped.push(option);
      }
    });

    // Sort groups by title unless caller preserves insertion order
    const groupEntries = Object.entries(groups);
    const sortedGroupEntries = sortGroups
      ? groupEntries.sort(([a], [b]) => a.localeCompare(b))
      : groupEntries;

    // Sort items within each group by label when A–Z sorting is on
    const sortedGroups: Record<string, NormalizedOption[]> = {};
    sortedGroupEntries.forEach(([category, options]) => {
      sortedGroups[category] = sortAtoZ
        ? [...options].sort((a, b) => {
            const labelA = getOptionDisplayLabel(
              a.label ?? a.id ?? '',
              selectLang,
              selectDefaultLang,
            ).toLowerCase();
            const labelB = getOptionDisplayLabel(
              b.label ?? b.id ?? '',
              selectLang,
              selectDefaultLang,
            ).toLowerCase();
            return labelA.localeCompare(labelB);
          })
        : options;
    });

    return { groups: sortedGroups, ungrouped };
  }, [validOptions, enableGrouping, sortGroups, sortAtoZ, selectLang, selectDefaultLang]);

  /** Flat list in the same order items are rendered (ungrouped → A–Z groups → A–Z labels). */
  const navigableOptions = useMemo(() => {
    const pick = (opts: NormalizedOption[]) =>
      opts.filter((opt) => !opt.disabled && Boolean(opt.id));

    const groupKeys = Object.keys(groupedOptions.groups);
    if (!enableGrouping || groupKeys.length === 0) {
      return pick(validOptions);
    }

    const ordered: NormalizedOption[] = [...pick(groupedOptions.ungrouped)];
    for (const key of groupKeys) {
      ordered.push(...pick(groupedOptions.groups[key] ?? []));
    }
    return ordered;
  }, [validOptions, enableGrouping, groupedOptions]);

  // After filter remounts, Radix typeahead often moves focus onto a SelectItem.
  // Pull focus back to the search field so fast typing does not drop characters.
  useLayoutEffect(() => {
    if (!isSelectOpen || !enableSearch || isTouchDevice) return;
    if (!searchInteractedRef.current && !searchValue) return;
    const frame = requestAnimationFrame(() => {
      focusSelectSearchInput(searchInputRef.current);
    });
    return () => cancelAnimationFrame(frame);
  }, [isSelectOpen, enableSearch, isTouchDevice, searchValue, navigableOptions.length]);

  const selectedNavigableIndex = useMemo(() => {
    const selectedId = extractFirstId(value);
    if (selectedId === '' || selectedId == null) return -1;
    return navigableOptions.findIndex((opt) => String(opt.id) === String(selectedId));
  }, [value, navigableOptions]);

  React.useEffect(() => {
    if (!isSelectOpen || !enableSearch) {
      setHighlightIndex(-1);
      return;
    }
    setHighlightIndex((prev) => {
      if (navigableOptions.length === 0) return -1;
      // Fresh open (highlight was cleared on close): start on the current selection.
      if (prev < 0) {
        return selectedNavigableIndex >= 0 ? selectedNavigableIndex : 0;
      }
      if (prev < navigableOptions.length) return prev;
      return selectedNavigableIndex >= 0 ? selectedNavigableIndex : 0;
    });
  }, [
    searchValue,
    navigableOptions.length,
    isSelectOpen,
    enableSearch,
    selectedNavigableIndex,
  ]);

  const highlightedOptionId = navigableOptions[highlightIndex]?.id;

  React.useEffect(() => {
    if (!highlightedOptionId || !isSelectOpen) return;
    const el = selectContentRef.current?.querySelector<HTMLElement>(
      `[data-select-nav-id="${String(highlightedOptionId).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`,
    );
    el?.scrollIntoView({ block: 'nearest' });
  }, [highlightedOptionId, isSelectOpen]);

  // When options load with calculationValue (e.g. SOD parameter-items) but the
  // current form value only has id/label, backfill the score so formulas/RPN work.
  const scoreBackfillSigRef = React.useRef<string>('');
  React.useEffect(() => {
    if (isNotApplicable || isInteractionBlocked) return;
    if (!onNormalizedChange && !onChange) return;
    if (!normalizedOptions.length || !normalizedValueArray.length) return;

    let changed = false;
    const next = normalizedValueArray.map((current) => {
      if (normalizePickerCalculationValue(current.calculationValue) !== undefined) {
        return current;
      }
      const matched = normalizedOptions.find(
        (opt) => String(opt.id) === String(current.id),
      );
      const calculationValue = normalizePickerCalculationValue(
        (matched as { calculationValue?: unknown } | undefined)?.calculationValue,
      );
      if (calculationValue === undefined || !matched) return current;
      changed = true;
      return { ...current, ...matched, calculationValue };
    });
    if (!changed) return;

    const sig = JSON.stringify(
      next.map((item) => ({
        id: item.id,
        calculationValue: (item as { calculationValue?: unknown }).calculationValue,
      })),
    );
    if (sig === scoreBackfillSigRef.current) return;
    scoreBackfillSigRef.current = sig;

    if (onNormalizedChange) {
      onNormalizedChange(next);
      return;
    }
    onChange?.(next);
  }, [
    isNotApplicable,
    isInteractionBlocked,
    normalizedOptions,
    normalizedValueArray,
    onChange,
    onNormalizedChange,
  ]);

  // Calculate fallback select value for default behavior (must be before any conditional returns).
  // Use "" (not undefined) so a controlled Radix Select can reset to the placeholder after clear.
  const fallbackSelectValue = React.useMemo(() => {
    const extracted = extractFirstId(value);
    return extracted === '' || extracted === undefined || extracted === null
      ? ''
      : String(extracted);
  }, [value]);

  // Check if color is a valid badge variant, custom color, or Tailwind classes
  const isValidBadgeVariant = (color?: string): boolean => {
    if (!color) return false;
    // Use getValidBadgeVariant to check if it's a valid badge variant
    // The function returns the color if valid, or 'outline' as fallback for invalid colors
    const variant = getValidBadgeVariant(color);
    // If the variant matches the input, it's a valid variant (including 'outline' itself)
    return variant === color;
  };

  const isHexColor = (color: string): boolean => {
    return color.startsWith('#');
  };

  const isTailwindClasses = (color: string): boolean => {
    // Check if it contains Tailwind class patterns
    return color.includes('bg-') || 
           color.includes('text-') || 
           color.includes('border-') ||
           color.includes('rounded-') ||
           /^[a-z]+-[a-z0-9-]+/.test(color); // Matches Tailwind class patterns like bg-red-400
  };

  // Resolve option label (handles translation arrays and API localized fields e.g. company name)
  const optionLabel = (option: NormalizedOption) =>
    getOptionDisplayLabel(option.label ?? option.id ?? '', selectLang, selectDefaultLang);

  const highlightLabel = (text: string) =>
    renderHighlightedText(text, searchValue, SELECT_HIGHLIGHT_CLASS, { dir: 'auto' });

  const renderTruncatableLabel = (
    text: string,
    highlight = false,
    { compact = false }: { compact?: boolean } = {},
  ) => {
    const content = highlight ? highlightLabel(text) : text;
    // Trigger chips must stay single-line; wrap looks broken in narrow footers.
    if (truncateOptionLabels || compact) {
      return (
        <span
          className="block min-w-0 flex-1 truncate whitespace-nowrap text-start leading-5"
          dir="auto"
          title={text}
        >
          {content}
        </span>
      );
    }
    return (
      <span className="leading-5" dir="auto">
        {content}
      </span>
    );
  };

  // Render badge or custom colored badge
  const renderBadgeContent = (
    option: NormalizedOption,
    highlightSearch = false,
    compactTrailing = false,
  ) => {
    // Add pointer-events-none to nested elements to ensure clicks propagate to SelectItem
    const pointerEventsNone = 'pointer-events-none';
    const label = optionLabel(option);
    const flagCode = option.flagCode as string | undefined;
    const trailingPreview = (option as SelectOption).trailingPreview;
    const trailingPreviewNode =
      compactTrailing &&
      React.isValidElement(trailingPreview) &&
      typeof trailingPreview.type !== 'string'
        ? React.cloneElement(
            trailingPreview as React.ReactElement<{ compact?: boolean }>,
            { compact: true },
          )
        : trailingPreview;
    const trailingPreviewEl =
      trailingPreview != null ? (
        <span className="ms-1 inline-flex shrink-0 items-center">
          {trailingPreviewNode}
        </span>
      ) : null;
    const optionLevelCodes = Array.isArray((option as SelectOption).levelCodes)
      ? (option as SelectOption).levelCodes!.filter((code) => Number.isFinite(code))
      : [];
    const inlineLevelCodesEl =
      optionLevelCodes.length > 0 ? (
        <span
          className={cn(
            `inline-flex items-center gap-0.5 border-s border-current/20 ps-1 ms-0.5 text-[10px] font-semibold opacity-90 ${pointerEventsNone}`,
          )}
        >
          {optionLevelCodes.map((code) => (
            <span key={code}>L{code}</span>
          ))}
        </span>
      ) : null;
    const previewEl =
      (option as any).preview != null ? (
        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center text-slate-700 dark:text-slate-200">
          {(option as any).preview}
        </span>
      ) : null;
    const iconEl = flagCode ? (
      <span
        className={`fi fi-${flagCode.toLowerCase()} inline-block overflow-hidden rounded shrink-0`}
        style={{ width: '1rem', height: '0.75rem' }}
        aria-hidden
      />
    ) : previewEl ? (
      previewEl
    ) : option.icon ? (
      <IconRenderer iconName={option.icon} className="h-4 w-4 shrink-0" />
    ) : null;

    const rowWrap = cn(
      (truncateOptionLabels || compactTrailing) && 'min-w-0 w-full max-w-full overflow-hidden'
    );
    const chipOverflow = (truncateOptionLabels || compactTrailing) && 'overflow-hidden';
    const labelNode = renderTruncatableLabel(label, highlightSearch, {
      compact: compactTrailing,
    });

    if (!option.color) {
      const leadingGraphic =
        flagCode ? (
          <span
            className={`fi fi-${flagCode.toLowerCase()} inline-block overflow-hidden rounded shrink-0`}
            style={{ width: '1.25rem', height: '0.9375rem' }}
            aria-hidden
          />
        ) : previewEl ? (
          previewEl
        ) : option.icon ? (
          <IconRenderer iconName={option.icon} className="h-5 w-5 shrink-0" />
        ) : null;

      return (
        <div className={cn(`flex min-w-0 w-full items-center gap-2 ${pointerEventsNone}`, rowWrap)}>
          {labelNode}
          {inlineLevelCodesEl}
          {leadingGraphic ? (
            <span className="ms-auto inline-flex shrink-0 items-center">{leadingGraphic}</span>
          ) : null}
          {trailingPreviewEl}
        </div>
      );
    }

    // Check badge variant
    if (isValidBadgeVariant(option.color)) {
      return (
        <div className={cn(`flex min-w-0 max-w-full items-center gap-1.5 ${pointerEventsNone}`, rowWrap)}>
          <Badge
            variant={option.color as any}
            className={cn(
              'inline-flex min-w-0 max-w-full flex-nowrap items-center gap-1.5 whitespace-nowrap px-2 leading-none',
              compactTrailing ? 'py-0' : 'py-0.5',
              chipOverflow,
            )}
          >
            {iconEl}
            {labelNode}
            {inlineLevelCodesEl}
          </Badge>
          {trailingPreviewEl}
        </div>
      );
    }

    // Tailwind classes - render with custom classes
    if (isTailwindClasses(option.color)) {
      // Check if text color is already specified, if not add a default
      const hasTextColor = option.color.includes('text-');
      const defaultTextColor = hasTextColor ? '' : 'text-white';
      
      return (
        <div className={cn(`flex min-w-0 max-w-full items-center gap-1.5 ${pointerEventsNone}`, rowWrap)}>
          <div
            className={cn(
              `inline-flex min-w-0 max-w-full flex-nowrap items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${defaultTextColor} ${option.color}`,
              chipOverflow,
            )}
          >
            {iconEl}
            {labelNode}
            {inlineLevelCodesEl}
          </div>
          {trailingPreviewEl}
        </div>
      );
    }

    // Hex color - render with inline styles
    if (isHexColor(option.color)) {
      return (
        <div className={cn(`flex min-w-0 max-w-full items-center gap-1.5 ${pointerEventsNone}`, rowWrap)}>
          <div 
            className={cn(
              'inline-flex min-w-0 max-w-full flex-nowrap items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium',
              chipOverflow,
            )}
            style={{ backgroundColor: option.color, color: '#fff', border: 'none' }}
          >
            {iconEl}
            {labelNode}
            {inlineLevelCodesEl}
          </div>
          {trailingPreviewEl}
        </div>
      );
    }

    // Fallback - just render with color as className
    return (
      <div className={cn(`flex min-w-0 max-w-full items-center gap-1.5 ${pointerEventsNone}`, rowWrap)}>
        <div
          className={cn(
            `inline-flex min-w-0 max-w-full flex-nowrap items-center gap-1.5 whitespace-nowrap px-2 py-0.5 ${option.color}`,
            chipOverflow,
          )}
        >
          {iconEl}
          {labelNode}
          {inlineLevelCodesEl}
        </div>
        {trailingPreviewEl}
      </div>
    );
  };

  // Show loading state only on first fetch (keep labels while refreshing).
  if (
    (schemaId || effectiveSourceUrl || isAwaitingReferenceUrl) &&
    isFetchingOptions &&
    fetchedOptions.length === 0
  ) {
    return (
      <div className="w-full">
        {renderFieldLabel()}
        <div className={cn(selectClasses, 'flex items-center justify-center text-slate-500 dark:text-slate-400')}>
          {getT(TRANSLATION_KEYS.MESSAGE_LOADING_OPTIONS, language, defaultLang)}
        </div>
        {renderErrorMessage(optionsError ?? undefined)}
        {renderErrorMessage(error)}
      </div>
    );
  }

  // Show error state if fetching from schemaId or sourceUrl failed
  if ((schemaId || effectiveSourceUrl) && optionsError) {
    return (
      <div className="w-full">
        {renderFieldLabel()}
        <div className={cn(selectClasses, 'flex items-center justify-center text-red-500 dark:text-red-400 border-red-300 dark:border-red-700')}>
          {optionsError}
        </div>
        {renderErrorMessage(error)}
      </div>
    );
  }

  // If options are provided, render them with badges
  const normalizedCurrentValue = isNotApplicable ? undefined : extractFirstId(value);
  const normalizedValueEntry = isNotApplicable ? undefined : normalizedValueArray[0];

  if (hasNormalizedOptions || usesProvidedOptions) {
    const normalizedCurrentValueKey =
      normalizedCurrentValue == null ? '' : String(normalizedCurrentValue).trim().toLowerCase();
    const selectedOption = normalizedOptions.find((opt) => {
      const optId = opt.id == null ? '' : String(opt.id).trim().toLowerCase();
      const optValue = (opt as any).value == null ? '' : String((opt as any).value).trim().toLowerCase();
      return (optId !== '' && optId === normalizedCurrentValueKey) || (optValue !== '' && optValue === normalizedCurrentValueKey);
    });
    // Keep controlled when `value` is set, even before options finish loading or when value is not in the list yet.
    // Empty string (not undefined) is required so clear resets the trigger to the placeholder.
    // N.A uses sentinel -1 on the form value but an empty Radix value so we do not match a fake option.
    const selectValue = isNotApplicable
      ? ''
      : selectedOption?.id != null && String(selectedOption.id) !== ''
        ? String(selectedOption.id)
        : normalizedCurrentValue === '' || normalizedCurrentValue === undefined || normalizedCurrentValue === null
          ? ''
          : String(normalizedCurrentValue);
    const lookupDisplayOption =
      normalizedCurrentValueKey !== ''
        ? normalizedOptionsLookup.get(String(normalizedCurrentValue)) ||
          Array.from(normalizedOptionsLookup.entries()).find(([key]) => key.trim().toLowerCase() === normalizedCurrentValueKey)?.[1]
        : undefined;
    const displayOption =
      selectedOption ??
      lookupDisplayOption ??
      (normalizedValueEntry
        ? {
            ...normalizedValueEntry,
            label: getOptionDisplayLabel(normalizedValueEntry.label ?? normalizedValueEntry.id, selectLang, selectDefaultLang) || normalizedValueEntry.id,
          }
        : undefined);

    const handleRadixChange = (selectedId: string) => {
      // Only treat clear/reselect as intentional while the menu is open. Under task-inbox
      // flow+BR merge, options remount/refetch and Radix can emit '' or re-emit the current
      // id while the list is empty — writing [] then wiped sibling impact selects that share
      // the same parameter-item option id (e.g. all "Low").
      const menuOpenForGesture = isSelectOpen || controlledOpen;
      if (!selectedId) {
        if (!menuOpenForGesture) {
          return;
        }
        if (onValueChange) onValueChange('');
        if (onNormalizedChange) onNormalizedChange([]);
        isManuallyClosingRef.current = true;
        setIsSelectOpen(false);
        setControlledOpen(false);
        if (enableSearch) setSearchValue('');
        onOpenChange?.(false);
        setTimeout(() => {
          isManuallyClosingRef.current = false;
        }, 100);
        return;
      }

      // Closed-menu re-emit of the current id — keep form state untouched.
      if (!menuOpenForGesture && selectValue && selectedId === String(selectValue)) {
        return;
      }

      const isReselect =
        menuOpenForGesture && Boolean(selectValue) && selectedId === String(selectValue);
      if (isReselect) {
        if (onValueChange) onValueChange('');
        if (onNormalizedChange) onNormalizedChange([]);
        isManuallyClosingRef.current = true;
        setIsSelectOpen(false);
        setControlledOpen(false);
        if (enableSearch) setSearchValue('');
        onOpenChange?.(false);
        setTimeout(() => {
          isManuallyClosingRef.current = false;
        }, 100);
        return;
      }

      // Don't clear search here - let handleOpenChange do it when closing
      // This prevents showing all items again before the select closes
      if (onValueChange) {
        onValueChange(selectedId);
      }
      if (onNormalizedChange) {
        const matched = normalizedOptions.find((opt) => String(opt.id) === String(selectedId));
        // Never write [] when we have an id — options may still be loading/filtered.
        onNormalizedChange(
          matched
            ? [matched]
            : [{ id: selectedId, label: selectedId, value: selectedId }],
        );
      }
      // Close the select immediately after selection
      // Mark that we're manually closing to prevent double-closing
      isManuallyClosingRef.current = true;
      setIsSelectOpen(false);
      setControlledOpen(false);
      // Clear search when closing
      if (enableSearch) {
        setSearchValue('');
      }
      onOpenChange?.(false);
      // Reset the flag after a short delay
      setTimeout(() => {
        isManuallyClosingRef.current = false;
      }, 100);
    };
    
    // Clear search when select closes, focus search input when opens
    const handleOpenChange = (open: boolean) => {
      // If we're manually closing, skip this handler to prevent double-closing
      if (!open && isManuallyClosingRef.current) {
        return;
      }

      const searchStillActive =
        enableSearch &&
        (searchInteractedRef.current ||
          document.activeElement === searchInputRef.current ||
          searchInputRef.current?.contains(document.activeElement));

      // On touch / soft-keyboard: keep open while search is active or viewport is resizing
      if (
        !open &&
        enableSearch &&
        (isKeyboardOpeningRef.current ||
          isKeyboardClosingRef.current ||
          (isTouchDevice && searchStillActive))
      ) {
        setControlledOpen(true);
        setIsSelectOpen(true);
        if (isKeyboardOpeningRef.current) {
          setTimeout(() => {
            isKeyboardOpeningRef.current = false;
          }, 800);
        }
        if (isKeyboardClosingRef.current) {
          setTimeout(() => {
            isKeyboardClosingRef.current = false;
          }, 800);
        }
        return;
      }
      
      setIsSelectOpen(open);
      setControlledOpen(open ? true : false); // Use controlled when open, false when closed
      // Only clear search when select is actually closed (not due to keyboard closing)
      if (!open && enableSearch && !isKeyboardClosingRef.current) {
        setSearchValue('');
        setHighlightIndex(-1);
        searchInteractedRef.current = false;
        isKeyboardOpeningRef.current = false;
        isKeyboardClosingRef.current = false;
      }
      if (open && enableSearch) {
        const selectedId = String(selectValue ?? '').trim();
        const idx = selectedId
          ? navigableOptions.findIndex((opt) => String(opt.id) === selectedId)
          : -1;
        setHighlightIndex(
          idx >= 0 ? idx : navigableOptions.length > 0 ? 0 : -1,
        );
      }
      // Only focus on non-touch devices
      // On touch devices, let user manually tap the search input to open keyboard
      if (open && enableSearch && searchInputRef.current && !isTouchDevice) {
        setTimeout(() => {
          focusSelectSearchInput(searchInputRef.current);
        }, 0);
      }
      onOpenChange?.(open);
    };

    const moveHighlight = (delta: number) => {
      if (navigableOptions.length === 0) {
        setHighlightIndex(-1);
        return;
      }
      setHighlightIndex((prev) => {
        const start = prev < 0 ? (delta > 0 ? -1 : 0) : prev;
        const next = start + delta;
        if (next < 0) return navigableOptions.length - 1;
        if (next >= navigableOptions.length) return 0;
        return next;
      });
    };

    const selectHighlightedOption = () => {
      const option = navigableOptions[highlightIndex];
      if (!option?.id) return false;
      handleRadixChange(String(option.id));
      return true;
    };

    const optionNavIndex = (optionId: string | undefined) => {
      if (!optionId) return -1;
      return navigableOptions.findIndex((opt) => String(opt.id) === String(optionId));
    };

    const optionItemClassName = (option: NormalizedOption) =>
      cn(
        'text-xs leading-5',
        // Keep highlighted row clear of sticky group labels when scrolling with arrows.
        enableGrouping && enableSearch ? 'scroll-mt-7' : undefined,
        truncateOptionLabels ? 'min-w-0 overflow-hidden' : undefined,
        enableSearch &&
          optionNavIndex(option.id) === highlightIndex &&
          'bg-violet-50 text-violet-900 dark:bg-violet-900/30 dark:text-violet-200',
      );

    const clearSelection = () => {
      if (onValueChange) onValueChange('');
      if (onNormalizedChange) onNormalizedChange([]);
      isManuallyClosingRef.current = true;
      setIsSelectOpen(false);
      setControlledOpen(false);
      if (enableSearch) {
        setSearchValue('');
      }
      onOpenChange?.(false);
      setTimeout(() => {
        isManuallyClosingRef.current = false;
      }, 100);
    };

    const showClearButton =
      allowClear &&
      !isInteractionBlocked &&
      String(selectValue ?? '').trim() !== '';

    const selectedTooltip =
      truncateOptionLabels && displayOption ? optionLabel(displayOption) : undefined;
    const radixOpenStateProps = enableSearch
      ? ({
          open: controlledOpen,
          onOpenChange: handleOpenChange,
        } as const)
      : ({
          onOpenChange,
        } as const);

    const suppressRadixTypeaheadOnKeyDown = enableSearch
      ? (event: React.KeyboardEvent) => {
          if (!shouldSuppressRadixTypeahead(event)) return;
          const target = event.target as HTMLElement | null;
          // Capture runs on Content before the input; never cancel keys destined for search.
          if (
            target === searchInputRef.current ||
            target?.tagName === 'INPUT' ||
            target?.closest?.('[data-search-container]')
          ) {
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          searchInteractedRef.current = true;
          focusSelectSearchInput(searchInputRef.current);
        }
      : undefined;

    const animateSelectOptions = animateOptions ?? !enableSearch;

    return (
      <div className={cn('w-full', isNotApplicable && 'opacity-50')}>
        {renderFieldLabel()}
        <RadixSelect
          value={selectValue}
          onValueChange={handleRadixChange}
          disabled={isInteractionBlocked}
          {...radixOpenStateProps}
          dir={rtl ? 'rtl' : undefined}
          {...safeProps}
        >
          <SelectTrigger
            className={cn(selectClasses, 'gap-1.5')}
            id={fieldName}
            title={selectedTooltip}
            onBlur={onBlur}
            onFocus={onFocus}
          >
            <div
              className={cn(
                'flex h-full min-w-0 flex-1 items-center overflow-hidden leading-5',
                truncateOptionLabels && 'w-full max-w-full'
              )}
            >
              <SelectValue
                placeholder={isNotApplicable ? notApplicableLabel : fieldPlaceholder}
                className="block min-w-0 flex-1 overflow-hidden leading-5 data-placeholder:text-slate-400 dark:data-placeholder:text-slate-400"
              >
                {isNotApplicable
                  ? notApplicableLabel
                  : selectValue && displayOption
                    ? renderBadgeContent(displayOption, false, true)
                    : null}
              </SelectValue>
            </div>
            {showClearButton ? (
              <SelectClearAffordance ariaLabel={clearSelectionAriaLabel} onClear={clearSelection} />
            ) : null}
          </SelectTrigger>
          <SelectContent
            ref={selectContentRef}
            className={cn('text-xs leading-5', contentClassName)}
            onKeyDownCapture={suppressRadixTypeaheadOnKeyDown}
            onKeyDown={suppressRadixTypeaheadOnKeyDown}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
            }}
            onPointerDownOutside={(e) => {
              if (!enableSearch || !isTouchDevice) return;
              const target = e.target as HTMLElement | null;
              if (target?.closest?.('[data-search-container]')) {
                e.preventDefault();
              }
            }}
            searchSlot={
              enableSearch ? (
                <div 
                  data-search-container
                  className="px-2 py-2"
                  dir={rtl ? 'rtl' : undefined}
                  onKeyDownCapture={(e) => {
                    // Only stop bubbling to Radix — never preventDefault or the input cannot type.
                    if (
                      (e.target === searchInputRef.current || (e.target as HTMLElement).tagName === 'INPUT') &&
                      shouldSuppressRadixTypeahead(e)
                    ) {
                      e.stopPropagation();
                    }
                  }}
                  onKeyUpCapture={(e) => {
                    if (e.target === searchInputRef.current || (e.target as HTMLElement).tagName === 'INPUT') {
                      e.stopPropagation();
                    }
                  }}
                  onTouchStart={(e) => {
                    e.stopPropagation();
                    searchInteractedRef.current = true;
                  }}
                  onTouchEnd={(e) => {
                    e.stopPropagation();
                  }}
                >
                  <div className="relative">
                    <Search className="absolute start-2 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 pointer-events-none dark:text-slate-500" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      inputMode="search"
                      autoComplete="off"
                      autoCorrect="off"
                      spellCheck={false}
                      dir={rtl ? 'rtl' : undefined}
                      value={searchValue}
                      onChange={(e) => {
                        searchInteractedRef.current = true;
                        setSearchValue(e.target.value);
                        setControlledOpen(true);
                        setIsSelectOpen(true);
                      }}
                      onInput={() => {
                        searchInteractedRef.current = true;
                        setControlledOpen(true);
                        setIsSelectOpen(true);
                      }}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          moveHighlight(1);
                          return;
                        }
                        if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          moveHighlight(-1);
                          return;
                        }
                        if (e.key === 'Home' && navigableOptions.length > 0) {
                          e.preventDefault();
                          setHighlightIndex(0);
                          return;
                        }
                        if (e.key === 'End' && navigableOptions.length > 0) {
                          e.preventDefault();
                          setHighlightIndex(navigableOptions.length - 1);
                          return;
                        }
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (!selectHighlightedOption() && navigableOptions[0]?.id) {
                            handleRadixChange(String(navigableOptions[0].id));
                          }
                          return;
                        }
                        if (e.key === 'Tab') {
                          if (highlightIndex >= 0 && navigableOptions[highlightIndex]?.id) {
                            e.preventDefault();
                            selectHighlightedOption();
                          }
                          return;
                        }
                        if (e.key === 'Escape' && searchValue) {
                          e.preventDefault();
                          e.stopPropagation();
                          setSearchValue('');
                        }
                      }}
                      onKeyDownCapture={(e) => {
                        // stopPropagation only — preventDefault would block character input.
                        if (shouldSuppressRadixTypeahead(e)) {
                          e.stopPropagation();
                        }
                      }}
                      onKeyUp={(e) => {
                        e.stopPropagation();
                      }}
                      onKeyUpCapture={(e) => {
                        e.stopPropagation();
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        searchInteractedRef.current = true;
                      }}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                      }}
                      onTouchStart={(e) => {
                        e.stopPropagation();
                        isKeyboardOpeningRef.current = true;
                        searchInteractedRef.current = true;
                      }}
                      onTouchEnd={(e) => {
                        e.stopPropagation();
                      }}
                      onFocus={(e) => {
                        e.stopPropagation();
                        searchInteractedRef.current = true;
                        setControlledOpen(true);
                        setIsSelectOpen(true);
                        scrollInputIntoView(e.currentTarget, { delay: 150 });
                      }}
                      onBlur={(e) => {
                        e.stopPropagation();
                        const related = e.relatedTarget as HTMLElement | null;
                        if (related?.closest?.('[data-radix-select-content]')) {
                          // Radix moved focus onto an item while filtering — reclaim search focus.
                          if (!isTouchDevice && (searchInteractedRef.current || searchValue)) {
                            requestAnimationFrame(() => {
                              focusSelectSearchInput(searchInputRef.current);
                            });
                          }
                          return;
                        }
                        window.setTimeout(() => {
                          if (document.activeElement !== searchInputRef.current) {
                            searchInteractedRef.current = false;
                          }
                        }, 250);
                      }}
                      placeholder={placeholderSearchOptions}
                      className="w-full py-1.5 ps-8 pe-8 text-xs leading-5 border border-slate-300 rounded-md bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300 focus:border-slate-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-700 dark:focus:ring-slate-500 dark:focus:border-slate-400"
                    />
                    {searchValue && (
                      <button
                        type="button"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
          setSearchValue('');
                          searchInteractedRef.current = true;
                          requestAnimationFrame(() => {
                            searchInputRef.current?.focus();
                          });
                        }}
                        className="absolute end-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none dark:text-slate-500 dark:hover:text-slate-300"
                        aria-label="Clear search"
                      >
                        <svg
                          className="h-3.5 w-3.5"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M6 18L18 6M6 6l12 12"
                          />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              ) : undefined
            }
          >
            {validOptions.length === 0 && searchValue ? (
              <div className="px-2 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                {noOptionsFoundLabel}
              </div>
            ) : enableGrouping && Object.keys(groupedOptions.groups).length > 0 ? (
              <>
                {/* Render ungrouped options first */}
                {groupedOptions.ungrouped.length > 0 && (
                  <>
                    {groupedOptions.ungrouped.map((option, index) => (
              <SelectOptionMotionWrapper
                key={option.id ?? String(index)}
                index={index}
                animateOptions={animateSelectOptions}
              >
                <SelectItem
                  value={option.id as string}
                  disabled={option.disabled}
                  data-select-nav-id={option.id}
                  className={optionItemClassName(option)}
                  title={truncateOptionLabels ? optionLabel(option) : undefined}
                >
                  {renderBadgeContent(option)}
                </SelectItem>
              </SelectOptionMotionWrapper>
            ))}
                  </>
                )}
                {/* Render grouped options - sorted by category title.
                    Do not wrap SelectGroup in motion/transform parents — that breaks sticky labels. */}
                {Object.entries(groupedOptions.groups).map(([category, options], groupIndex) => (
                  <SelectGroup key={category}>
                    <SelectLabel
                      className="sticky top-0 z-40 -mx-1 my-0! gap-1.5 rounded-none! border-b border-slate-200 bg-slate-100 px-3 py-1.5 text-xs leading-4 shadow-none dark:border-slate-700 dark:bg-slate-800"
                      icon={<IconRenderer iconName="Folder" className="h-3 w-3 shrink-0" />}
                    >
                      {enableSearch && searchValue.trim()
                        ? highlightLabel(category)
                        : category}
                    </SelectLabel>
                    {options.map((option, index) => (
                      <SelectOptionMotionWrapper
                        key={option.id ?? `${category}-${index}`}
                        index={groupedOptions.ungrouped.length + groupIndex * 10 + index}
                        animateOptions={animateSelectOptions}
                      >
                        <SelectItem
                          value={option.id as string}
                          disabled={option.disabled}
                          data-select-nav-id={option.id}
                          className={optionItemClassName(option)}
                          title={truncateOptionLabels ? optionLabel(option) : undefined}
                        >
                          {renderBadgeContent(option, true)}
                        </SelectItem>
                      </SelectOptionMotionWrapper>
                    ))}
                  </SelectGroup>
                ))}
              </>
            ) : (
              /* Render all options directly when grouping is disabled or no categories */
              validOptions.map((option, index) => (
                <SelectOptionMotionWrapper
                  key={option.id ?? String(index)}
                  index={index}
                  animateOptions={animateSelectOptions}
                >
                  <SelectItem
                    value={option.id as string}
                    disabled={option.disabled}
                    data-select-nav-id={option.id}
                    className={optionItemClassName(option)}
                    title={truncateOptionLabels ? optionLabel(option) : undefined}
                  >
                    {renderBadgeContent(option, true)}
                  </SelectItem>
                </SelectOptionMotionWrapper>
              ))
            )}
          </SelectContent>
        </RadixSelect>
        {error && renderErrorMessage(error)}
      </div>
    );
  }

  // Default behavior for children
  const clearFallbackSelection = () => {
    onValueChange?.('');
    onNormalizedChange?.([]);
  };

  const showClearFallback =
    allowClear &&
    !isInteractionBlocked &&
    String(fallbackSelectValue ?? '').trim() !== '';

  return (
    <div className={cn('w-full', isNotApplicable && 'opacity-50')}>
      {renderFieldLabel()}
      <RadixSelect
        value={isNotApplicable ? '' : fallbackSelectValue}
        onValueChange={onValueChange}
        dir={rtl ? 'rtl' : undefined}
        disabled={isInteractionBlocked}
        {...safeProps}
      >
        <SelectTrigger
          className={cn(selectClasses, 'gap-1.5')}
          id={fieldName}
          onBlur={onBlur}
          onFocus={onFocus}
        >
          <div className="flex h-full min-w-0 flex-1 items-center overflow-hidden leading-none">
            <SelectValue
              placeholder={isNotApplicable ? notApplicableLabel : fieldPlaceholder}
              className="leading-none data-placeholder:text-slate-400 dark:data-placeholder:text-slate-400"
            >
              {isNotApplicable ? notApplicableLabel : null}
            </SelectValue>
          </div>
          {showClearFallback ? (
            <SelectClearAffordance ariaLabel={clearSelectionAriaLabel} onClear={clearFallbackSelection} />
          ) : null}
        </SelectTrigger>
        <SelectContent>
          {React.Children.map(children, (child, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{
                duration: 0.2,
                delay: Math.min(
                  index * UI_PARAMS.CARD_INDEX_DELAY.STEP,
                  UI_PARAMS.CARD_INDEX_DELAY.SKELETON_MAX
                ),
                ease: 'easeOut',
              }}
            >
              {child}
            </motion.div>
          ))}
        </SelectContent>
      </RadixSelect>
      {error && renderErrorMessage(error)}
    </div>
  );
};

// Export sub-components for convenience
export { SelectContent, SelectItem, SelectTrigger, SelectValue };

Select.displayName = 'Select';
