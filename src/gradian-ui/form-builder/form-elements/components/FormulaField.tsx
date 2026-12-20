'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Edit2, Calculator, RefreshCw } from 'lucide-react';
import { cn } from '@/gradian-ui/shared/utils';
import { FormulaInput, FormulaViewDialog, formatFormulaResult } from '@/gradian-ui/formula-engine';
import { useFormulaEvaluation } from '@/gradian-ui/formula-engine/hooks/useFormulaEvaluation';
import { FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { baseInputClasses, getLabelClasses, errorTextClasses, inputErrorBorderClasses } from '../utils/field-styles';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { extractVariableValues, substituteVariablesWithFieldNames, formulaWithFieldNamesToKaTeX, formulaTextUnsupportedByKaTeX, createCalculationBreakdownWithFieldNames, formatModuloOperatorForPlainText } from '@/gradian-ui/formula-engine/utils/formula-visualization';
import { resolveUnit } from '@/gradian-ui/formula-engine/utils/unit-resolver';
import { FormulaContext } from '@/gradian-ui/formula-engine/utils/formula-parser';
import { FieldThresholdCaption, resolveFieldThresholdCaption } from './FieldThresholdCaption';
import { resolveFormulaDisplayFormatOptions } from '../utils/field-decimal-utils';
import { areFormFieldValuesEqual } from '../../utils/form-field-value-equal.util';
import { IconRenderer, isValidLucideIcon } from '@/gradian-ui/shared/utils/icon-renderer';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

// Component for unit tooltip with touch support
const UnitTooltip: React.FC<{
  icon: string;
  label: string;
  color?: string | null;
}> = ({ icon, label, color }) => {
  const [open, setOpen] = useState(false);
  // Force neutral icon color to avoid theme accent (blue) bleed
  const iconStyle = undefined;
  const labelStyle = color ? { color } : undefined;

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger asChild>
          <span 
            className="cursor-help inline-flex items-center touch-manipulation text-slate-700 dark:text-slate-300"
            onTouchStart={(e) => {
              e.preventDefault();
              setOpen(true);
            }}
            onClick={(e) => {
              e.preventDefault();
              setOpen(!open);
            }}
          >
            <IconRenderer 
              iconName={icon} 
              className={cn(
                "h-4 w-4",
                "text-slate-700 dark:text-slate-300"
              )}
              style={iconStyle}
            />
          </span>
        </TooltipTrigger>
        <TooltipContent 
          side="top" 
          sideOffset={4} 
          className="z-50 text-slate-900 dark:text-slate-100"
          onTouchStart={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2">
            <IconRenderer 
              iconName={icon} 
              className={cn(
                "h-3.5 w-3.5",
                "text-slate-700 dark:text-slate-300"
              )}
              style={iconStyle}
            />
            <span 
              className={cn(
                !labelStyle && "text-slate-700 dark:text-slate-300",
                "!text-slate-700 dark:!text-slate-300"
              )} 
              style={labelStyle}
            >
              {label}
            </span>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

export interface FormulaFieldProps {
  config: FormField;
  value?: any;
  onChange?: (value: any) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  error?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  /** Full form values for threshold band resolution (`{{formData.*}}`). */
  formData?: Record<string, unknown>;
}

/**
 * Formula Field Component
 * 
 * Displays a calculated value based on a formula expression.
 * Fields with formulas are disabled by default (read-only).
 * Can optionally show formula editor for configuration.
 */
export const FormulaField: React.FC<FormulaFieldProps> = ({
  config,
  value,
  onChange,
  onBlur,
  onFocus,
  error,
  disabled = false,
  required = false,
  className,
  formData: formDataProp,
}) => {
  const [isEditing, setIsEditing] = React.useState(false);
  const [localFormula, setLocalFormula] = React.useState(config.formula || '');
  const [referenceData, setReferenceData] = React.useState<Record<string, any[]>>({});
  const [enrichedFormData, setEnrichedFormData] = React.useState<Record<string, any>>({});
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [hasFetchedOnce, setHasFetchedOnce] = React.useState(false);
  const lastEntityIdRef = React.useRef<string | undefined>(undefined);
  const isFetchingRef = React.useRef(false); // Prevent concurrent fetches
  const fetchTimeoutRef = React.useRef<NodeJS.Timeout | null>(null); // For debouncing

  // Get form data from context
  const formData = useDynamicFormContextStore((s) => s.formData);
  const formSchema = useDynamicFormContextStore((s) => s.formSchema);
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  // Store formData in a ref to avoid stale closures
  const formDataRef = React.useRef(formData);
  React.useEffect(() => {
    formDataRef.current = formData;
  }, [formData]);

  // Formula is disabled by default (read-only calculated field)
  const isDisabled = disabled || true; // Always disabled for formula fields (calculated)

  // Extract dependencies to fetch reference data and related entity data
  const dependencies = useMemo(() => {
    if (!localFormula) return [];
    // Match {{reference.fieldName}} or {{reference.fieldName.property.aggregation}}
    const refPattern = /\{\{reference\.([^.]+)(?:\.[^}]+)*\}\}/g;
    const matches: string[] = [];
    let match;
    while ((match = refPattern.exec(localFormula)) !== null) {
      // Extract just the field name (first part after 'reference.')
      const fieldName = match[1];
      if (fieldName && !matches.includes(fieldName)) {
        matches.push(fieldName);
      }
    }
    return matches;
  }, [localFormula]);

  // Extract picker field dependencies (for nested property access like tenderItem.quantity)
  const pickerFieldDependencies = useMemo(() => {
    if (!localFormula) return [];
    const pattern = /\{\{formData\.([^.]+)\.([^}]+)\}\}/g;
    const matches: Array<{ field: string; property: string }> = [];
    let match;
    while ((match = pattern.exec(localFormula)) !== null) {
      matches.push({ field: match[1], property: match[2] });
    }
    return matches;
  }, [localFormula]);

  // Fetch reference data for picker fields and related entity data
  // Only fetch once on mount or when entity ID changes, unless manually refreshed
  const fetchReferenceData = React.useCallback(async (forceRefresh = false) => {
    // Skip if already fetched and not forcing refresh
    if (hasFetchedOnce && !forceRefresh) {
      return;
    }

    // Prevent concurrent fetches
    if (isFetchingRef.current) {
      return;
    }

    isFetchingRef.current = true;
    setIsRefreshing(true);
    
    try {
      const refData: Record<string, any[]> = {};
      const enriched: Record<string, any> = {};
      
      const currentFormData = formData;
      const currentFormSchema = formSchema;

      // Fetch related entity data for picker fields with nested property access
      for (const { field } of pickerFieldDependencies) {
        const fieldValue = currentFormData?.[field];
        
        // If field is a picker field with an ID, fetch the full entity
        if (fieldValue) {
          let entityId: string | null = null;
          
          // Handle array (multi-select picker) - get first item
          if (Array.isArray(fieldValue) && fieldValue.length > 0) {
            const firstItem = fieldValue[0];
            entityId = typeof firstItem === 'object' && firstItem !== null 
              ? (firstItem.id || firstItem) 
              : firstItem;
          }
          // Handle object (single-select picker)
          else if (typeof fieldValue === 'object' && fieldValue !== null) {
            entityId = fieldValue.id || fieldValue;
          }
          // Handle string ID
          else if (typeof fieldValue === 'string') {
            entityId = fieldValue;
          }

          // If we have an ID and the field exists in schema, fetch the entity
          if (entityId && currentFormSchema) {
            const fieldConfig = currentFormSchema.fields?.find(f => f.name === field);
            const component = String(fieldConfig?.component ?? '').toLowerCase();
            const isPickerLike =
              component === 'picker' ||
              component === 'popup-picker' ||
              component === 'select';
            if (isPickerLike && fieldConfig?.targetSchema) {
              try {
                const response = await apiRequest<any>(
                  `/api/data/${fieldConfig.targetSchema}/${entityId}`
                );
                
                if (response.success && response.data) {
                  // Keep any score already present on the live form value.
                  const liveItems = Array.isArray(fieldValue)
                    ? fieldValue
                    : fieldValue && typeof fieldValue === 'object'
                      ? [fieldValue]
                      : [];
                  const liveScore = liveItems.find(
                    (item) =>
                      item &&
                      typeof item === 'object' &&
                      (item as { calculationValue?: unknown }).calculationValue != null,
                  ) as { calculationValue?: unknown } | undefined;
                  enriched[field] = {
                    ...response.data,
                    ...(liveScore?.calculationValue != null &&
                    response.data.calculationValue == null
                      ? { calculationValue: liveScore.calculationValue }
                      : {}),
                  };
                }
              } catch (err) {
                console.warn(`Failed to fetch entity data for ${field}:`, err);
              }
            }
          }
        }
      }
      
      // Update enriched form data state
      if (Object.keys(enriched).length > 0) {
        setEnrichedFormData(enriched);
      }

      for (const fieldName of dependencies) {
        // First, check if we have the field value directly in formData (for new/edit forms)
        const fieldValue = currentFormData?.[fieldName];
        
        if (fieldValue && Array.isArray(fieldValue) && fieldValue.length > 0) {
          // Use the picker field value directly (already resolved)
          // These are typically objects with id, label, and potentially other fields
          refData[fieldName] = fieldValue;
          continue;
        }

        // If no direct value and we have an entity ID, try to fetch from relations
        if (currentFormData?.id && currentFormSchema) {
          const entityId = currentFormData.id;
          if (!entityId) continue;

          // First, try to find as a picker field
          const field = currentFormSchema.fields?.find(f => f.name === fieldName);
          if (field?.component === 'picker' && field.targetSchema) {
            try {
              // Fetch relations for this picker field
              const queryParams = new URLSearchParams();
              queryParams.append('sourceSchema', currentFormSchema.id || '');
              queryParams.append('sourceId', entityId);
              queryParams.append('relationTypeId', 'HAS_FIELD_VALUE');
              queryParams.append('fieldId', field.id || field.name);
              queryParams.append('resolveTargets', 'true');

              const response = await apiRequest<Array<{
                targetId: string;
                targetData?: any;
              }>>(`/api/relations?${queryParams.toString()}`);

              if (response.success && Array.isArray(response.data)) {
                // Extract values from relations
                const values = response.data
                  .map(rel => {
                    if (rel.targetData) {
                      return rel.targetData;
                    }
                    return { id: rel.targetId };
                  })
                  .filter(Boolean);

                refData[fieldName] = values;
                continue;
              }
            } catch (err) {
              console.warn(`Failed to fetch reference data for ${fieldName}:`, err);
            }
          }

          // If not found as picker field, try to find as repeating section
          // Check if there's a repeating section that targets a schema matching the field name
          // Convert fieldName (camelCase) to kebab-case for schema matching
          const fieldNameKebab = fieldName.replace(/([A-Z])/g, '-$1').toLowerCase();
          const fieldNameNoHyphens = fieldName.replace(/-/g, '');
          const schemaNameNoHyphens = (schemaName: string) => schemaName.replace(/-/g, '');
          
          const repeatingSection = currentFormSchema.sections?.find(s => 
            s.isRepeatingSection && 
            s.repeatingConfig?.targetSchema &&
            // Match field name to schema (e.g., "quotationItems" -> "quotation-items")
            (s.repeatingConfig.targetSchema === fieldName || 
             s.repeatingConfig.targetSchema === fieldNameKebab ||
             schemaNameNoHyphens(s.repeatingConfig.targetSchema) === fieldNameNoHyphens)
          );

          if (repeatingSection?.repeatingConfig) {
            try {
              // Fetch relations for repeating section
              const queryParams = new URLSearchParams();
              queryParams.append('sourceSchema', currentFormSchema.id || '');
              queryParams.append('sourceId', entityId);
              queryParams.append('relationTypeId', repeatingSection.repeatingConfig.relationTypeId || '');
              if (repeatingSection.repeatingConfig.targetSchema) {
                queryParams.append('targetSchema', repeatingSection.repeatingConfig.targetSchema);
              }
              queryParams.append('resolveTargets', 'true');

              const response = await apiRequest<Array<{
                targetId: string;
                targetData?: any;
              }>>(`/api/relations?${queryParams.toString()}`);

              if (response.success && Array.isArray(response.data)) {
                // Extract values from relations
                const values = response.data
                  .map(rel => {
                    if (rel.targetData) {
                      return rel.targetData;
                    }
                    // If no targetData, fetch the entity
                    return { id: rel.targetId };
                  })
                  .filter(Boolean);

                // Fetch full entity data if we only have IDs
                const enrichedValues = await Promise.all(
                  values.map(async (item) => {
                    if (item.id && Object.keys(item).length === 1 && repeatingSection.repeatingConfig?.targetSchema) {
                      try {
                        const entityResponse = await apiRequest<any>(
                          `/api/data/${repeatingSection.repeatingConfig.targetSchema}/${item.id}`
                        );
                        if (entityResponse.success && entityResponse.data) {
                          return entityResponse.data;
                        }
                      } catch (err) {
                        console.warn(`Failed to fetch entity ${item.id}:`, err);
                      }
                    }
                    return item;
                  })
                );

                refData[fieldName] = enrichedValues;
              }
            } catch (err) {
              console.warn(`Failed to fetch repeating section data for ${fieldName}:`, err);
            }
          }
        }
      }

      setReferenceData(refData);
      setHasFetchedOnce(true);
      setIsRefreshing(false);
      isFetchingRef.current = false;
    } catch (error) {
      setIsRefreshing(false);
      isFetchingRef.current = false;
      throw error;
    }
  }, [formSchema, dependencies, pickerFieldDependencies, hasFetchedOnce]);
  
  // Store fetchReferenceData in a ref to avoid dependency issues
  const fetchReferenceDataRef = React.useRef(fetchReferenceData);
  React.useEffect(() => {
    fetchReferenceDataRef.current = fetchReferenceData;
  }, [fetchReferenceData]);

  // Map reference dependencies to repeating section IDs
  const referencedSectionIds = useMemo(() => {
    if (!formSchema || dependencies.length === 0) return [];
    
    const sectionIds: string[] = [];
    
    for (const fieldName of dependencies) {
      // Convert fieldName (camelCase or kebab-case) to match schema
      const fieldNameKebab = fieldName.replace(/([A-Z])/g, '-$1').toLowerCase();
      const fieldNameNoHyphens = fieldName.replace(/-/g, '');
      const schemaNameNoHyphens = (schemaName: string) => schemaName.replace(/-/g, '');
      
      // Find matching repeating section
      const section = formSchema.sections?.find(s => 
        s.isRepeatingSection && 
        s.repeatingConfig?.targetSchema &&
        (s.repeatingConfig.targetSchema === fieldName || 
         s.repeatingConfig.targetSchema === fieldNameKebab ||
         schemaNameNoHyphens(s.repeatingConfig.targetSchema) === fieldNameNoHyphens)
      );
      
      if (section) {
        sectionIds.push(section.id);
      }
    }
    
    return sectionIds;
  }, [formSchema, dependencies]);

  // Watch for changes in referenced repeating sections and refresh calculation
  // Track section data for change detection
  const sectionDataRef = React.useRef<Record<string, { 
    length: number; 
    itemIds: string[]; 
    items?: Array<Record<string, any>>;
  }>>({});
  
  // Track if we're currently processing a refresh to prevent infinite loops
  const isProcessingRefreshRef = React.useRef(false);

  // Refresh when referenced sections change (items added/removed/updated)
  // Use a ref to track the last formData to avoid re-running on every formData change
  const lastFormDataRef = React.useRef<any>(null);
  
  useEffect(() => {
    if (referencedSectionIds.length === 0 || !hasFetchedOnce || isProcessingRefreshRef.current) {
      // Still update tracked data even if we're not refreshing
      if (formDataRef.current && referencedSectionIds.length > 0) {
        for (const sectionId of referencedSectionIds) {
          const sectionData = formDataRef.current?.[sectionId];
          if (sectionData !== undefined) {
            sectionDataRef.current[sectionId] = {
              length: Array.isArray(sectionData) ? sectionData.length : 0,
              itemIds: Array.isArray(sectionData) 
                ? sectionData.map((item: any) => item?.id || JSON.stringify(item)).filter(Boolean)
                : [],
              items: Array.isArray(sectionData) 
                ? sectionData.map((item: any) => {
                    const filtered: Record<string, any> = {};
                    if (item && typeof item === 'object') {
                      Object.keys(item).forEach(key => {
                        if (typeof item[key] === 'number' || typeof item[key] === 'string') {
                          filtered[key] = item[key];
                        }
                      });
                    }
                    return filtered;
                  })
                : []
            };
          }
        }
      }
      lastFormDataRef.current = formData;
      return;
    }

    // Clear any pending timeout
    if (fetchTimeoutRef.current) {
      clearTimeout(fetchTimeoutRef.current);
      fetchTimeoutRef.current = null;
    }

    let shouldRefresh = false;

    for (const sectionId of referencedSectionIds) {
      const sectionData = formDataRef.current?.[sectionId];
      const currentLength = Array.isArray(sectionData) ? sectionData.length : 0;
      const currentItemIds = Array.isArray(sectionData) 
        ? sectionData.map((item: any) => item?.id || JSON.stringify(item)).filter(Boolean)
        : [];

      const prevData = sectionDataRef.current[sectionId];
      
      // Check if length changed (item added/removed)
      if (!prevData || prevData.length !== currentLength) {
        shouldRefresh = true;
        break;
      }

      // Check if any item IDs changed (item updated or replaced)
      if (prevData.itemIds.length !== currentItemIds.length ||
          prevData.itemIds.some((id, idx) => id !== currentItemIds[idx])) {
        shouldRefresh = true;
        break;
      }

      // Check if any item's key fields changed (for items that might affect calculation)
      if (Array.isArray(sectionData)) {
        for (let i = 0; i < sectionData.length; i++) {
          const item = sectionData[i];
          const prevItem = prevData?.items?.[i];
          
          if (prevItem) {
            // Compare numeric and string fields that might be used in formulas
            const itemKeys = Object.keys(item || {}).filter(key => 
              typeof item[key] === 'number' || typeof item[key] === 'string'
            );
            
            const hasChanged = itemKeys.some(key => item[key] !== prevItem[key]);
            if (hasChanged) {
              shouldRefresh = true;
              break;
            }
          }
        }
      }

      if (shouldRefresh) break;
    }

    if (shouldRefresh) {
      // Mark that we're processing a refresh to prevent re-triggering
      isProcessingRefreshRef.current = true;
      
      // Debounce the refresh to prevent rapid successive calls
      fetchTimeoutRef.current = setTimeout(() => {
        // Only proceed if we're still supposed to refresh and not already fetching
        if (!isFetchingRef.current) {
          // Refresh the reference data when sections change
          setHasFetchedOnce(false);
          fetchReferenceDataRef.current(true).finally(() => {
            // Reset the processing flag after fetch completes
            isProcessingRefreshRef.current = false;
            fetchTimeoutRef.current = null;
          });
        } else {
          isProcessingRefreshRef.current = false;
          fetchTimeoutRef.current = null;
        }
      }, 500); // 500ms debounce to prevent rapid calls
    } else {
      // Update tracked data (only if we're not processing a refresh)
      for (const sectionId of referencedSectionIds) {
        const sectionData = formDataRef.current?.[sectionId];
        sectionDataRef.current[sectionId] = {
          length: Array.isArray(sectionData) ? sectionData.length : 0,
          itemIds: Array.isArray(sectionData) 
            ? sectionData.map((item: any) => item?.id || JSON.stringify(item)).filter(Boolean)
            : [],
          items: Array.isArray(sectionData) 
            ? sectionData.map((item: any) => {
                const filtered: Record<string, any> = {};
                if (item && typeof item === 'object') {
                  Object.keys(item).forEach(key => {
                    if (typeof item[key] === 'number' || typeof item[key] === 'string') {
                      filtered[key] = item[key];
                    }
                  });
                }
                return filtered;
              })
            : []
        };
      }
    }

    lastFormDataRef.current = formData;

    // Cleanup timeout on unmount
    return () => {
      if (fetchTimeoutRef.current) {
        clearTimeout(fetchTimeoutRef.current);
        fetchTimeoutRef.current = null;
      }
    };
  }, [referencedSectionIds, hasFetchedOnce]); // Removed formData from dependencies

  // Fetch once on mount or when entity ID changes (not on every formData change)
  useEffect(() => {
    const entityId = formData?.id;
    const schemaId = formSchema?.id;
    
    // Reset hasFetchedOnce when entity ID changes (new entity loaded)
    if (entityId && lastEntityIdRef.current !== entityId) {
      setHasFetchedOnce(false);
      lastEntityIdRef.current = entityId;
    }
    
    // Fetch if we have an entity ID, schema, dependencies, and haven't fetched yet
    // Also check if we're not already fetching
    if (entityId && schemaId && !hasFetchedOnce && !isFetchingRef.current && (dependencies.length > 0 || pickerFieldDependencies.length > 0)) {
      fetchReferenceDataRef.current(false);
    }
  }, [formData?.id, formSchema?.id, hasFetchedOnce, dependencies.length, pickerFieldDependencies.length]);

  // Listen for form reset events (e.g., when form is reset in a dialog)
  useEffect(() => {
    const handleFormReset = (event: CustomEvent) => {
      // Only refresh if this formula field belongs to the reset form
      const resetSchemaId = event.detail?.schemaId;
      if (!resetSchemaId || resetSchemaId !== formSchema?.id) {
        return;
      }
      
      // Defer state updates to avoid updating during render
      // Use setTimeout to schedule updates after the current render cycle
      setTimeout(() => {
        // Reset fetch state and refresh formulas
        setHasFetchedOnce(false);
        isFetchingRef.current = false; // Reset fetch flag
        if (formData?.id && (dependencies.length > 0 || pickerFieldDependencies.length > 0)) {
          fetchReferenceDataRef.current(true);
        }
      }, 0);
    };

    window.addEventListener('form-reset', handleFormReset as EventListener);
    return () => {
      window.removeEventListener('form-reset', handleFormReset as EventListener);
    };
  }, [formSchema?.id, formData?.id, dependencies.length, pickerFieldDependencies.length]);

  // Merge enriched form data with original form data
  // IMPORTANT: Exclude the formula field's own value from formData to prevent it from interfering with calculation
  // Formula fields should always be calculated, not use stored values
  const effectiveFormData = useMemo(() => {
    const cleanedFormData = { ...(formData || {}) };
    // Prefer live section values (formDataProp) over the store snapshot. Store publish
    // can lag, and SOD formulas need calculationValue from the current select values.
    if (formDataProp && typeof formDataProp === 'object') {
      for (const [key, propValue] of Object.entries(formDataProp)) {
        if (propValue !== undefined) {
          cleanedFormData[key] = propValue;
        }
      }
    }
    // Remove the formula field's value from formData to ensure calculation uses dependencies, not stored value
    if (config.name && cleanedFormData[config.name] !== undefined) {
      delete cleanedFormData[config.name];
    }
    // Enriched entity fetches fill nested properties, but never drop a stored score
    // already present on the live select/picker value (e.g. calculationValue).
    const merged = { ...cleanedFormData, ...enrichedFormData };
    for (const [key, liveValue] of Object.entries(cleanedFormData)) {
      const enrichedValue = enrichedFormData[key];
      if (enrichedValue == null || liveValue == null) continue;
      const liveItems = Array.isArray(liveValue) ? liveValue : [liveValue];
      const liveScore = liveItems.find(
        (item) =>
          item &&
          typeof item === 'object' &&
          (item as { calculationValue?: unknown }).calculationValue != null,
      ) as { calculationValue?: unknown } | undefined;
      if (liveScore?.calculationValue == null) continue;
      if (enrichedValue && typeof enrichedValue === 'object' && !Array.isArray(enrichedValue)) {
        if ((enrichedValue as { calculationValue?: unknown }).calculationValue == null) {
          merged[key] = {
            ...(enrichedValue as Record<string, unknown>),
            calculationValue: liveScore.calculationValue,
          };
        }
      }
    }
    return merged;
  }, [formData, formDataProp, enrichedFormData, config.name]);

  // Evaluate formula
  const evaluation = useFormulaEvaluation({
    formula: localFormula,
    fieldName: config.name,
    formData: effectiveFormData,
    referenceData,
    enabled: !!localFormula
  });

  // Update value when evaluation changes
  // Only update if the evaluated value is actually a calculated result (not a string that looks like a formula)
  useEffect(() => {
    if (!onChange) return;
    const next = evaluation.value;
    if (next === null || next === undefined) return;
    if (typeof next === 'string' && next.includes('{{')) return;
    // NaN !== NaN would otherwise call onChange every render.
    // Number vs string / float noise must not mark the edit form dirty.
    if (areFormFieldValuesEqual(next, value)) return;
    onChange(next);
  }, [evaluation.value, value, onChange]);

  // Resolve unit expression (can be string, array, or object)
  const resolvedUnit = useMemo(() => {
    const unitExpression = config.formulaConfig?.unit;
    if (!unitExpression) return null;

    const context: FormulaContext = {
      formData: effectiveFormData,
      formSchema,
      pageData: undefined, // We'll get this from the hook if needed
      userData: useDynamicFormContextStore.getState().userData || undefined,
      referenceData: undefined
    };

    return resolveUnit(unitExpression, context, language, defaultLang);
  }, [config.formulaConfig?.unit, effectiveFormData, formSchema, language, defaultLang]);

  // Extract unit display info (for arrays/objects)
  // Use JSON.stringify for deep comparison to prevent infinite loops
  const resolvedUnitKey = useMemo(() => {
    if (!resolvedUnit) return null;
    try {
      return JSON.stringify(resolvedUnit);
    } catch {
      return String(resolvedUnit);
    }
  }, [resolvedUnit]);
  
  const unitDisplayInfo = useMemo(() => {
    if (!resolvedUnit) return null;
    
    // If it's an array, use first item
    if (Array.isArray(resolvedUnit) && resolvedUnit.length > 0) {
      const firstItem = resolvedUnit[0];
      if (typeof firstItem === 'object' && firstItem !== null) {
        return {
          icon: firstItem.icon || null,
          label: firstItem.label || firstItem.id || '',
          color: firstItem.color || null
        };
      }
      // If array item is not an object, treat as text
      if (typeof firstItem === 'string') {
        return {
          text: firstItem
        };
      }
    }
    
    // If it's an object directly
    if (typeof resolvedUnit === 'object' && resolvedUnit !== null && !Array.isArray(resolvedUnit)) {
      return {
        icon: resolvedUnit.icon || null,
        label: resolvedUnit.label || resolvedUnit.id || '',
        color: resolvedUnit.color || null
      };
    }
    
    // If it's a string, return as text
    if (typeof resolvedUnit === 'string') {
      return {
        text: resolvedUnit
      };
    }
    
    return null;
  }, [resolvedUnitKey]);
  
  // Memoize style objects to prevent re-renders
  // Use default text color (gray-700 dark:gray-300) when no color is specified
  const iconStyle = useMemo(() => {
    return unitDisplayInfo?.color ? { color: unitDisplayInfo.color } : undefined;
  }, [unitDisplayInfo?.color]);
  
  const labelStyle = useMemo(() => {
    return unitDisplayInfo?.color ? { color: unitDisplayInfo.color } : undefined;
  }, [unitDisplayInfo?.color]);

  const displayFormatOptions = useMemo(
    () => resolveFormulaDisplayFormatOptions(config),
    [config],
  );

  // Format display value (without unit - unit is shown separately)
  // IMPORTANT: Never display the formula string itself - only show calculated results
  const displayValue = useMemo(() => {
    if (evaluation.value === null || evaluation.value === undefined) {
      return '';
    }

    // Safety check: if evaluation.value is a string that looks like a formula, don't display it
    // This should never happen, but protect against it just in case
    if (typeof evaluation.value === 'string' && evaluation.value.includes('{{') && evaluation.value.includes('}}')) {
      console.warn(`FormulaField ${config.name}: evaluation returned formula string instead of calculated value. Formula: ${localFormula}`);
      return '';
    }

    const format = config.formulaConfig?.format || 'number';

    let formattedValue: string;

    if (typeof evaluation.value === 'number') {
      formattedValue = formatFormulaResult(evaluation.value, {
        ...displayFormatOptions,
        format,
      });
    } else {
      formattedValue = String(evaluation.value);
    }

    return formattedValue;
  }, [evaluation.value, config.formulaConfig?.format, config.name, localFormula, displayFormatOptions]);

  // Extract variable values for visualization
  const variableValues = useMemo(() => {
    if (!localFormula) return [];
    const userData = useDynamicFormContextStore.getState().userData;
    const context = {
      formData: effectiveFormData,
      formSchema,
      pageData: undefined, // We'll get this from the hook if needed
      userData: userData ? (userData as Record<string, any>) : undefined,
      referenceData
    };
    return extractVariableValues(localFormula, context, referenceData, formSchema, language);
  }, [localFormula, effectiveFormData, formSchema, referenceData, language]);

  // Create substituted formula with field names and values in math notation format
  const substitutedFormulaWithFieldNames = useMemo(() => {
    if (!localFormula) return '';
    return substituteVariablesWithFieldNames(localFormula, variableValues, formSchema, language, defaultLang);
  }, [localFormula, variableValues, formSchema, language, defaultLang]);

  // Create KaTeX formula with field names
  const katexFormula = useMemo(() => {
    if (!substitutedFormulaWithFieldNames) return '';
    try {
      return formulaWithFieldNamesToKaTeX(substitutedFormulaWithFieldNames);
    } catch {
      return substitutedFormulaWithFieldNames;
    }
  }, [substitutedFormulaWithFieldNames]);

  // Create calculation breakdown with field names
  const breakdown = useMemo(() => {
    if (!localFormula) return '';
    return createCalculationBreakdownWithFieldNames(
      localFormula,
      variableValues,
      evaluation.value,
      formSchema,
      language,
      defaultLang,
    );
  }, [localFormula, variableValues, evaluation.value, formSchema, language, defaultLang]);

  const showThresholdCaption = useMemo(
    () =>
      Boolean(
        resolveFieldThresholdCaption(
          {
            field: config,
            value: evaluation.value,
            formData: formDataProp ?? effectiveFormData,
            formSchema,
          },
          {
            formData,
            formSchema,
            userData: useDynamicFormContextStore.getState().userData,
            referenceData: useDynamicFormContextStore.getState().referenceData,
          },
        ),
      ),
    [
      config,
      evaluation.value,
      formDataProp,
      effectiveFormData,
      formSchema,
      formData,
    ],
  );

  // Handle formula editing (for configuration)
  const showEditor = config.formulaConfig?.showEditor ?? false;

  if (showEditor && isEditing) {
    return (
      <div className={cn('w-full', className)}>
        <FormulaInput
          value={localFormula}
          onChange={(newFormula) => {
            setLocalFormula(newFormula);
            // Update config if possible (this would need to be handled by parent)
            if (onChange) {
              // Store formula in a special way or trigger config update
            }
          }}
          onBlur={() => {
            setIsEditing(false);
            onBlur?.();
          }}
          onFocus={onFocus}
          error={evaluation.error || error}
          disabled={disabled}
          required={required}
          fieldName={config.name}
          formData={formData || {}}
          referenceData={referenceData}
          showPreview={true}
          decimalPoints={displayFormatOptions.decimalPoints}
        />
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setIsEditing(false)}
          >
            Done
          </Button>
        </div>
      </div>
    );
  }

  // Display mode (read-only)
  const fieldName = config.name;
  const fieldLabel = resolveDisplayLabel(config.label);
  const hasFormula = Boolean(localFormula && localFormula.trim() !== '');
  const trailingActionCount =
    1 + (showEditor ? 1 : 0) + (hasFormula ? 1 : 0);
  const inputEndPadding = resolvedUnit
    ? trailingActionCount >= 3
      ? 'pe-28'
      : trailingActionCount >= 2
        ? 'pe-24'
        : 'pe-20'
    : trailingActionCount >= 3
      ? 'pe-24'
      : trailingActionCount >= 2
        ? 'pe-16'
        : 'pe-10';

  const renderFieldLabel = () =>
    fieldLabel ? (
      <label htmlFor={fieldName} dir="auto" className={getLabelClasses({ error: Boolean(error || evaluation.error), required, disabled: isDisabled })}>
        {fieldLabel}
      </label>
    ) : null;

  return (
    <div className={cn('w-full', className)}>
      {renderFieldLabel()}
      <div className="relative flex items-center min-w-0">
          <input
            id={fieldName}
            name={fieldName}
            type="text"
            inputMode="decimal"
            value={displayValue}
            readOnly
            disabled={isDisabled}
            autoComplete="off"
            className={cn(
              baseInputClasses,
              'direction-auto text-xs whitespace-nowrap',
              inputEndPadding,
              (error || evaluation.error) && inputErrorBorderClasses,
              evaluation.error && !error && 'border-orange-500 focus-visible:ring-orange-300 focus-visible:border-orange-500 dark:border-orange-500 dark:focus-visible:ring-orange-400 dark:focus-visible:border-orange-500',
            )}
            placeholder={evaluation.error ? 'Formula error' : 'Calculated value'}
          />
          <div className="absolute end-1 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {/* Display unit inside input box, beside refresh button */}
            {unitDisplayInfo && (
              <span className="mr-1 flex items-center text-slate-700 dark:text-slate-300">
                {unitDisplayInfo.text ? (
                  // Fixed unit text (e.g., "ml", "kg")
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {unitDisplayInfo.text}
                  </span>
                ) : unitDisplayInfo.icon ? (
                  // Icon with tooltip (from picker field)
                  // Always try to render with IconRenderer - it will fallback to Text icon if invalid
                  <UnitTooltip 
                    icon={unitDisplayInfo.icon}
                    label={unitDisplayInfo.label || 'Unit'}
                    color={unitDisplayInfo.color || null}
                  />
                ) : unitDisplayInfo.label ? (
                  // Fallback to label if no icon
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {unitDisplayInfo.label}
                  </span>
                ) : null}
              </span>
            )}
            {showEditor && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0"
                onClick={() => setIsEditing(true)}
                disabled={disabled}
              >
                <Edit2 className="h-3 w-3" />
              </Button>
            )}
            {hasFormula && (
              <FormulaViewDialog
                formula={localFormula}
                katexTex={
                  katexFormula && !formulaTextUnsupportedByKaTeX(substitutedFormulaWithFieldNames)
                    ? katexFormula
                    : null
                }
                plainNotation={
                  substitutedFormulaWithFieldNames
                    ? formatModuloOperatorForPlainText(substitutedFormulaWithFieldNames)
                    : null
                }
                result={evaluation.value}
                error={evaluation.error}
                dependencies={evaluation.dependencies}
                // View/refresh must stay usable even when the calculated input is read-only
                // (Genora DSL sets formula fields `readonly`, which forms map to `disabled`).
                disabled={false}
                decimalPoints={displayFormatOptions.decimalPoints}
                format={config.formulaConfig?.format ?? 'number'}
                formSchema={formSchema}
              />
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0"
              onClick={() => {
                if (!isFetchingRef.current) {
                  setHasFetchedOnce(false);
                  isFetchingRef.current = false; // Reset flag before manual refresh
                  fetchReferenceDataRef.current(true);
                }
              }}
              disabled={isRefreshing}
              title="Refresh formula calculation"
              aria-label="Refresh formula calculation"
            >
              <RefreshCw className={cn("h-4 w-4 text-slate-400 dark:text-slate-500", isRefreshing && "animate-spin")} />
            </Button>
          </div>
        </div>

      {showThresholdCaption && (
        <div className="mt-1">
          <FieldThresholdCaption
            field={config}
            value={evaluation.value}
            formData={formDataProp ?? effectiveFormData}
            formSchema={formSchema}
          />
        </div>
      )}

      {/* Error display */}
      {evaluation.error && (
        <div className="text-xs text-orange-600 dark:text-orange-400 flex items-center gap-1">
          <Calculator className="h-3 w-3" />
          <span>{evaluation.error}</span>
        </div>
      )}

      {error && (
        <div className={errorTextClasses}>{error}</div>
      )}
    </div>
  );
};

FormulaField.displayName = 'FormulaField';

