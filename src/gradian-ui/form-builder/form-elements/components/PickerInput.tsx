'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { PopupPicker } from './PopupPicker';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { getValueByRole, getSingleValueByRole } from '../utils/field-resolver';
import { resolvePickerItemRawTitleChain } from '../utils/picker-item-title';
import { NormalizedOption, normalizeOptionArray, extractFirstId } from '../utils/option-normalizer';
import { Search, ScanLine, X } from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { BarcodeScannerWrapper } from '@/gradian-ui/barcode-management';
import type { ScannedBarcode } from '@/gradian-ui/barcode-management';
import {
  entityIdsToPickerOptions,
  resolveScannedPickerIds,
} from '../utils/picker-barcode-scan.util';
import { cn } from '@/gradian-ui/shared/utils';
import { cacheSchemaClientSide } from '@/gradian-ui/schema-manager/utils/schema-client-cache';
import { getSchemaWithClientCache } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import {
  getLabelClasses,
  errorTextClasses,
  segmentedFieldTrackClasses,
  segmentedFieldTrackBaseOnlyClasses,
  segmentedFieldTrackWrappableClasses,
  segmentedFieldTrackDisabledClasses,
  segmentedFieldChipClasses,
  segmentedFieldTrackActionClasses,
  segmentedFieldTrackInputClasses,
} from '../utils/field-styles';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { getValidBadgeVariant } from '@/gradian-ui/data-display/utils/badge-variant-mapper';
import { resolveOptionItemUrl } from '@/gradian-ui/data-display/table/utils/badge-entity-navigation.util';
import { CodeBadge } from './CodeBadge';
import {
  appendIncludeIdsToUrl,
  appendStaticQueryParams,
  buildReferenceFilterUrl,
  buildLookupOptionsUrl,
  resolveReferenceEntityId,
} from '../../utils/reference-filter-builder';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import { useCompanyStore } from '@/stores/company.store';
import { useTenantStore } from '@/stores/tenant.store';
import { getAppContext } from '@/gradian-ui/shared/utils/app-context.util';
import { replaceDynamicContext, replaceDynamicContextInObject } from '../../utils/dynamic-context-replacer';
import { useResolvedSourceUrl } from '../hooks/useResolvedSourceUrl';
import { useLookupContextQueryParams } from '../hooks/useLookupContextQueryParams';
import {
  getUnresolvedTemplateQueryParamKeys,
  omitBlankQueryParamValues,
} from '../../utils/query-params-template.util';
import {
  getT,
  getDefaultLanguage,
  resolveDisplayLabel,
  resolveSchemaFieldLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import { getSchemaTranslatedPluralName, getSchemaTranslatedSingularName } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import {
  buildDefaultAllRelationsColumnMap,
  extractItemsFromPayload,
} from '@/gradian-ui/shared/utils/column-mapper';
import {
  buildSourceColumnRolesFromColumnMap,
  buildSourceColumnRolesFromSchema,
  mapSourcePickerItemFromColumnMap,
  shouldPreferSourceDrivenPickerDisplay,
  splitPickerChipLabel,
} from '../utils/picker-source-display.util';
import { KeyValueNotApplicableSwitch } from './KeyValueNotApplicableSwitch';
import {
  createNotApplicableFieldValue,
  isNotApplicableFieldValue,
  resolveAllowNotApplicable,
  shouldShowFieldNotApplicableSwitch,
} from '../utils/field-not-applicable-utils';

export interface PickerInputProps {
  config: any;
  value?: any;
  onChange?: (value: any) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  error?: string;
  touched?: boolean;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  /**
   * When true and the field is required, show an N.A switch.
   * Marking N.A stores sentinel `-1` and disables the picker (no schema shape change).
   * Can also be set via `config.allowNotApplicable` / `config.validation.allowNotApplicable`.
   */
  allowNotApplicable?: boolean;
}

export const PickerInput: React.FC<PickerInputProps> = ({
  config,
  value,
  onChange,
  onBlur,
  onFocus,
  error,
  touched,
  disabled = false,
  required = false,
  className,
  allowNotApplicable: allowNotApplicableProp,
}) => {
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isBarcodeScannerOpen, setIsBarcodeScannerOpen] = useState(false);
  const [targetSchema, setTargetSchema] = useState<FormSchema | null>(null);
  const [selectedItem, setSelectedItem] = useState<any | null>(null);
  const [fetchedItems, setFetchedItems] = useState<Map<string, any>>(new Map());
  const fetchingItemsRef = useRef<Set<string>>(new Set());
  const [isLoadingSchema, setIsLoadingSchema] = useState(false);
  const [lastValidSelection, setLastValidSelection] = useState<NormalizedOption[] | null>(null);
  const queryClient = useQueryClient();
  const configTargetSchema = config?.targetSchema;
  const configTargetSchemaSnake = config?.target_schema;
  const configTargetSchemaKebab = config?.['target-schema'];
  const configName = config?.name;
  const configId = config?.id;
  const configComponent = config?.component;
  const referenceSchema = config?.referenceSchema;
  const referenceRelationTypeId = config?.referenceRelationTypeId;
  const referenceEntityId = config?.referenceEntityId;
  const staticQueryParams = config?.queryParams;
  const configColumnMap = config?.columnMap;
  const configSourceUrl = config?.sourceUrl;
  const configPageSize = config?.pageSize;
  const configSortType = config?.sortType;
  const configExtraPropsSortType = config?.extraProps?.sortType;
  const configSourceColumnRoles = config?.sourceColumnRoles;
  const configPickerSchema = config?.pickerSchema as FormSchema | null | undefined;
  const configIncludeIds = config?.includeIds;
  const configExcludeIds = config?.excludeIds;

  // Get dynamic context for reference-based filtering
  // Use selector to ensure reactivity when formSchema or formData changes
  const formSchema = useDynamicFormContextStore((state) => state.formSchema);
  const formData = useDynamicFormContextStore((state) => state.formDataDebounced);
  // Re-resolve {{appContext.*}} when company/tenant hydrate (dashboard filter pickers).
  // Select state fields directly — calling store methods inside selectors does not
  // subscribe to `selectedCompany` / `selectedTenant` and can leave templates blank.
  const selectedCompanyId = useCompanyStore((s) => {
    const company = s.selectedCompany;
    return company && company.id !== -1 ? String(company.id) : '';
  });
  const selectedTenantId = useTenantStore((s) => {
    const tenant = s.selectedTenant;
    const id = tenant?.id;
    return id != null && id !== -1 ? String(id) : '';
  });
  const dynamicContext = useMemo(
    () => ({
      formSchema,
      formData,
      appContext: getAppContext(),
    }),
    [formSchema, formData, selectedCompanyId, selectedTenantId],
  );

  // Get targetSchema or sourceUrl from config
  // Memoize these to prevent unnecessary re-renders when config object reference changes
  // Ensure we handle empty strings and other falsy values correctly
  // Also check for alternative property names that might be used in production
  // Process through dynamic context replacer to support templates like {{formData.resourceType}}
  const targetSchemaId = useMemo(() => {
    // Try multiple possible property names
    const ts = configTargetSchema || configTargetSchemaSnake || configTargetSchemaKebab;
    
    if (!ts || String(ts).trim() === '') {
      return null;
    }
    
    const rawTargetSchema = String(ts).trim();
    
    // Process through dynamic context replacer to resolve templates like {{formData.resourceType}}
    const resolvedTargetSchema = replaceDynamicContext(rawTargetSchema, dynamicContext);
    
    // Check if the result still contains unresolved templates (still has {{ and }})
    // If so, return null to prevent invalid schema fetches
    if (resolvedTargetSchema.includes('{{') && resolvedTargetSchema.includes('}}')) {
      return null;
    }
    
    // Return null for empty string, otherwise return the resolved value
    const result = resolvedTargetSchema.trim() !== '' ? resolvedTargetSchema.trim() : null;
    
    // Log in production to help debug issues
    if (process.env.NODE_ENV === 'production' && !result && configComponent === 'picker') {
      loggingCustom(LogType.CLIENT_LOG, 'warn', `[PickerInput] targetSchemaId is null/empty for field: ${configName || configId}, targetSchema value: ${JSON.stringify(ts)}, resolved: ${JSON.stringify(resolvedTargetSchema)}, config keys: ${Object.keys(config || {}).join(', ')}`);
    }
    
    return result;
  }, [
    configTargetSchema,
    configTargetSchemaSnake,
    configTargetSchemaKebab,
    configName,
    configId,
    configComponent,
    config,
    dynamicContext,
  ]);
  
  // Check for reference-based filtering fields
  const resolvedQueryParams = useMemo(() => {
    if (!staticQueryParams) return undefined;
    if (typeof staticQueryParams !== 'object') return undefined;
    const resolved = replaceDynamicContextInObject(staticQueryParams, dynamicContext) as Record<
      string,
      unknown
    >;
    // Prefer live company id when appContext templates still resolve blank.
    if (selectedCompanyId) {
      for (const [key, template] of Object.entries(staticQueryParams as Record<string, unknown>)) {
        if (
          typeof template === 'string' &&
          template.includes('appContext.selectedCompanyId') &&
          (resolved[key] == null || String(resolved[key]).trim() === '')
        ) {
          resolved[key] = selectedCompanyId;
        }
      }
    }
    return resolved as any;
  }, [staticQueryParams, dynamicContext, selectedCompanyId]);

  const resolvedLookupId = useMemo(() => {
    if (targetSchemaId !== 'lookups' || !referenceEntityId) return null;
    const resolved = resolveReferenceEntityId(
      referenceEntityId,
      dynamicContext.formSchema,
      dynamicContext.formData,
    );
    return resolved?.trim() || null;
  }, [targetSchemaId, referenceEntityId, dynamicContext.formSchema, dynamicContext.formData]);

  const unresolvedTemplateQueryParamKeys = useMemo(
    () => getUnresolvedTemplateQueryParamKeys(staticQueryParams, resolvedQueryParams),
    [staticQueryParams, resolvedQueryParams],
  );
  const queryParamsBlocked = unresolvedTemplateQueryParamKeys.length > 0;

  const { queryParams: lookupAwareQueryParams, isLoading: isLoadingLookupContext } =
    useLookupContextQueryParams({
      lookupId: resolvedLookupId,
      baseQueryParams: resolvedQueryParams,
      enabled: targetSchemaId === 'lookups' && Boolean(resolvedLookupId) && !queryParamsBlocked,
    });

  const effectiveQueryParams = useMemo(
    () => omitBlankQueryParamValues(lookupAwareQueryParams as Record<string, unknown> | undefined),
    [lookupAwareQueryParams],
  );

  const queryParamsBlockedMessage =
    'Complete required fields before selecting an option.';

  const fieldRequired =
    required || Boolean((config as any)?.validation?.required);
  const allowNotApplicable = resolveAllowNotApplicable(config, allowNotApplicableProp);
  const showNotApplicableSwitch = shouldShowFieldNotApplicableSwitch(
    allowNotApplicable,
    fieldRequired,
  );
  const isNotApplicable = isNotApplicableFieldValue(value);
  const isPickerDisabled =
    disabled || queryParamsBlocked || isNotApplicable || isLoadingLookupContext;

  const pickerDefaultValues = useMemo(() => {
    const raw = (config as any).pickerDefaultValues;
    if (!Array.isArray(raw) || raw.length === 0) return undefined;
    return replaceDynamicContextInObject(raw, dynamicContext);
  }, [config, dynamicContext]);

  const resolvedRequestBody = useMemo(() => {
    const raw = (config as any).requestBody;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
    return replaceDynamicContextInObject(raw, dynamicContext) as Record<string, unknown>;
  }, [config, dynamicContext]);
  
  // Check if referenceEntityId is static (no dynamic context syntax)
  const isStaticReferenceId = useMemo(() => {
    return referenceEntityId && !referenceEntityId.includes('{{') && !referenceEntityId.includes('}}');
  }, [referenceEntityId]);
  
  // Build sourceUrl from reference fields if they're present and no explicit sourceUrl is provided
  const referenceBasedSourceUrl = useMemo(() => {
    if (!referenceEntityId) return null;
    const shouldUseContext = !isStaticReferenceId;
    const contextSchema = shouldUseContext ? dynamicContext.formSchema : undefined;
    const contextValues = shouldUseContext ? dynamicContext.formData : undefined;

    if (targetSchemaId === 'lookups') {
      const url = buildLookupOptionsUrl({ referenceEntityId, schema: contextSchema, values: contextValues });
      return url && url.trim() !== '' ? url : null;
    }
    if (!referenceSchema || !referenceRelationTypeId) return null;
    const url = buildReferenceFilterUrl({
      referenceSchema,
      referenceRelationTypeId,
      referenceEntityId,
      targetSchema: targetSchemaId || undefined,
      schema: contextSchema,
      values: contextValues,
      queryParams: effectiveQueryParams as any,
    });
    return url && url.trim() !== '' ? url : null;
  }, [referenceSchema, referenceRelationTypeId, referenceEntityId, targetSchemaId, isStaticReferenceId, dynamicContext.formSchema, dynamicContext.formData, effectiveQueryParams]);

  /** Resolved parent entity id for relation-based pickers; used by PopupPicker "View list" to open /page/{referenceSchema}/{id}. */
  const viewListReferenceEntityId = useMemo(() => {
    if (!targetSchemaId || !referenceSchema || !referenceEntityId) return undefined;
    if (targetSchemaId === 'lookups') return undefined;
    const resolved = resolveReferenceEntityId(
      referenceEntityId,
      dynamicContext.formSchema,
      dynamicContext.formData
    );
    return resolved && resolved.trim() !== '' ? resolved.trim() : undefined;
  }, [
    targetSchemaId,
    referenceSchema,
    referenceEntityId,
    dynamicContext.formSchema,
    dynamicContext.formData,
  ]);
  
  const rawExplicitSourceUrl = (config as any).sourceUrl as string | undefined;
  const templatedExplicitSourceUrl = useMemo(() => {
    if (!rawExplicitSourceUrl) return undefined;
    return appendStaticQueryParams(rawExplicitSourceUrl, effectiveQueryParams as any);
  }, [rawExplicitSourceUrl, effectiveQueryParams]);

  const { resolvedUrl: resolvedExplicitSourceUrl, isResolving: isResolvingSourceUrl } = useResolvedSourceUrl({
    rawSourceUrl: templatedExplicitSourceUrl,
    context: dynamicContext,
  });

  // Use explicit sourceUrl if provided (async when {{formRelation.*}}), otherwise reference-based
  const sourceUrl = useMemo(() => {
    if (rawExplicitSourceUrl) {
      return resolvedExplicitSourceUrl;
    }
    return referenceBasedSourceUrl || undefined;
  }, [rawExplicitSourceUrl, resolvedExplicitSourceUrl, referenceBasedSourceUrl]);
  const fieldOptions = (config as any).options; // Static options from field config
  const allowMultiselect = Boolean(
    (config as any)?.metadata?.allowMultiselect ??
    (config as any)?.allowMultiselect
  );
  const rawMaxItems =
    (config as any)?.metadata?.maxItems ?? (config as any)?.maxItems;
  const maxItems =
    typeof rawMaxItems === 'number' && Number.isFinite(rawMaxItems) && rawMaxItems > 0
      ? Math.floor(rawMaxItems)
      : undefined;
  const rawMinItems =
    (config as any)?.metadata?.minItems ?? (config as any)?.minItems;
  const minItems =
    typeof rawMinItems === 'number' && Number.isFinite(rawMinItems) && rawMinItems > 0
      ? Math.floor(rawMinItems)
      : undefined;
  const hideSelectionChips = Boolean(
    (config as any)?.metadata?.hideSelectionChips ??
    (config as any)?.hideSelectionChips
  );
  const requireConfirm = Boolean(
    (config as any)?.requireConfirm ?? (config as any)?.metadata?.requireConfirm,
  );
  const confirmButtonText =
    (config as any)?.confirmButtonText ?? (config as any)?.metadata?.confirmButtonText;
  const showAddButton =
    (config as any)?.showAddButton ??
    (config as any)?.metadata?.showAddButton ??
    true;
  const enableGrouping =
    (config as any)?.enableGrouping ??
    (config as any)?.metadata?.enableGrouping ??
    true;
  const groupingDefaultState: 'expanded' | 'collapsed' =
    (config as any)?.groupingDefaultState ??
    (config as any)?.metadata?.groupingDefaultState ??
    'expanded';
  const showCategoryAsHierarchy = Boolean(
    (config as any)?.showCategoryAsHierarchy ??
      (config as any)?.metadata?.showCategoryAsHierarchy,
  );
  const enableBarcodeScanner = Boolean(
    (config as any)?.metadata?.enableBarcodeScanner ??
    (config as any)?.enableBarcodeScanner,
  );
  const showBarcodeScanner =
    enableBarcodeScanner && Boolean(targetSchemaId) && !isPickerDisabled;
  
  // Use explicit columnMap if provided, otherwise provide default for reference-based filtering
  // Lookups options: { data: options }; relations: { data: [{ data: [...] }] } → merge all groups
  const columnMap = useMemo(() => {
    const explicitColumnMap = configColumnMap;
    if (explicitColumnMap) {
      return explicitColumnMap;
    }
    const explicitSourceUrl = typeof configSourceUrl === 'string' ? configSourceUrl : '';
    const relationsSourceUrl = referenceBasedSourceUrl || explicitSourceUrl;
    if (targetSchemaId === 'lookups' && relationsSourceUrl) {
      return {
        response: { data: 'data' },
        item: {
          id: 'id',
          label: 'label',
          subtitle: 'subtitle',
          description: 'description',
          status: 'status',
          type: 'type',
          icon: 'icon',
          color: 'color',
        },
      };
    }
    if (relationsSourceUrl?.includes('/api/all-relations/')) {
      return buildDefaultAllRelationsColumnMap(targetSchemaId);
    }
    return undefined;
  }, [configColumnMap, configSourceUrl, referenceBasedSourceUrl, targetSchemaId]);
  const pageSize = configPageSize;
  // Allow sortType to be defined either directly on config or inside config.extraProps
  const sortType = configSortType ?? configExtraPropsSortType;
  const pickerSchema = targetSchema ?? configPickerSchema ?? null;
  const includeIdsFromConfig = useMemo(() => {
    const raw = configIncludeIds;
    if (!Array.isArray(raw) || raw.length === 0) return undefined;
    return raw.map((id) => String(id)).filter(Boolean);
  }, [configIncludeIds]);

  const excludeIdsFromConfig = useMemo(() => {
    const raw = configExcludeIds;
    if (!Array.isArray(raw) || raw.length === 0) return undefined;
    return raw
      .map((id) => replaceDynamicContext(String(id), dynamicContext).trim())
      .filter((id) => id !== '');
  }, [configExcludeIds, dynamicContext.formSchema, dynamicContext.formData]);
  
  // Use static options if available and no schemaId/sourceUrl is provided
  const staticItems = useMemo(() => {
    if (fieldOptions && Array.isArray(fieldOptions) && fieldOptions.length > 0 && !targetSchemaId && !sourceUrl) {
      return fieldOptions;
    }
    return undefined;
  }, [fieldOptions, targetSchemaId, sourceUrl]);

  const explicitCanViewList =
    (config as any)?.canViewList ?? (config as any)?.metadata?.canViewList;
  const isBrowsableTargetSchemaForList =
    Boolean(targetSchemaId) &&
    targetSchemaId !== 'lookups' &&
    targetSchemaId !== 'parameter-items' &&
    targetSchemaId !== 'parameter-groups' &&
    !(Array.isArray(staticItems) && staticItems.length > 0 && !targetSchemaId);
  const canViewList =
    explicitCanViewList !== undefined && explicitCanViewList !== null
      ? Boolean(explicitCanViewList)
      : isBrowsableTargetSchemaForList;

  const preferSourceDrivenDisplay = shouldPreferSourceDrivenPickerDisplay(sourceUrl, staticItems);
  const effectiveSourceColumnRoles = useMemo(() => {
    if (Array.isArray(configSourceColumnRoles) && configSourceColumnRoles.length > 0) {
      return configSourceColumnRoles;
    }
    if (pickerSchema) {
      const fromSchema = buildSourceColumnRolesFromSchema(pickerSchema);
      if (fromSchema.length > 0) return fromSchema;
    }
    const fromColumnMap = buildSourceColumnRolesFromColumnMap(columnMap);
    if (fromColumnMap.length > 0) return fromColumnMap;
    return configSourceColumnRoles;
  }, [configSourceColumnRoles, columnMap, pickerSchema]);

  // Ensure value is always an array to maintain controlled component state.
  // N.A sentinel (-1) is not a real selection — keep empty so we never hydrate id "-1".
  const normalizedValue = useMemo(() => {
    if (isNotApplicableFieldValue(value)) {
      return [];
    }
    if (value === null || value === undefined) {
      return [];
    }
    if (Array.isArray(value)) {
      return value;
    }
    // If single value, wrap in array
    return [value];
  }, [value]);
  const normalizedValueSignature = useMemo(
    () =>
      normalizedValue
        .map((entry) => {
          const id = extractFirstId(entry);
          if (id == null) return '';
          if (entry && typeof entry === 'object') {
            const label = String((entry as any).label ?? (entry as any).name ?? (entry as any).title ?? '');
            return `${id}:${label}`;
          }
          return String(id);
        })
        .join('|'),
    [normalizedValue],
  );
  const stableNormalizedValue = normalizedValue;

  // Base normalized selection (without enrichment to avoid circular dependencies)
  const baseNormalizedSelection = useMemo(() => {
    return normalizeOptionArray(stableNormalizedValue);
  }, [stableNormalizedValue, normalizedValueSignature]);

  // Enrich normalized selection with icon/color/label from selectedItem/fetchedItems/staticItems
  // Always ensure label is a string (API may return translation arrays -> avoid [object Object] in UI)
  const normalizedSelection = useMemo(() => {
    const lang = useLanguageStore.getState?.()?.getLanguage?.() ?? getDefaultLanguage();
    const dLang = getDefaultLanguage();
    const normalized = baseNormalizedSelection;

    const isUsableDisplayText = (value: string) => {
      const text = value.trim();
      return text !== '' && text !== 'undefined' && text !== 'null';
    };
    const ensureStringLabel = (raw: unknown, fallbackId: string): string => {
      if (typeof raw === 'string' && isUsableDisplayText(raw)) return raw;
      const resolved = resolveDisplayLabel(raw, lang, dLang);
      if (isUsableDisplayText(resolved)) return resolved;
      return isUsableDisplayText(fallbackId) ? fallbackId : '';
    };

    const findStaticItem = (optId: string) => {
      if (!Array.isArray(staticItems) || staticItems.length === 0) return null;
      const key = optId.trim().toLowerCase();
      return (
        staticItems.find((it) => {
          const candidates = [it?.id, it?.value, it?.label, it?.name, it?.title];
          return candidates.some((c) => String(c ?? '').trim().toLowerCase() === key);
        }) ?? null
      );
    };

    return normalized
      .map((opt) => {
      const optId = String(opt.id);
      const labelNeedsEnrichment = !opt.label || String(opt.label) === optId || typeof opt.label !== 'string';
      const needsEnrichment = labelNeedsEnrichment || !opt.icon || !opt.color;

      let displayLabel = ensureStringLabel(opt.label, optId);
      let fetchedItem = fetchedItems.get(optId);
      if (!fetchedItem && selectedItem && String(selectedItem.id) === optId) {
        fetchedItem = selectedItem;
      }
      const staticHit = !fetchedItem ? findStaticItem(optId) : null;
      const enrichSource = fetchedItem ?? staticHit;

      if (enrichSource && labelNeedsEnrichment) {
        const raw =
          targetSchema && fetchedItem
            ? resolvePickerItemRawTitleChain(targetSchema, fetchedItem, optId)
            : enrichSource.label || enrichSource.name || enrichSource.title || optId;
        displayLabel = ensureStringLabel(raw, optId);
      }

      if (!displayLabel) return null;

      const resolvedUrl =
        resolveOptionItemUrl(opt) ||
        resolveOptionItemUrl(enrichSource) ||
        undefined;

      if (!needsEnrichment && typeof opt.label === 'string') {
        return {
          ...opt,
          label: displayLabel,
          code: opt.code || enrichSource?.code || enrichSource?.entityCode,
          entityCode: opt.entityCode || enrichSource?.entityCode,
          ...(resolvedUrl ? { url: resolvedUrl } : {}),
        };
      }
      const defaultUserIcon = targetSchemaId === 'users' ? 'User' : undefined;
      const defaultUserColor = targetSchemaId === 'users' ? 'blue' : undefined;

      return {
        ...opt,
        label: displayLabel,
        icon: opt.icon || enrichSource?.icon || defaultUserIcon,
        color: opt.color || enrichSource?.color || defaultUserColor,
        code: opt.code || enrichSource?.code || enrichSource?.entityCode,
        entityCode: opt.entityCode || enrichSource?.entityCode,
        ...(resolvedUrl ? { url: resolvedUrl } : {}),
      };
    })
      .filter((opt): opt is NonNullable<typeof opt> => opt != null);
  }, [baseNormalizedSelection, selectedItem, fetchedItems, targetSchema, targetSchemaId, staticItems]);
  const selectedIdsForPicker = useMemo(
    () =>
      normalizedSelection
        .map((opt) => opt.id)
        .filter((id): id is string => Boolean(id))
        .map((id) => String(id)),
    [normalizedSelection]
  );
  const selectedIdsSignature = useMemo(() => selectedIdsForPicker.join('|'), [selectedIdsForPicker]);

  const selectedItemsForPicker = useMemo(() => {
    return normalizedSelection.map((opt) => {
      const id = String(opt.id);
      const fetched = fetchedItems.get(id);
      if (fetched) {
        return fetched;
      }
      const rawValue = stableNormalizedValue.find((entry) => {
        const entryId = extractFirstId(entry);
        return entryId != null && String(entryId) === id;
      });
      if (rawValue && typeof rawValue === 'object' && rawValue !== null) {
        const hasLabel =
          (rawValue as any).label ||
          (rawValue as any).name ||
          (rawValue as any).title;
        if (hasLabel) {
          const mergedUrl =
            resolveOptionItemUrl(rawValue) ||
            resolveOptionItemUrl(opt) ||
            undefined;
          return {
            ...rawValue,
            id: (rawValue as any).id ?? id,
            label: opt.label ?? (rawValue as any).label ?? id,
            name: (rawValue as any).name ?? opt.label ?? id,
            title: (rawValue as any).title ?? opt.label ?? id,
            icon: opt.icon ?? (rawValue as any).icon,
            color: opt.color ?? (rawValue as any).color,
            ...(mergedUrl ? { url: mergedUrl } : {}),
          };
        }
      }
      const optUrl = resolveOptionItemUrl(opt) || undefined;
      return {
        id: opt.id,
        label: opt.label ?? id,
        name: opt.label ?? id,
        title: opt.label ?? id,
        icon: opt.icon,
        color: opt.color,
        ...(optUrl ? { url: optUrl } : {}),
      };
    });
  }, [normalizedSelection, fetchedItems, stableNormalizedValue]);

  // Fetch target schema when component mounts or targetSchemaId changes (skip if using sourceUrl or staticItems)
  useEffect(() => {
    // Static-option pickers have no target schema — leave selection alone.
    if (!targetSchemaId) {
      if (staticItems) {
        setTargetSchema(null);
        return;
      }
      setTargetSchema(null);
      setSelectedItem(null);
      return;
    }

    if (staticItems) {
      return;
    }

    // Parent already supplied a full schema (e.g. process-flow send step pickers) — avoid N× /api/schemas.
    if (configPickerSchema?.id === targetSchemaId) {
      if (targetSchema?.id !== targetSchemaId) {
        setTargetSchema(configPickerSchema);
      }
      return;
    }

    // Check if we need to fetch a new schema (either no schema or schema id doesn't match)
    const needsFetch = !targetSchema || targetSchema.id !== targetSchemaId;

    if (needsFetch) {
      // Clear old schema and selected item before fetching new one
      setTargetSchema(null);
      setSelectedItem(null);

      setIsLoadingSchema(true);
      const fetchSchema = async () => {
        try {
          const cachedOrFresh = await getSchemaWithClientCache(targetSchemaId);
          if (cachedOrFresh && cachedOrFresh.id) {
            await cacheSchemaClientSide(cachedOrFresh, { queryClient, persist: false });
            setTargetSchema(cachedOrFresh);
          } else {
            setTargetSchema(null);
          }
        } catch (err) {
          loggingCustom(LogType.CLIENT_LOG, 'error', `Error fetching target schema: ${err instanceof Error ? err.message : String(err)}`);
        } finally {
          setIsLoadingSchema(false);
        }
      };
      fetchSchema();
    }
  }, [targetSchemaId, targetSchema, sourceUrl, staticItems, queryClient, configPickerSchema]);

  // Fetch selected item when value changes (only for targetSchema, not sourceUrl)
  useEffect(() => {
    const fetchSelectedItem = async (primaryValue: any) => {
      try {
        // Skip schema-based fetching when using sourceUrl – rely on the already-enriched
        // option (which may come from external_nodes) instead of re-calling the sourceUrl.
        if (sourceUrl || !targetSchemaId) {
          if (primaryValue && (sourceUrl || staticItems)) {
            const resolvedId = extractFirstId(primaryValue);
            const hasRichMetadata =
              typeof primaryValue === 'object' &&
              primaryValue !== null &&
              Boolean(
                (primaryValue as any).label ||
                  (primaryValue as any).name ||
                  (primaryValue as any).title ||
                  (primaryValue as any).icon ||
                  (primaryValue as any).color
              );

            const getByPath = (obj: any, path: string | undefined): any => {
              if (!path) return obj;
              return path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);
            };

            const mapRawSourceItem = (item: any) => mapSourcePickerItemFromColumnMap(item, columnMap);
            const normalizeToken = (v: unknown) => String(v ?? '').trim().toLowerCase();

            const tryHydrateFromOptions = async () => {
              if (!resolvedId) return null;
              const resolvedKey = normalizeToken(resolvedId);
              const findMatch = (items: any[]) =>
                items.find((it) => {
                  const candidates = [
                    it?.id,
                    it?.value,
                    it?.businessId,
                    it?.code,
                    it?.label,
                    it?.name,
                    it?.title,
                  ];
                  return candidates.some((candidate) => normalizeToken(candidate) === resolvedKey);
                }) || null;

              // First try static items without network calls.
              if (Array.isArray(staticItems) && staticItems.length > 0) {
                const normalizedItems = staticItems.map(mapRawSourceItem);
                const hit = findMatch(normalizedItems);
                if (hit) return hit;
              }

              if (!sourceUrl) return null;

              // Then fallback to sourceUrl fetch and match by ID (use includeIds when possible).
              const hydrationUrl =
                resolvedId && sourceUrl.includes('/api/lookups/options/')
                  ? appendIncludeIdsToUrl(sourceUrl, resolvedId)
                  : sourceUrl;
              const sourceResponse = await apiRequest<any>(hydrationUrl);
              if (!sourceResponse?.success) return null;
              const rawItems = extractItemsFromPayload(sourceResponse, columnMap);
              if (!Array.isArray(rawItems) || rawItems.length === 0) return null;
              const normalizedItems = rawItems.map(mapRawSourceItem);
              return findMatch(normalizedItems);
            };

            // If we already have a rich object (e.g. from relations/external_nodes),
            // just use it directly and avoid another network call.
            if (typeof primaryValue === 'object' && hasRichMetadata) {
              const label =
                primaryValue.label ??
                primaryValue.businessId ??
                primaryValue.name ??
                primaryValue.title ??
                primaryValue.id;

              setSelectedItem({
                id: primaryValue.id ?? primaryValue.businessId,
                label,
                name: primaryValue.name ?? label,
                title: primaryValue.title ?? label,
                icon: primaryValue.icon,
                color: primaryValue.color,
              });
            } else {
              // Hydrate metadata (label/icon/color) when value only has an ID.
              const hydrated = await tryHydrateFromOptions().catch(() => null);
              if (hydrated && resolvedId) {
                setFetchedItems(prev => {
                  const newMap = new Map(prev);
                  newMap.set(String(resolvedId), hydrated);
                  return newMap;
                });
                setSelectedItem({
                  id: hydrated.id ?? resolvedId,
                  label: hydrated.label ?? String(resolvedId),
                  name: hydrated.name ?? hydrated.label ?? String(resolvedId),
                  title: hydrated.title ?? hydrated.label ?? String(resolvedId),
                  icon: hydrated.icon,
                  color: hydrated.color,
                });
              } else {
                // Primitive id case fallback when hydration fails.
                setSelectedItem(
                  resolvedId
                    ? { id: resolvedId, label: String(resolvedId) }
                    : null
                );
              }
            }
          } else {
            setSelectedItem(null);
          }
          return;
        }

        if (primaryValue === null || primaryValue === undefined) {
          setSelectedItem(null);
          return;
        }

        const resolvedId = extractFirstId(primaryValue);
        if (
          !resolvedId ||
          isNotApplicableFieldValue(resolvedId) ||
          isNotApplicableFieldValue(primaryValue)
        ) {
          setSelectedItem(null);
          return;
        }

        // When the selected value already includes display metadata, avoid an extra
        // details request and use the value directly.
        if (typeof primaryValue === 'object' && primaryValue !== null) {
          const hasEmbeddedMetadata = Boolean(
            primaryValue.label ||
            primaryValue.name ||
            primaryValue.title ||
            primaryValue.icon ||
            primaryValue.color
          );
          if (hasEmbeddedMetadata) {
            const label =
              primaryValue.label ??
              primaryValue.name ??
              primaryValue.title ??
              resolvedId;
            const hydratedSelection = {
              ...primaryValue,
              id: resolvedId,
              label,
              name: primaryValue.name ?? label,
              title: primaryValue.title ?? label,
            };
            setFetchedItems(prev => {
              const newMap = new Map(prev);
              newMap.set(resolvedId, hydratedSelection);
              return newMap;
            });
            setSelectedItem(hydratedSelection);
            return;
          }
        }

        const response = await apiRequest<any>(`/api/data/${targetSchemaId}/${resolvedId}`);
        if (response.success && response.data) {
          const itemData = response.data;
          // Add default icon/color for users schema if missing
          const enrichedItem = targetSchemaId === 'users' ? {
            ...itemData,
            icon: itemData.icon || 'User',
            color: itemData.color || 'blue',
          } : itemData;
          
          // Store in fetchedItems map for all items, and in selectedItem for primary item
          setFetchedItems(prev => {
            const newMap = new Map(prev);
            newMap.set(resolvedId, enrichedItem);
            return newMap;
          });
          setSelectedItem(enrichedItem);
          return;
        }

        if (typeof primaryValue === 'object') {
          if (primaryValue.label) {
            setSelectedItem({
              id: resolvedId,
              name: primaryValue.label,
              title: primaryValue.label,
            });
          } else {
            setSelectedItem(primaryValue);
          }
          return;
        }

        setSelectedItem({ id: resolvedId });
      } catch (err) {
        loggingCustom(LogType.CLIENT_LOG, 'error', `Error fetching selected item: ${err instanceof Error ? err.message : String(err)}`);
      }
    };

    if (stableNormalizedValue.length === 0) {
      setSelectedItem(null);
      setFetchedItems(new Map());
      fetchingItemsRef.current.clear();
      return;
    }

    // Fetch primary item first (for selectedItem state)
    const primaryValue = baseNormalizedSelection[0] ?? stableNormalizedValue[0];

    // For schema-based pickers, batch fetch all unresolved IDs in one request.
    if (!sourceUrl && targetSchemaId) {
      const primaryResolvedId = extractFirstId(primaryValue);
      // Only hydrate IDs that are missing display metadata. Do not force-fetch the
      // primary selection when the caller already supplied a label (e.g. Send dialog
      // step pickers seeded from graph / live process-activity titles).
      const idsToHydrate = Array.from(
        new Set(
          baseNormalizedSelection
            .map((opt) => {
              const id = String(opt.id || '').trim();
              // Never GET /api/data/{schema}/-1 (N.A. sentinel / null-ish picker junk).
              if (!id || isNotApplicableFieldValue(id) || isNotApplicableFieldValue(opt)) {
                return null;
              }
              const labelNeedsEnrichment = !opt.label || String(opt.label) === id;
              const userMetaNeedsEnrichment =
                targetSchemaId === 'users' && (!opt.icon || !opt.color);
              return labelNeedsEnrichment || userMetaNeedsEnrichment ? id : null;
            })
            .filter((id): id is string => Boolean(id))
        )
      ).filter((id) => !fetchingItemsRef.current.has(id));

      if (idsToHydrate.length > 0) {
        idsToHydrate.forEach((id) => fetchingItemsRef.current.add(id));
        const includeIds = idsToHydrate.join(',');
        apiRequest<any>(`/api/data/${targetSchemaId}?includeIds=${encodeURIComponent(includeIds)}`)
          .then((response) => {
            if (!response?.success || !Array.isArray(response.data)) return;
            const byId = new Map<string, any>();
            response.data.forEach((item: any) => {
              const id = String(item?.id || '').trim();
              if (!id) return;
              byId.set(
                id,
                targetSchemaId === 'users'
                  ? { ...item, icon: item.icon || 'User', color: item.color || 'blue' }
                  : item
              );
            });
            if (byId.size === 0) return;

            setFetchedItems((prev) => {
              const next = new Map(prev);
              byId.forEach((value, id) => next.set(id, value));
              return next;
            });

            if (primaryResolvedId) {
              const primaryHydrated = byId.get(String(primaryResolvedId));
              if (primaryHydrated) {
                setSelectedItem(primaryHydrated);
              }
            }
          })
          .catch((err) => {
            loggingCustom(
              LogType.CLIENT_LOG,
              'error',
              `Error batch fetching picker items (${targetSchemaId}): ${err instanceof Error ? err.message : String(err)}`
            );
            // Fallback to previous single-item behavior for primary value.
            fetchSelectedItem(primaryValue);
          })
          .finally(() => {
            idsToHydrate.forEach((id) => fetchingItemsRef.current.delete(id));
          });
      } else {
        fetchSelectedItem(primaryValue);
      }
    } else {
      fetchSelectedItem(primaryValue);
    }
    
    // Note: sourceUrl is intentionally NOT in dependencies - we only want to re-fetch when value changes,
    // not when sourceUrl changes. sourceUrl is just configuration, not a trigger for re-fetching.
    // Use baseNormalizedSelection instead of normalizedSelection to avoid circular dependency with selectedItem
    // fetchedItems is intentionally NOT in dependencies to avoid infinite loop (we update it inside this effect)
  }, [selectedIdsSignature, targetSchemaId, targetSchema, sourceUrl, columnMap, staticItems]);

  const handleSelect = async (selectedOptions: NormalizedOption[], rawItems: any[]) => {
    // Guard against empty selections - only process if we have valid options
    // For single select, empty array should only come from explicit clear action
    if (!selectedOptions || selectedOptions.length === 0) {
      // For single select, don't clear on empty - this prevents accidental clearing
      // Only clear if explicitly requested (via handleClear)
      if (!allowMultiselect) {
        // Single select: ignore empty selections, preserve current value
        // If we have a last valid selection, restore it
        if (lastValidSelection && lastValidSelection.length > 0) {
          loggingCustom(LogType.CLIENT_LOG, 'warn', '[PickerInput] Ignoring empty selection for single-select, preserving last valid selection');
        }
        setIsPickerOpen(false);
        return;
      }
      // Multiselect: allow clearing
      onChange?.([]);
      setSelectedItem(null);
      setLastValidSelection(null);
      setIsPickerOpen(false);
      return;
    }

    // Enrich selectedOptions with proper labels/icon/color from rawItems for targetSchema
    // This ensures the saved data has proper labels (resolved to string to avoid [object Object])
    const lang = useLanguageStore.getState?.()?.getLanguage?.() ?? getDefaultLanguage();
    const defaultLang = getDefaultLanguage();
    const ensureLabelString = (raw: unknown, fallback: string) =>
      typeof raw === 'string' && raw.trim() !== '' ? raw : (resolveDisplayLabel(raw, lang, defaultLang) || fallback);

    const preserveRawLocalizedLabel =
      !sourceUrl &&
      Boolean(targetSchema) &&
      ((targetSchema?.id === 'companies') || (targetSchema?.id === 'tenants'));

    let enrichedOptions: NormalizedOption[] = selectedOptions;
    if (!sourceUrl && targetSchema && rawItems && rawItems.length > 0) {
      enrichedOptions = selectedOptions.map<NormalizedOption>((option, idx) => {
        const rawItem = rawItems[idx];
        if (rawItem && String(option.id) === String(rawItem.id)) {
          // For companies/tenants we intentionally preserve the raw localized label (which may be a
          // `{ [lang]: string }` object) so storage retains translations. Downstream consumers always
          // resolve via `resolveDisplayLabel`, so the runtime contract is safe — only TS needs the
          // assertion here because `NormalizedOption.label` is declared `string | undefined`.
          const rawLabel: unknown = resolvePickerItemRawTitleChain(targetSchema, rawItem, String(option.id)) || option.label;
          const savedLabel: NormalizedOption['label'] = preserveRawLocalizedLabel
            ? ((rawLabel ?? option.label) as unknown as NormalizedOption['label'])
            : ensureLabelString(rawLabel, String(option.id));
          const mergedUrl =
            resolveOptionItemUrl(option) ||
            resolveOptionItemUrl(rawItem) ||
            undefined;
          return {
            ...option,
            label: savedLabel,
            icon: option.icon || rawItem.icon,
            color: option.color || rawItem.color,
            code:
              option.code ||
              rawItem.code ||
              rawItem.entityCode ||
              undefined,
            entityCode: option.entityCode || rawItem.entityCode || undefined,
            ...(mergedUrl ? { url: mergedUrl } : {}),
          };
        }
        return {
          ...option,
          label: preserveRawLocalizedLabel ? option.label : ensureLabelString(option.label, String(option.id)),
        };
      });
    } else if (sourceUrl && rawItems && rawItems.length > 0) {
      // Keep deep-link `url` from source options on the saved selection.
      enrichedOptions = selectedOptions.map<NormalizedOption>((option, idx) => {
        const rawItem = rawItems[idx];
        const mergedUrl =
          resolveOptionItemUrl(option) ||
          resolveOptionItemUrl(rawItem) ||
          undefined;
        return {
          ...option,
          label: ensureLabelString(option.label, String(option.id)),
          ...(mergedUrl ? { url: mergedUrl } : {}),
        };
      });
    }

    // Store valid selection before calling onChange to prevent race conditions
    setLastValidSelection(enrichedOptions);
    // Call onChange with the enriched selection
    onChange?.(enrichedOptions);

    // For sourceUrl, use the normalized option which has label/icon/color from columnMap
    // For targetSchema, prefer rawItems which has full schema data
    if (sourceUrl) {
      const primaryOption = enrichedOptions[0];
      if (primaryOption) {
        const primaryUrl = resolveOptionItemUrl(primaryOption) || undefined;
        setSelectedItem({
          id: primaryOption.id,
          label: primaryOption.label,
          name: primaryOption.label,
          title: primaryOption.label,
          icon: primaryOption.icon,
          color: primaryOption.color,
          ...(primaryUrl ? { url: primaryUrl } : {}),
        });
      }
    } else {
      const primaryRawItem = rawItems?.[0];
      if (primaryRawItem) {
        setSelectedItem(primaryRawItem);
      } else {
        const primaryOption = enrichedOptions[0];
        setSelectedItem({
          id: primaryOption.id,
          name: primaryOption.label,
          title: primaryOption.label,
        });
      }
    }

    setIsPickerOpen(false);
  };

  const handleClear = () => {
    // Clear the selection
    onChange?.([]);
    setSelectedItem(null);
    setLastValidSelection(null);
    // Ensure picker can be reopened after clearing
    setIsPickerOpen(false);
  };

  const applyBarcodeScans = useCallback(
    async (rawLabels: string[]) => {
      if (!targetSchemaId || rawLabels.length === 0) return;

      const { entityIds, rejections } = resolveScannedPickerIds(rawLabels, targetSchemaId);
      if (rejections.length > 0) {
        const preview = rejections.slice(0, 3).join('; ');
        const suffix = rejections.length > 3 ? ` (+${rejections.length - 3} more)` : '';
        toast.error(preview + suffix);
      }
      if (entityIds.length === 0) return;

      const scannedOptions = entityIdsToPickerOptions(entityIds);
      let mergedOptions: NormalizedOption[];
      if (allowMultiselect) {
        const existingIds = new Set(normalizedSelection.map((opt) => String(opt.id)));
        const additions = scannedOptions.filter((opt) => !existingIds.has(String(opt.id)));
        mergedOptions = [...normalizedSelection, ...additions];
        if (maxItems != null) {
          mergedOptions = mergedOptions.slice(0, maxItems);
        }
      } else {
        mergedOptions = [scannedOptions[0]];
      }

      await handleSelect(mergedOptions, []);
      setIsBarcodeScannerOpen(false);
    },
    [targetSchemaId, allowMultiselect, maxItems, normalizedSelection, handleSelect],
  );

  const handleBarcodeScan = useCallback(
    (value: string) => {
      void applyBarcodeScans([value]);
    },
    [applyBarcodeScans],
  );

  const handleBarcodeMultiScan = useCallback(
    (barcodes: ScannedBarcode[]) => {
      void applyBarcodeScans(barcodes.map((b) => b.label));
    },
    [applyBarcodeScans],
  );

  const handleRemoveItem = (itemId: string) => {
    if (isPickerDisabled) return;
    const updatedSelection = normalizedSelection.filter((opt) => String(opt.id) !== String(itemId));
    onChange?.(updatedSelection);
    
    // Update selectedItem if we removed the primary item
    if (updatedSelection.length === 0) {
      setSelectedItem(null);
      setLastValidSelection(null);
    } else if (updatedSelection.length > 0 && String(normalizedSelection[0]?.id) === String(itemId)) {
      // If we removed the first item, update selectedItem to the new first item
      const newPrimary = updatedSelection[0];
      
      // For sourceUrl, use the normalized option directly
      if (sourceUrl && newPrimary) {
        setSelectedItem({
          id: newPrimary.id,
          label: newPrimary.label,
          name: newPrimary.label,
          title: newPrimary.label,
          icon: newPrimary.icon,
          color: newPrimary.color,
        });
      } else if (newPrimary && targetSchema) {
        // Try to fetch the new primary item if we have a schema
        const fetchNewPrimary = async () => {
          try {
            const response = await apiRequest<any>(`/api/data/${targetSchemaId}/${newPrimary.id}`);
            if (response.success && response.data) {
              setSelectedItem(response.data);
            }
          } catch (err) {
            // If fetch fails, just use the normalized option
            setSelectedItem({
              id: newPrimary.id,
              name: newPrimary.label,
              title: newPrimary.label,
            });
          }
        };
        fetchNewPrimary();
      } else {
        setSelectedItem({
          id: newPrimary.id,
          name: newPrimary.label,
          title: newPrimary.label,
        });
      }
    }
  };

  const getDisplayValue = () => {
    // Always return a string, never undefined or the string "undefined"
    const safeReturn = (value: string | undefined | null): string => {
      if (!value || value === 'undefined' || value === 'null') return '';
      return String(value);
    };

    if (allowMultiselect) {
      if (normalizedSelection.length === 0) {
        return '';
      }
      if (normalizedSelection.length > 1) {
        return `${normalizedSelection.length} items selected`;
      }
    }

    const lang = useLanguageStore.getState?.()?.getLanguage?.() ?? getDefaultLanguage();
    const dLang = getDefaultLanguage();
    const toStr = (v: unknown) => (v == null || v === 'undefined' ? '' : typeof v === 'string' ? v : resolveDisplayLabel(v, lang, dLang));

    // For sourceUrl, use normalized selection directly
    if (sourceUrl) {
      const fallbackOption = normalizedSelection[0];
      if (fallbackOption) {
        const label = toStr(fallbackOption.label);
        const id = fallbackOption.id;
        if (label && label !== 'undefined') return label;
        if (id && id !== 'undefined') return id;
        return '';
      }
      if (selectedItem) {
        const name = toStr(selectedItem.name);
        const title = toStr(selectedItem.title);
        const itemId = selectedItem.id;
        if (name && name !== 'undefined') return name;
        if (title && title !== 'undefined') return title;
        if (itemId && itemId !== 'undefined') return String(itemId);
        return '';
      }
      return '';
    }

    if (!selectedItem) {
      const fallbackOption = normalizedSelection[0];
      if (fallbackOption) {
        const label = toStr(fallbackOption.label);
        const id = fallbackOption.id;
        if (label && label !== 'undefined') return label;
        if (id && id !== 'undefined') return id;
        return '';
      }
      return '';
    }

    // If schema metadata is not ready yet, still show hydrated label/title
    // from fetched selected item instead of falling back to raw ID.
    if (!targetSchema) {
      const name = toStr(selectedItem.label || selectedItem.name || selectedItem.title);
      const itemId = selectedItem.id;
      if (name && name !== 'undefined') return name;
      if (itemId && itemId !== 'undefined') return String(itemId);
      return '';
    }

    // Try to get title field from schema (uses role-based concatenation)
    const rawTitle = resolvePickerItemRawTitleChain(targetSchema, selectedItem, '') || selectedItem.name || selectedItem.title || '';
    const title = toStr(rawTitle);
    const subtitle = getSingleValueByRole(targetSchema, selectedItem, 'subtitle') || selectedItem.email || '';
    if (!title) return '';
    return subtitle ? `${title} (${subtitle})` : title;
  };

  const language = useLanguageStore((s) => s.getLanguage?.() ?? s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const fieldName = (config as any).name || 'unknown';
  const fieldLabel = (config as any).label;
  /**
   * FormElementFactory clears `config.label` and renders the field label itself,
   * while still passing `metadata.resolvedFieldLabel` for dialog titles / a11y.
   * Only paint an in-component label when `config.label` is explicitly set —
   * otherwise pickers get a duplicate label (system section, form fields, etc.).
   */
  const ownsVisibleLabel =
    fieldLabel != null && String(fieldLabel).trim() !== '';
  const resolvedFieldLabel = useMemo(() => {
    if (fieldLabel != null && String(fieldLabel).trim() !== '') {
      return typeof fieldLabel === 'string'
        ? fieldLabel
        : resolveDisplayLabel(fieldLabel, language, defaultLang);
    }
    const fromMeta = (config as any)?.metadata?.resolvedFieldLabel;
    if (fromMeta != null && String(fromMeta).trim() !== '') {
      return typeof fromMeta === 'string'
        ? fromMeta
        : resolveDisplayLabel(fromMeta, language, defaultLang);
    }
    return resolveSchemaFieldLabel(config as any, language, defaultLang) || '';
  }, [config, fieldLabel, language, defaultLang]);

  const pickerTitle = useMemo(() => {
    const configTitle = (config as any)?.pickerTitle ?? (config as any)?.dialogTitle;
    if (configTitle != null && String(configTitle).trim() !== '') {
      return typeof configTitle === 'string'
        ? configTitle.trim()
        : resolveDisplayLabel(configTitle, language, defaultLang);
    }
    if (resolvedFieldLabel.trim()) return resolvedFieldLabel.trim();
    const schemaLabel = targetSchema
      ? getSchemaTranslatedPluralName(targetSchema, language, targetSchema.plural_name)
        || getSchemaTranslatedSingularName(targetSchema, language, targetSchema.singular_name)
        || targetSchemaId
      : targetSchemaId;
    const fallbackName =
      resolveDisplayLabel(schemaLabel, language, defaultLang) ||
      String(schemaLabel ?? 'item');
    return getT(TRANSLATION_KEYS.TITLE_PICKER_SELECT, language, defaultLang).replace(
      '{0}',
      fallbackName,
    );
  }, [config, resolvedFieldLabel, targetSchema, targetSchemaId, language, defaultLang]);

  const pickerDescription = useMemo(() => {
    const raw = (config as any).description;
    if (raw == null || String(raw).trim() === '') return undefined;
    return resolveDisplayLabel(raw, language, defaultLang);
  }, [config, language, defaultLang]);

  const openOnBadgeClick = Boolean((config as any)?.openOnBadgeClick);

  const rawPlaceholder =
    (config as any)?.metadata?.inputPlaceholder ?? (config as any).placeholder;
  const resolvedPlaceholder = rawPlaceholder != null ? resolveDisplayLabel(rawPlaceholder, language, defaultLang) : '';
  const usesExternalCompactLabel =
    !fieldLabel &&
    ((config as any)?.useInputPlaceholder === true ||
      String((config as any)?.metadata?.inputPlaceholder ?? '').trim().length > 0);
  const fieldPlaceholder = usesExternalCompactLabel
    ? getT(TRANSLATION_KEYS.PLACEHOLDER_CLICK_TO_SELECT, language, defaultLang)
    : resolvedPlaceholder.trim() !== ''
      ? resolvedPlaceholder
      : getT(TRANSLATION_KEYS.PLACEHOLDER_CLICK_TO_SELECT, language, defaultLang);

  const pickerSize = ((config as any)?.size ?? (config as any)?.metadata?.size) as
    | 'sm'
    | 'md'
    | 'lg'
    | undefined;
  const pickerTrackSizeClass =
    pickerSize === 'sm'
      ? 'h-8 !min-h-8'
      : pickerSize === 'lg'
        ? 'h-12 !min-h-12'
        : null;

  const getPickerTrackClasses = (wrappable = false) =>
    cn(
      wrappable
        ? cn(segmentedFieldTrackWrappableClasses, 'items-center')
        : pickerTrackSizeClass
          ? cn(segmentedFieldTrackBaseOnlyClasses, pickerTrackSizeClass)
          : segmentedFieldTrackClasses,
      error && 'border-red-500 dark:border-red-500',
      isPickerDisabled && segmentedFieldTrackDisabledClasses,
      !isPickerDisabled && !isResolvingSourceUrl && 'cursor-pointer',
    );

  const openPicker = () => {
    if (isPickerDisabled || isResolvingSourceUrl) return;
    if (queryParamsBlocked) {
      toast.warning(queryParamsBlockedMessage ?? 'Complete required fields before selecting an option.');
      return;
    }
    if (!targetSchemaId && !sourceUrl && !staticItems) {
      loggingCustom(
        LogType.CLIENT_LOG,
        'warn',
        `[PickerInput] Cannot open picker - no targetSchemaId, sourceUrl, or staticItems. Field: ${fieldName}, targetSchema: ${(config as any).targetSchema}`,
      );
      return;
    }
    setIsPickerOpen(true);
  };

  /** Open on empty track space; ignore clear / search / barcode / links.
   *  When `openOnBadgeClick` is set, badge clicks also open the picker
   *  (useful for static pickers without an entity detail link). */
  const handlePickerTrackClick = (e: React.MouseEvent<HTMLElement>) => {
    if (isPickerDisabled || isResolvingSourceUrl) return;
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const ignored = openOnBadgeClick
      ? 'a, button, input, [role="button"], [data-picker-track-action]'
      : '[data-picker-badge], button, a, input, [role="button"], [data-picker-track-action]';
    if (target.closest(ignored)) {
      return;
    }
    openPicker();
  };

  const getPickerEntityPageUrl = (entityId: string): string | null => {
    const id = entityId?.trim();
    if (!targetSchemaId || !id) return null;
    if (targetSchemaId === 'lookups' || targetSchemaId === 'schemas') return null;
    return `/page/${encodeURIComponent(targetSchemaId)}/${encodeURIComponent(id)}`;
  };

  const getPickerBadgeHref = (
    entityId: string,
    option?: NormalizedOption | null,
  ): string | null => {
    const fromOption = resolveOptionItemUrl(option);
    if (fromOption) return fromOption;
    return getPickerEntityPageUrl(entityId);
  };

  const wrapPickerBadgeLink = (
    entityId: string,
    label: string,
    node: React.ReactNode,
    option?: NormalizedOption | null,
  ): React.ReactNode => {
    // When openOnBadgeClick is set, badge clicks open the picker instead of navigating —
    // except when the option has an explicit deep-link `url`.
    const optionUrl = resolveOptionItemUrl(option);
    if (openOnBadgeClick && !optionUrl) return node;
    const url = getPickerBadgeHref(entityId, option);
    if (!url) return node;
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        data-picker-badge-link
        // Shrink-wrap the badge only — never flex-grow into empty track space
        // (that stole clicks meant for openPicker on empty area / magnifier).
        className="inline-flex min-w-0 max-w-full shrink-0 items-center gap-1 overflow-hidden cursor-pointer border-0 bg-transparent p-0 text-start leading-relaxed no-underline hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-1"
        onClick={(e) => e.stopPropagation()}
        aria-label={`Open ${label} in new tab`}
      >
        {node}
      </a>
    );
  };

  const renderBarcodeScanButton = (ariaLabel = 'Scan barcode') =>
    showBarcodeScanner ? (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setIsBarcodeScannerOpen(true)}
        disabled={isPickerDisabled || isResolvingSourceUrl}
        className={segmentedFieldTrackActionClasses}
        aria-label={ariaLabel}
      >
        <ScanLine className="h-4 w-4" />
      </Button>
    ) : null;

  const badgeLabelClassName =
    'min-w-0 flex-1 whitespace-normal break-words text-start leading-snug';
  const notApplicableLabel = getT(TRANSLATION_KEYS.LABEL_NA, language, defaultLang);
  const hasPickerContent =
    !isNotApplicable &&
    normalizedSelection.some((opt) => Boolean(opt?.id && String(opt.id).trim() !== ''));

  const handleEnableNotApplicable = useCallback(() => {
    onChange?.(createNotApplicableFieldValue());
  }, [onChange]);

  const handleDisableNotApplicable = useCallback(() => {
    onChange?.(allowMultiselect ? [] : undefined);
  }, [onChange, allowMultiselect]);

  return (
    <TooltipProvider delayDuration={300}>
    <div className={cn('w-full min-w-0', className, isNotApplicable && 'opacity-50')}>
      {(ownsVisibleLabel || showNotApplicableSwitch) && (
        <div className="mb-1 flex min-w-0 flex-row flex-nowrap items-center justify-between gap-2">
          {ownsVisibleLabel ? (
            <label
              htmlFor={fieldName}
              className={cn(
                getLabelClasses({ error: Boolean(error), required: fieldRequired }),
                'mb-0 min-w-0 flex-1 truncate',
              )}
            >
              {resolvedFieldLabel}
            </label>
          ) : (
            <span className="min-w-0 flex-1" />
          )}
          {showNotApplicableSwitch && (
            <KeyValueNotApplicableSwitch
              id={`na-switch-${fieldName}`}
              checked={isNotApplicable}
              disabled={disabled}
              hasContent={hasPickerContent}
              onEnable={handleEnableNotApplicable}
              onDisable={handleDisableNotApplicable}
              className="flex shrink-0 items-center"
            />
          )}
        </div>
      )}
      
      {/* Show badges for multiselect mode */}
      {allowMultiselect && normalizedSelection.length > 0 && !hideSelectionChips && (
        <div
          data-picker-track
          className={getPickerTrackClasses(true)}
          onClick={handlePickerTrackClick}
        >
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 overflow-hidden">
            {normalizedSelection.map((option) => {
              const optionId = String(option.id || '');
              const optionLabel =
                typeof option.label === 'string'
                  ? option.label
                  : (resolveDisplayLabel(option.label, language, defaultLang) || optionId);
              const optionIcon = option.icon;
              const optionColor = option.color;
              const optionCodeRaw =
                (typeof option.code === 'string' && option.code.trim()) ||
                (typeof option.entityCode === 'string' && option.entityCode.trim()) ||
                '';
              const chipParts = splitPickerChipLabel(optionLabel, optionCodeRaw || undefined);
              const optionCode = chipParts.code || '';
              const chipLabel = chipParts.label;
              
              const isHexColor = (color: string): boolean => {
                return color.startsWith('#');
              };
              
              const isTailwindClasses = (color: string): boolean => {
                return color.includes('bg-') || 
                       color.includes('text-') || 
                       color.includes('border-') ||
                       color.includes('rounded-') ||
                       /^[a-z]+-[a-z0-9-]+/.test(color);
              };
              
              // Determine badge variant or style based on color
              let badgeVariant: any = 'outline';
              let badgeClassName = cn(segmentedFieldChipClasses, 'text-xs! gap-1');
              let badgeStyle: React.CSSProperties | undefined = undefined;
              
              if (optionColor) {
                if (isHexColor(optionColor)) {
                  // Hex color - use inline style
                  badgeStyle = { backgroundColor: optionColor, color: '#fff', border: 'none' };
                } else if (isTailwindClasses(optionColor)) {
                  // Tailwind classes - use as-is
                  const hasTextColor = optionColor.includes('text-');
                  const defaultTextColor = hasTextColor ? '' : 'text-white';
                  badgeClassName = cn(badgeClassName, defaultTextColor, optionColor);
                } else {
                  // Color name (purple, violet, etc.) - convert to valid badge variant
                  badgeVariant = getValidBadgeVariant(optionColor);
                }
              } else {
                // Default slate chip when option has no color
                badgeClassName = cn(
                  badgeClassName,
                  'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200/80 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600',
                );
              }
              
              const showLabel = Boolean(chipLabel);

              const hasOptionUrl = Boolean(resolveOptionItemUrl(option));

              return (
                <Tooltip key={optionId}>
                  <TooltipTrigger asChild>
                    <span
                      data-picker-badge
                      className={cn(
                        'inline-flex max-w-full min-w-0 items-center',
                        (openOnBadgeClick || hasOptionUrl) && !isPickerDisabled && 'cursor-pointer',
                      )}
                    >
                      <Badge
                        variant={badgeVariant}
                        className={cn(
                          badgeClassName,
                          'h-auto min-h-7 max-w-full flex-nowrap items-center whitespace-normal',
                        )}
                        style={badgeStyle}
                      >
                        {wrapPickerBadgeLink(
                          optionId,
                          optionLabel,
                          <>
                            {optionCode ? (
                              <CodeBadge code={optionCode} showCopy={false} className="shrink-0" />
                            ) : null}
                            {optionIcon && (
                              <IconRenderer iconName={optionIcon} className="h-2.5 w-2.5 shrink-0" />
                            )}
                            {showLabel ? (
                              <span className={badgeLabelClassName}>{chipLabel}</span>
                            ) : null}
                          </>,
                          option,
                        )}
                        {!isPickerDisabled && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveItem(optionId);
                            }}
                            className="ms-0.5 inline-flex shrink-0 items-center justify-center rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 focus:outline-none p-0.5 transition-colors"
                            aria-label={`Remove ${optionLabel}`}
                          >
                            <X className="h-2.5 w-2.5" />
                          </button>
                        )}
                      </Badge>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-sm">
                    <span>{optionCode ? `${optionCode} · ${chipLabel || optionLabel}` : optionLabel}</span>
                  </TooltipContent>
                </Tooltip>
              );
            })}
          </div>
          <div className="ms-auto flex shrink-0 items-center gap-0.5 self-center" data-picker-track-action>
            {!isPickerDisabled && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  openPicker();
                }}
                className={segmentedFieldTrackActionClasses}
                aria-label="Add more items"
              >
                <Search className="h-4 w-4" />
              </Button>
            )}
            {renderBarcodeScanButton()}
            {!isPickerDisabled && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClear}
                className={segmentedFieldTrackActionClasses}
                aria-label="Clear all"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      )}

      {allowMultiselect && normalizedSelection.length > 0 && hideSelectionChips ? (
        <div
          data-picker-track
          className={getPickerTrackClasses()}
          onClick={handlePickerTrackClick}
        >
          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
            {getT(TRANSLATION_KEYS.LABEL_PICKER_N_SELECTED, language, defaultLang).replace(
              '{count}',
              String(normalizedSelection.length),
            )}
          </span>
          <div className="ms-auto flex shrink-0 items-center gap-0.5" data-picker-track-action>
            {!isPickerDisabled && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  openPicker();
                }}
                className={segmentedFieldTrackActionClasses}
                aria-label="Add documents"
              >
                <Search className="h-4 w-4" />
              </Button>
            )}
            {renderBarcodeScanButton()}
            {!isPickerDisabled ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClear}
                className={segmentedFieldTrackActionClasses}
                aria-label="Clear all"
              >
                <X className="h-4 w-4" />
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Show badges or input for single select or when no items selected in multiselect */}
      {(!allowMultiselect || normalizedSelection.length === 0) && (
        <div className="flex min-w-0 w-full">
          {normalizedSelection.length > 0 ? (
            <div
              data-picker-track
              className={cn(getPickerTrackClasses(), 'w-full min-w-0 overflow-hidden')}
              onClick={handlePickerTrackClick}
            >
              <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
                {normalizedSelection.map((option) => {
                  const optionId = String(option.id || '');
                  const optionLabel =
                    typeof option.label === 'string'
                      ? option.label
                      : (resolveDisplayLabel(option.label, language, defaultLang) || optionId);
                  const optionIcon = option.icon;
                  const optionColor = option.color;
                  const optionCodeRaw =
                    (typeof option.code === 'string' && option.code.trim()) ||
                    (typeof option.entityCode === 'string' && option.entityCode.trim()) ||
                    '';
                  const chipParts = splitPickerChipLabel(optionLabel, optionCodeRaw || undefined);
                  const optionCode = chipParts.code || '';
                  const chipLabel = chipParts.label;
                  
                  const isHexColor = (color: string): boolean => {
                    return color.startsWith('#');
                  };
                  
                  const isTailwindClasses = (color: string): boolean => {
                    return color.includes('bg-') || 
                           color.includes('text-') || 
                           color.includes('border-') ||
                           color.includes('rounded-') ||
                           /^[a-z]+-[a-z0-9-]+/.test(color);
                  };
                  
                  const iconEl = optionIcon ? (
                    <IconRenderer iconName={optionIcon} className="h-2.5 w-2.5 shrink-0" />
                  ) : null;
                  const codeEl = optionCode ? (
                    <CodeBadge code={optionCode} showCopy={false} className="shrink-0" />
                  ) : null;
                  const showLabel = Boolean(chipLabel);
                  const labelEl = showLabel ? (
                    <span className={cn(badgeLabelClassName)}>{chipLabel}</span>
                  ) : null;

                  const singleSelectChipClasses = cn(
                    segmentedFieldChipClasses,
                    'h-auto min-h-7 min-w-0 max-w-full shrink flex-nowrap items-center whitespace-normal text-xs! gap-1',
                  );
                  
                  let badgeContent: React.ReactNode;
                  
                  // Use getValidBadgeVariant to convert color to valid badge variant
                  if (optionColor) {
                    if (isHexColor(optionColor)) {
                      // Hex color - use inline style
                      badgeContent = (
                        <div 
                          className={cn(singleSelectChipClasses, 'border-transparent')}
                          style={{ backgroundColor: optionColor, color: '#fff', border: 'none' }}
                        >
                          {codeEl}
                          {iconEl}
                          {labelEl}
                        </div>
                      );
                    } else if (isTailwindClasses(optionColor)) {
                      // Tailwind classes - use as-is
                      const hasTextColor = optionColor.includes('text-');
                      const defaultTextColor = hasTextColor ? '' : 'text-white';
                      badgeContent = (
                        <div className={cn(singleSelectChipClasses, defaultTextColor, optionColor)}>
                          {codeEl}
                          {iconEl}
                          {labelEl}
                        </div>
                      );
                    } else {
                      // Color name (purple, violet, etc.) - convert to valid badge variant
                      const badgeVariant = getValidBadgeVariant(optionColor);
                      badgeContent = (
                        <Badge variant={badgeVariant} className={singleSelectChipClasses}>
                          {codeEl}
                          {iconEl}
                          {labelEl}
                        </Badge>
                      );
                    }
                  } else {
                    // Default badge with icon if no color
                    badgeContent = (
                      <Badge
                        variant="outline"
                        className={cn(
                          singleSelectChipClasses,
                          'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200/80 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600',
                        )}
                      >
                        {codeEl}
                        {iconEl}
                        {labelEl}
                      </Badge>
                    );
                  }
                  
                  return (
                    <Tooltip key={optionId}>
                      <TooltipTrigger asChild>
                        {wrapPickerBadgeLink(
                          optionId,
                          optionLabel,
                          <span
                            data-picker-badge
                            className={cn(
                              'inline-flex min-w-0 max-w-full items-center',
                              (openOnBadgeClick || Boolean(resolveOptionItemUrl(option))) &&
                                !isPickerDisabled &&
                                'cursor-pointer',
                            )}
                          >
                            {badgeContent}
                          </span>,
                          option,
                        )}
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-sm">
                        <span>{optionCode ? `${optionCode} · ${chipLabel || optionLabel}` : optionLabel}</span>
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
              <div className="ms-auto flex shrink-0 items-center gap-0.5" data-picker-track-action>
                {!isPickerDisabled && !allowMultiselect && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleClear}
                    className={segmentedFieldTrackActionClasses}
                    aria-label="Clear selection"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
                {!isPickerDisabled && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      openPicker();
                    }}
                    disabled={isResolvingSourceUrl}
                    className={segmentedFieldTrackActionClasses}
                    aria-label="Change selection"
                  >
                    <Search className="h-4 w-4" />
                  </Button>
                )}
                {renderBarcodeScanButton()}
              </div>
            </div>
          ) : (
            /* Empty selection — same track dimensions as toggle group */
            <div
              data-picker-track
              className={cn(getPickerTrackClasses(), 'relative flex-1')}
              onClick={handlePickerTrackClick}
            >
              <input
                id={fieldName}
                name={fieldName}
                type="text"
                value={isNotApplicable ? notApplicableLabel : getDisplayValue() || ''}
                placeholder={isNotApplicable ? notApplicableLabel : fieldPlaceholder}
                readOnly
                onClick={() => {
                  if (!isNotApplicable) openPicker();
                }}
                onFocus={onFocus}
                onBlur={onBlur}
                disabled={isPickerDisabled || isResolvingSourceUrl}
                className={segmentedFieldTrackInputClasses}
              />
              <div className="ms-auto flex shrink-0 items-center gap-0.5" data-picker-track-action>
              {!isPickerDisabled && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  openPicker();
                }}
                disabled={isResolvingSourceUrl}
                className={segmentedFieldTrackActionClasses}
                aria-label="Open picker"
              >
                <Search className="h-4 w-4" />
              </Button>
              )}
              {renderBarcodeScanButton()}
              </div>
            </div>
          )}
        </div>
      )}
      {queryParamsBlocked ? (
        <p className="mt-1 text-xs text-muted-foreground">{queryParamsBlockedMessage}</p>
      ) : null}
      {error && (
        <p className={errorTextClasses} role="alert">
          {error}
        </p>
      )}
      
      {/* Always render PopupPicker if we have targetSchemaId, sourceUrl, or staticItems */}
      {/* This ensures the picker is available even if schema fetch fails or is still loading */}
      {(targetSchemaId || sourceUrl || staticItems) && (
        <PopupPicker
          isOpen={isPickerOpen}
          onClose={() => setIsPickerOpen(false)}
          schemaId={targetSchemaId || undefined}
          sourceUrl={sourceUrl}
          schema={pickerSchema || undefined}
          contentClassName={(config as any).pickerContentClassName}
          onSelect={handleSelect}
          title={pickerTitle}
          description={pickerDescription}
          canViewList={canViewList}
          viewListUrl={targetSchemaId ? `/page/${targetSchemaId}` : undefined}
          viewListReferenceSchema={referenceSchema}
          viewListReferenceEntityId={viewListReferenceEntityId}
          allowMultiselect={allowMultiselect}
          minItems={minItems}
          maxItems={maxItems}
          requireConfirm={requireConfirm}
          confirmButtonText={confirmButtonText}
          showAddButton={showAddButton}
          selectedIds={selectedIdsForPicker}
          selectedItems={selectedItemsForPicker}
          columnMap={columnMap}
          pageSize={pageSize}
          sortType={sortType}
          sourceColumnRoles={effectiveSourceColumnRoles}
          callerName={(config as any).callerName || (config as any)?.metadata?.callerName}
          enableGrouping={enableGrouping}
          groupingDefaultState={groupingDefaultState}
          showCategoryAsHierarchy={showCategoryAsHierarchy}
          mustSelectLeaves={
            (config as any).mustSelectLeaves === true ||
            (config as any)?.metadata?.mustSelectLeaves === true ||
            (targetSchemaId === 'parameter-items' && String((config as any).name ?? '') !== 'parent')
          }
          staticItems={staticItems}
          onRefresh={(config as any).onRefresh}
          queryParams={effectiveQueryParams as any}
          requestBody={resolvedRequestBody}
          blockRemoteFetch={queryParamsBlocked || isLoadingLookupContext}
          pickerDefaultValues={pickerDefaultValues}
          includeIds={includeIdsFromConfig}
          excludeIds={excludeIdsFromConfig}
        />
      )}

      {showBarcodeScanner && (
        <BarcodeScannerWrapper
          open={isBarcodeScannerOpen}
          onOpenChange={setIsBarcodeScannerOpen}
          title={typeof fieldLabel === 'string' ? fieldLabel : 'Scan barcode'}
          enableMultipleScan={allowMultiselect}
          enableBeep
          onScan={handleBarcodeScan}
          onMultiScan={handleBarcodeMultiScan}
        />
      )}
    </div>
    </TooltipProvider>
  );
};

PickerInput.displayName = 'PickerInput';
