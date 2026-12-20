'use client';

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { BusinessRule, ConditionGroup as ConditionGroupType, Property } from '../types';
import { useBusinessRule } from '../hooks/useBusinessRule';
import { useLogicalOperators } from '../hooks/useLogicalOperators';
import { useProperties } from '../hooks/useProperties';
import { ValidationMessage } from './ValidationMessage';
import { BusinessRuleSkeleton } from './BusinessRuleSkeleton';
import { CodeViewer } from '@/gradian-ui/shared/components/CodeViewer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  CheckCircle,
  FlaskConical,
  ListFilter,
  Loader2,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Upload,
  Workflow,
} from 'lucide-react';
import { createEmptyGroup, validateRule } from '../utils/rule-operations';
import {
  conditionGroupToFilterGroup,
  filterGroupToConditionGroup,
} from '../utils/condition-filter-bridge.util';
import { toast } from '@/components/ui/sonner';
import { useSetLayoutProps } from '@/gradian-ui/layout/contexts/LayoutPropsContext';
import { TextInput } from '@/gradian-ui/form-builder/form-elements/components/TextInput';
import { Textarea as FormTextarea } from '@/gradian-ui/form-builder/form-elements/components/Textarea';
import { PickerInput } from '@/gradian-ui/form-builder/form-elements/components/PickerInput';
import { LanguageSelector } from '@/gradian-ui/form-builder/form-elements/components/LanguageSelector';
import { useLanguageStore } from '@/stores/language.store';
import { GraphViewer } from '@/domains/graph-designer/components/GraphViewer';
import { buildBusinessRuleGraph } from '../utils/business-rule-graph-utils';
import { evaluateRuleWithTrace } from '../utils/rule-evaluator';
import { ConfirmationMessage } from '@/gradian-ui/form-builder/form-elements/components/ConfirmationMessage';
import { BusinessRuleTestDataModal } from './BusinessRuleTestDataModal';
import { BusinessRuleValidationGraphDialog } from './BusinessRuleValidationGraphDialog';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import {
  appendLanguageInstructionIfNeeded,
  buildOutputLanguagePayload,
  getOutputLanguageFromValues,
} from '@/gradian-ui/ai/builder/utils/ai-prompt-language-handling';
import type { BusinessRuleGraphData } from '../utils/business-rule-graph-utils';
import { DataFilterDialog } from '@/gradian-ui/data-display/components/DataFilterDialog';
import type { FilterGroup } from '@/gradian-ui/data-display/types';
import { countFilterLeaves } from '@/gradian-ui/data-display/utils/filter-group.util';
import { buildListQueryYamlString } from '@/gradian-ui/data-display/utils/list-query-yaml.util';
import type { FormField, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { getSchemaWithClientCache } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import { API_ENDPOINTS } from '@/gradian-ui/shared/constants';

interface BusinessRuleWrapperProps {
  initialRule?: BusinessRule;
  onSave?: (rule: BusinessRule) => Promise<void> | void;
  onTest?: (rule: BusinessRule) => Promise<void> | void;
  onReset?: () => Promise<void> | void;
  graphOnly?: boolean;
  selectedSchemaId?: string | null;
  onSchemaChange?: (schemaId: string | null) => void;
  lockedSchemaId?: string;
  title?: string;
  readOnly?: boolean;
  /** When true, show an AI control below the description (embedded builder edit mode). */
  showAiDescriptionFromRule?: boolean;
  /** AI agent result validation: property palette from agent KeyValue params */
  fixedProperties?: Property[];
  builderMode?: 'schema' | 'ai-agent';
  aiAgentId?: string;
}


const PROFESSIONAL_WRITING_AGENT_PATH = '/api/ai/builder/professional-writing';
const AI_RULE_DESCRIPTION_CUSTOM_PROMPT =
  'Write a one paragraph human-readable description from the business-rule filter YAML (conditions only). Do not mention YAML or JSON.';

function propertyTypeToComponent(type: Property['type'] | undefined): string {
  switch (type) {
    case 'number':
      return 'number';
    case 'boolean':
      return 'checkbox';
    case 'date':
      return 'date';
    case 'array':
      return 'multi-select';
    default:
      return 'text';
  }
}

function buildSyntheticSchemaFromProperties(
  properties: Property[],
  schemaId: string,
): FormSchema {
  const fields = properties.map((property) => {
    const id = String(property.fieldId || property.id || property.name).trim();
    const name = String(property.name || id).trim() || id;
    return {
      id,
      name,
      label: property.description || name,
      component: propertyTypeToComponent(property.type),
      type: property.type,
      sectionId: 'main',
    } as FormField;
  });

  return {
    id: schemaId || 'ai-agent-properties',
    singular_name: 'Property',
    plural_name: 'Properties',
    sections: [
      {
        id: 'main',
        title: 'Properties',
      },
    ],
    fields,
  };
}

function mapComponentToPropertyType(
  component?: string,
  type?: string,
): Property['type'] {
  const componentKey = String(component || '').trim().toLowerCase();
  if (componentKey === 'number' || componentKey === 'slider') return 'number';
  if (
    componentKey === 'checkbox' ||
    componentKey === 'checkbox-list' ||
    componentKey === 'switch' ||
    componentKey === 'toggle'
  ) {
    return 'boolean';
  }
  if (
    componentKey === 'date' ||
    componentKey === 'datetime' ||
    componentKey === 'datetime-local' ||
    componentKey === 'countdown'
  ) {
    return 'date';
  }
  if (
    componentKey === 'multi-select' ||
    componentKey === 'tag-input' ||
    componentKey === 'list-input' ||
    componentKey === 'checkbox-list'
  ) {
    return 'array';
  }
  if (componentKey === 'email') return 'email';
  const normalized = String(type || '').trim().toLowerCase();
  if (normalized === 'number' || normalized === 'numeric' || normalized === 'currency') {
    return 'number';
  }
  if (normalized === 'boolean' || normalized === 'bool') return 'boolean';
  if (normalized === 'date' || normalized === 'datetime') return 'date';
  if (normalized === 'array') return 'array';
  return 'string';
}

/** Build bridge properties from the full schema loaded for the filter dialog. */
function formSchemaToBridgeProperties(schema: FormSchema | null | undefined): Property[] {
  if (!schema?.fields?.length) return [];
  const schemaId = String(schema.id || '').trim();
  const schemaName = String(
    schema.singular_name || schema.plural_name || schemaId || 'Schema',
  ).trim();

  const properties: Property[] = [];
  for (const field of schema.fields) {
    const fieldId = String(field.id || field.name || '').trim();
    const name = String(field.name || field.id || '').trim();
    if (!fieldId && !name) continue;
    const key = name || fieldId;
    const displayType =
      typeof field.displayType === 'string' ? field.displayType : undefined;
    properties.push({
      id: schemaId ? `${schemaId}.${key}` : key,
      name: key,
      schemaName,
      schemaId: schemaId || undefined,
      type: mapComponentToPropertyType(field.component, displayType),
      path: schemaName ? `${schemaName}.${key}` : key,
      description: typeof field.label === 'string' ? field.label : undefined,
      fieldId: fieldId || key,
    });
  }
  return properties;
}

export function BusinessRuleWrapper({
  initialRule,
  onSave,
  onTest,
  onReset,
  graphOnly = false,
  selectedSchemaId = null,
  onSchemaChange,
  lockedSchemaId,
  title = 'Business Rule Builder',
  readOnly = false,
  showAiDescriptionFromRule = false,
  fixedProperties,
  builderMode = 'schema',
  aiAgentId,
}: BusinessRuleWrapperProps) {
  const {
    rule,
    validationErrors,
    validate,
    updateRule,
    resetRule,
    replaceRule,
  } = useBusinessRule(initialRule);

  const { operators, isLoading: operatorsLoading, error: operatorsError } = useLogicalOperators();
  const schemaPropertiesHook = useProperties();
  const properties = fixedProperties ?? schemaPropertiesHook.properties;
  const propertiesLoading = fixedProperties ? false : schemaPropertiesHook.isLoading;
  const propertiesError = fixedProperties ? null : schemaPropertiesHook.error;
  const isAiAgentMode = builderMode === 'ai-agent';
  const selectedLanguage = useLanguageStore((state) => state.language);
  const defaultLanguage = getDefaultLanguage();
  const t = (key: string, fallback?: string) =>
    getT(key, selectedLanguage, defaultLanguage) || fallback || key;
  const ruleNameLabel = t(TRANSLATION_KEYS.BUSINESS_RULE_LABEL_RULE_NAME, 'Rule Name');
  const ruleDescriptionLabel = t(TRANSLATION_KEYS.FIELD_LABEL_DESCRIPTION, 'Description');
  const schemaLabel = t(TRANSLATION_KEYS.BUSINESS_RULE_LABEL_SCHEMA, 'Schema');
  const selectSchemaPlaceholder = t(
    TRANSLATION_KEYS.BUSINESS_RULE_PLACEHOLDER_SELECT_SCHEMA,
    'Select schema...',
  );
  const ruleNamePlaceholder = t(
    TRANSLATION_KEYS.BUSINESS_RULE_PLACEHOLDER_RULE_NAME,
    'Enter rule name...',
  );
  const ruleDescriptionPlaceholder = t(
    TRANSLATION_KEYS.BUSINESS_RULE_PLACEHOLDER_RULE_DESCRIPTION,
    'Enter rule description...',
  );
  const describeWithAiLabel = t(
    TRANSLATION_KEYS.BUSINESS_RULE_ACTION_DESCRIBE_WITH_AI,
    'Describe with AI',
  );
  const descriptionUpdatedFromRuleMessage = t(
    TRANSLATION_KEYS.BUSINESS_RULE_TOAST_DESCRIPTION_UPDATED_FROM_RULE,
    'Description updated from rule',
  );
  const aiSaveConfirmTitle = t(TRANSLATION_KEYS.BUSINESS_RULE_AI_SAVE_CONFIRM_TITLE);
  const aiSaveConfirmSubtitle = t(TRANSLATION_KEYS.BUSINESS_RULE_AI_SAVE_CONFIRM_SUBTITLE);
  const aiSaveConfirmMessage = t(TRANSLATION_KEYS.BUSINESS_RULE_AI_SAVE_CONFIRM_MESSAGE);
  const aiSaveConfirmSaveWithoutUpdateLabel = t(
    TRANSLATION_KEYS.BUSINESS_RULE_AI_SAVE_CONFIRM_SAVE_WITHOUT_UPDATE,
  );
  const aiSaveConfirmUpdateAndSaveLabel = t(
    TRANSLATION_KEYS.BUSINESS_RULE_AI_SAVE_CONFIRM_UPDATE_AND_SAVE,
  );
  const cancelLabel = t(TRANSLATION_KEYS.BUTTON_CANCEL, 'Cancel');
  const conditionsLabel = t(TRANSLATION_KEYS.BUSINESS_RULE_LABEL_CONDITIONS, 'Conditions');
  const saveLabel = t(TRANSLATION_KEYS.BUTTON_SAVE, 'Save');
  const savingLabel = t(TRANSLATION_KEYS.BUSINESS_RULE_ACTION_SAVING, 'Saving...');
  const validateLabel = t(TRANSLATION_KEYS.BUSINESS_RULE_ACTION_VALIDATE, 'Validate');
  const validatingLabel = t(TRANSLATION_KEYS.BUSINESS_RULE_ACTION_VALIDATING, 'Validating...');
  const resetLabel = t(TRANSLATION_KEYS.BUTTON_RESET, 'Reset');
  const importLabel = t(TRANSLATION_KEYS.BUSINESS_RULE_ACTION_IMPORT, 'Import');
  const simulateLabel = t(TRANSLATION_KEYS.BUSINESS_RULE_ACTION_SIMULATE, 'Simulate');
  const ruleGraphLabel = t(TRANSLATION_KEYS.BUSINESS_RULE_TAB_RULE_GRAPH, 'Rule Graph');
  const jsonTabLabel = t(TRANSLATION_KEYS.BUSINESS_RULE_TAB_JSON, 'JSON');
  const importDialogTitle = t(TRANSLATION_KEYS.BUSINESS_RULE_IMPORT_DIALOG_TITLE);
  const importDialogDescription = t(TRANSLATION_KEYS.BUSINESS_RULE_IMPORT_DIALOG_DESCRIPTION);
  const importDialogPlaceholder = t(TRANSLATION_KEYS.BUSINESS_RULE_IMPORT_DIALOG_PLACEHOLDER);
  const importJsonActionLabel = t(TRANSLATION_KEYS.BUSINESS_RULE_IMPORT_JSON_ACTION, 'Import JSON');
  const importConfirmTitle = t(TRANSLATION_KEYS.BUSINESS_RULE_IMPORT_CONFIRM_TITLE);
  const importConfirmSubtitle = t(TRANSLATION_KEYS.BUSINESS_RULE_IMPORT_CONFIRM_SUBTITLE);
  const importConfirmMessage = t(TRANSLATION_KEYS.BUSINESS_RULE_IMPORT_CONFIRM_MESSAGE);
  const importConfirmReplaceLabel = t(TRANSLATION_KEYS.BUSINESS_RULE_IMPORT_CONFIRM_REPLACE);
  const resetConfirmTitle = t(TRANSLATION_KEYS.BUSINESS_RULE_RESET_CONFIRM_TITLE);
  const resetConfirmSubtitle = t(TRANSLATION_KEYS.BUSINESS_RULE_RESET_CONFIRM_SUBTITLE);
  const resetConfirmMessage = t(TRANSLATION_KEYS.BUSINESS_RULE_RESET_CONFIRM_MESSAGE);
  const resetActionLabel = t(TRANSLATION_KEYS.BUSINESS_RULE_RESET_ACTION_LABEL, 'Reset Rule');

  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<'success' | 'error' | null>(null);
  const [jsonInput, setJsonInput] = useState('');
  const [isApplyingJson, setIsApplyingJson] = useState(false);
  const [isImportJsonDialogOpen, setIsImportJsonDialogOpen] = useState(false);
  const [isConfirmReplaceOpen, setIsConfirmReplaceOpen] = useState(false);
  const [isConfirmResetOpen, setIsConfirmResetOpen] = useState(false);
  const [pendingImportedRule, setPendingImportedRule] = useState<BusinessRule | null>(null);
  const [graphViewerVersion, setGraphViewerVersion] = useState(0);
  const hasAppliedInitialGraphLayoutRef = useRef(false);
  const [isTestDataModalOpen, setIsTestDataModalOpen] = useState(false);
  const [isValidationGraphDialogOpen, setIsValidationGraphDialogOpen] = useState(false);
  const [validationGraphData, setValidationGraphData] = useState<BusinessRuleGraphData | null>(null);
  const [validationResult, setValidationResult] = useState<boolean | null>(null);
  const [isAiDescriptionLoading, setIsAiDescriptionLoading] = useState(false);
  const [aiOutputLanguage, setAiOutputLanguage] = useState(selectedLanguage || defaultLanguage || 'en');
  const [isAiSaveConfirmationOpen, setIsAiSaveConfirmationOpen] = useState(false);
  const [isFilterDialogOpen, setIsFilterDialogOpen] = useState(false);
  const [filterSchema, setFilterSchema] = useState<FormSchema | null>(null);
  const [filterSchemaLoading, setFilterSchemaLoading] = useState(false);
  const savedRuleRef = useRef<BusinessRule>(initialRule || rule);

  useEffect(() => {
    savedRuleRef.current = initialRule || rule;
    // Keep baseline synced with loaded rule changes from parent.
  }, [initialRule]);

  useEffect(() => {
    if (!aiOutputLanguage) {
      setAiOutputLanguage(selectedLanguage || defaultLanguage || 'en');
    }
  }, [aiOutputLanguage, defaultLanguage, selectedLanguage]);

  const normalizeDescription = useCallback((value: unknown) => String(value ?? '').trim(), []);

  const removeDescription = useCallback((ruleValue: BusinessRule): Record<string, unknown> => {
    const { description: _description, ...rest } = ruleValue;
    return rest as Record<string, unknown>;
  }, []);

  const isBusinessRuleDirtyWithoutDescription = useCallback(
    (currentRule: BusinessRule) =>
      JSON.stringify(removeDescription(currentRule)) !==
      JSON.stringify(removeDescription(savedRuleRef.current)),
    [removeDescription]
  );

  const isDescriptionDirty = useCallback(
    (currentRule: BusinessRule) =>
      normalizeDescription(currentRule.description) !==
      normalizeDescription(savedRuleRef.current.description),
    [normalizeDescription]
  );

  const requestDescriptionFromRule = useCallback(
    async (ruleToDescribe: BusinessRule): Promise<string> => {
      const customStyle = AI_RULE_DESCRIPTION_CUSTOM_PROMPT;
      const filterGroup = conditionGroupToFilterGroup(ruleToDescribe.rootGroup);
      const rootSchemaId = String(
        selectedSchemaId || lockedSchemaId || aiAgentId || 'business-rule',
      ).trim();
      const ruleYaml = buildListQueryYamlString({
        rootSchemaId,
        filterGroup,
      });
      const ruleName = String(ruleToDescribe.name || '').trim();
      const yamlBlock = ruleName
        ? `Rule name: ${ruleName}\n\n${ruleYaml}`
        : ruleYaml;
      const outputLanguage = getOutputLanguageFromValues({
        outputLanguage: aiOutputLanguage || selectedLanguage || defaultLanguage || 'en',
      });
      const outputLanguagePayload = buildOutputLanguagePayload(outputLanguage);
      let userPrompt = `Custom Style Instructions:\n${customStyle}\n\nText to enhance:\n${yamlBlock}`;
      userPrompt = appendLanguageInstructionIfNeeded(userPrompt, outputLanguage, false);

      const response = await fetch(PROFESSIONAL_WRITING_AGENT_PATH, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userPrompt,
          body: {
            writingStyle: 'custom',
            customStyle,
            ...outputLanguagePayload,
          },
          stream: false,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      let payload: { success?: boolean; error?: string; data?: { response?: unknown } } | null = null;
      if (contentType.includes('application/json')) {
        try {
          payload = await response.json();
        } catch {
          payload = null;
        }
      }

      if (!response.ok || !payload?.success) {
        const message =
          (payload && typeof payload.error === 'string' && payload.error) ||
          `Request failed (${response.status})`;
        throw new Error(message);
      }

      const raw = payload.data?.response;
      const text =
        typeof raw === 'string'
          ? raw
          : raw != null && typeof raw === 'object'
            ? JSON.stringify(raw)
            : '';

      const description = String(text).trim();
      if (!description) {
        throw new Error('No description text was returned');
      }

      return description;
    },
    [aiAgentId, aiOutputLanguage, defaultLanguage, lockedSchemaId, selectedLanguage, selectedSchemaId]
  );

  const handleGenerateDescriptionFromRule = useCallback(async () => {
    if (readOnly || isAiDescriptionLoading) return;

    setIsAiDescriptionLoading(true);
    try {
      const description = await requestDescriptionFromRule(rule);
      updateRule({ description });
      toast.success(descriptionUpdatedFromRuleMessage);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to generate description');
    } finally {
      setIsAiDescriptionLoading(false);
    }
  }, [
    descriptionUpdatedFromRuleMessage,
    readOnly,
    isAiDescriptionLoading,
    requestDescriptionFromRule,
    rule,
    updateRule,
  ]);

  const persistRule = useCallback(
    async (nextRule: BusinessRule) => {
      if (onSave) {
        await onSave(nextRule);
      } else {
        toast.success('Rule saved successfully');
      }
      savedRuleRef.current = nextRule;
    },
    [onSave]
  );

  const handleSave = async () => {
    if (readOnly) {
      toast.error('This business rule is in view mode');
      return;
    }
    if (!validate()) {
      toast.error('Please fix validation errors before saving');
      return;
    }

    setIsSaving(true);
    try {
      const shouldConfirmAiDescription =
        showAiDescriptionFromRule &&
        isBusinessRuleDirtyWithoutDescription(rule) &&
        !isDescriptionDirty(rule);
      if (shouldConfirmAiDescription) {
        setIsAiSaveConfirmationOpen(true);
        return;
      }

      await persistRule(rule);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save rule');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveWithoutAiDescription = useCallback(async () => {
    setIsAiSaveConfirmationOpen(false);
    setIsSaving(true);
    try {
      await persistRule(rule);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save rule');
    } finally {
      setIsSaving(false);
    }
  }, [persistRule, rule]);

  const handleSaveWithAiDescription = useCallback(async () => {
    setIsAiSaveConfirmationOpen(false);
    setIsSaving(true);
    setIsAiDescriptionLoading(true);
    try {
      const generatedDescription = await requestDescriptionFromRule(rule);
      const ruleWithAiDescription: BusinessRule = { ...rule, description: generatedDescription };
      updateRule({ description: generatedDescription });
      await persistRule(ruleWithAiDescription);
      toast.success(descriptionUpdatedFromRuleMessage);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save rule');
    } finally {
      setIsAiDescriptionLoading(false);
      setIsSaving(false);
    }
  }, [descriptionUpdatedFromRuleMessage, persistRule, requestDescriptionFromRule, rule, updateRule]);

  const handleTest = async () => {
    if (readOnly) {
      toast.error('Validation is unavailable in view mode');
      return;
    }
    setIsTesting(true);
    setTestResult(null);
    
    try {
      // Validate the rule first - get errors directly from validation
      const errors = validateRule(rule);
      validate(); // Also update the validation errors state for the UI
      
      // Simulate a brief validation delay for better UX
      await new Promise(resolve => setTimeout(resolve, 500));
      
      if (errors.length > 0) {
        const errorCount = errors.length;
        setTestResult('error');
        toast.error(`Rule validation failed: ${errorCount} error${errorCount !== 1 ? 's' : ''} found`, {
          description: errors[0]?.message || 'Please check your rule configuration',
        });
        return;
      }

      // If custom test handler is provided, use it
      if (onTest) {
        await onTest(rule);
        setTestResult('success');
        toast.success('Rule test passed successfully');
      } else {
        // Default test behavior - rule is valid
        setTestResult('success');
        toast.success('Rule validation passed', {
          description: 'All conditions are properly configured',
        });
      }
    } catch (error) {
      setTestResult('error');
      toast.error(error instanceof Error ? error.message : 'Failed to test rule');
    } finally {
      setIsTesting(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const loadSchema = async () => {
      if (isAiAgentMode) {
        setFilterSchema(
          buildSyntheticSchemaFromProperties(properties, aiAgentId ? `ai-agent:${aiAgentId}` : 'ai-agent'),
        );
        setFilterSchemaLoading(false);
        return;
      }

      const schemaId = String(selectedSchemaId || '').trim();
      if (!schemaId) {
        setFilterSchema(null);
        setFilterSchemaLoading(false);
        return;
      }

      setFilterSchemaLoading(true);
      try {
        const schema = await getSchemaWithClientCache(schemaId);
        if (!cancelled) {
          setFilterSchema(schema);
        }
      } catch {
        if (!cancelled) setFilterSchema(null);
      } finally {
        if (!cancelled) setFilterSchemaLoading(false);
      }
    };

    void loadSchema();
    return () => {
      cancelled = true;
    };
  }, [aiAgentId, isAiAgentMode, properties, selectedSchemaId]);

  const bridgeProperties = useMemo(() => {
    if (fixedProperties?.length) return fixedProperties;
    const fromFilterSchema = formSchemaToBridgeProperties(filterSchema);
    if (fromFilterSchema.length > 0) return fromFilterSchema;
    return properties;
  }, [filterSchema, fixedProperties, properties]);

  const filterGroupValue = useMemo(
    () => conditionGroupToFilterGroup(rule.rootGroup),
    [rule.rootGroup],
  );
  const filterLeafCount = useMemo(() => countFilterLeaves(filterGroupValue), [filterGroupValue]);

  const handleFilterChange = useCallback(
    (nextFilterGroup: FilterGroup) => {
      if (readOnly) {
        toast.error('Business rule is read-only');
        return;
      }
      const nextRootGroup = filterGroupToConditionGroup(
        nextFilterGroup,
        bridgeProperties,
        operators,
        selectedSchemaId,
      );
      updateRule({ rootGroup: nextRootGroup });
      setGraphViewerVersion((prev) => prev + 1);
    },
    [bridgeProperties, operators, readOnly, selectedSchemaId, updateRule],
  );

  const handleOpenFilterDialog = useCallback(() => {
    if (readOnly) {
      toast.error('Business rule is read-only');
      return;
    }
    if (!isAiAgentMode && !selectedSchemaId) {
      toast.error('Select a schema before editing filters');
      return;
    }
    if (filterSchemaLoading) {
      toast.info('Loading schema fields...');
      return;
    }
    if (!filterSchema) {
      toast.error('Schema fields are unavailable for the filter dialog');
      return;
    }
    setIsFilterDialogOpen(true);
  }, [filterSchema, filterSchemaLoading, isAiAgentMode, readOnly, selectedSchemaId]);

  // Structure only — name/description edits must not rebuild or remount the graph.
  const ruleGraphData = useMemo(
    () => buildBusinessRuleGraph(rule),
     
    [rule.rootGroup],
  );
  const schemaPickerConfig = useMemo(
    () => ({
      name: 'rule-schema',
      label: schemaLabel,
      component: 'picker',
      targetSchema: 'schemas',
      sourceUrl: API_ENDPOINTS.SCHEMAS_SUMMARY,
      showAddButton: false,
      placeholder: selectSchemaPlaceholder,
      metadata: {
        allowMultiselect: false,
      },
      columnMap: {
        response: { data: 'data' },
        item: {
          id: 'id',
          label: 'singular_name',
          icon: 'icon',
        },
      },
    }),
    [schemaLabel, selectSchemaPlaceholder],
  );
  const schemaPickerValue = useMemo(
    () =>
      selectedSchemaId
        ? [{ id: selectedSchemaId, label: selectedSchemaId }]
        : [],
    [selectedSchemaId],
  );

  useEffect(() => {
    setGraphViewerVersion((prev) => prev + 1);
  }, [rule.rootGroup]);

  useEffect(() => {
    // Re-run graph layout once after initial page data load/hydration.
    if (hasAppliedInitialGraphLayoutRef.current) return;
    if (operatorsLoading || propertiesLoading) return;

    let rafId = 0;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const reapplyLayout = () => {
      // Delay slightly to ensure page paint and dynamic sections are committed.
      timeoutId = setTimeout(() => {
        rafId = window.requestAnimationFrame(() => {
          hasAppliedInitialGraphLayoutRef.current = true;
          setGraphViewerVersion((prev) => prev + 1);
        });
      }, 50);
    };

    // If the page already finished loading, reapply immediately; otherwise wait for load.
    if (document.readyState === 'complete') {
      reapplyLayout();
    } else {
      const handlePageLoad = () => reapplyLayout();
      window.addEventListener('load', handlePageLoad, { once: true });
      return () => {
        window.removeEventListener('load', handlePageLoad);
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
        if (rafId) {
          window.cancelAnimationFrame(rafId);
        }
      };
    }

    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [operatorsLoading, propertiesLoading]);

  const normalizeGroup = (group: any): ConditionGroupType => {
    const logicalOperator =
      group?.logicalOperator === 'or' || group?.logicalOperator === 'not' ? group.logicalOperator : 'and';

    return {
      id: typeof group?.id === 'string' && group.id.trim() ? group.id : createEmptyGroup(logicalOperator).id,
      logicalOperator,
      conditions: Array.isArray(group?.conditions) ? group.conditions : [],
      groups: Array.isArray(group?.groups) ? group.groups.map(normalizeGroup) : [],
    };
  };

  const handleApplyJson = () => {
    setIsApplyingJson(true);
    try {
      const parsed = JSON.parse(jsonInput) as BusinessRule;
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('JSON must be an object');
      }

      const normalizedRule: BusinessRule = {
        ...parsed,
        rootGroup: normalizeGroup((parsed as any).rootGroup),
      };

      const errors = validateRule(normalizedRule);
      if (errors.length > 0) {
        toast.error('Invalid rule JSON', {
          description: errors[0]?.message || 'Rule has validation errors.',
        });
        return;
      }

      setPendingImportedRule(normalizedRule);
      setIsConfirmReplaceOpen(true);
    } catch (error) {
      toast.error('Failed to parse JSON', {
        description: error instanceof Error ? error.message : 'Invalid JSON input',
      });
    } finally {
      setIsApplyingJson(false);
    }
  };

  const handleConfirmReplaceRule = () => {
    if (!pendingImportedRule) return;
    replaceRule(pendingImportedRule);
    setTestResult(null);
    setPendingImportedRule(null);
    setIsConfirmReplaceOpen(false);
    setIsImportJsonDialogOpen(false);
    setJsonInput('');
    toast.success('JSON imported and applied');
  };

  const handleConfirmResetRule = async () => {
    try {
      if (onReset) {
        await onReset();
      } else {
        resetRule();
      }
      setTestResult(null);
      setIsConfirmResetOpen(false);
      toast.info('Rule reset');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to reset rule');
    }
  };

  const handleOpenTestData = () => {
    if (!isAiAgentMode && !selectedSchemaId) {
      toast.error('Schema is required for simulation');
      return;
    }
    setIsTestDataModalOpen(true);
  };

  const handleValidationGraph = (formValues: Record<string, any>) => {
    const evaluateValidationGraph = (
      values: Record<string, any>,
      options?: { silent?: boolean; openDialog?: boolean }
    ) => {
      const silent = options?.silent === true;
      const openDialog = options?.openDialog !== false;

      const trace = evaluateRuleWithTrace(rule, values);
      const graphData = buildBusinessRuleGraph(rule, {
        groups: trace.groups,
        conditions: trace.conditions,
      });

      setValidationGraphData(graphData);
      setValidationResult(trace.isValid);
      if (openDialog) {
        setIsValidationGraphDialogOpen(true);
      }

      if (!silent) {
        if (trace.isValid) {
          toast.success('Rule evaluation passed');
        } else {
          toast.error('Rule evaluation failed');
        }
      }
    };

    try {
      evaluateValidationGraph(formValues, { openDialog: true, silent: false });
    } catch (error) {
      // Keep the simulation useful even when trace evaluation fails.
      setValidationGraphData(buildBusinessRuleGraph(rule));
      setValidationResult(null);
      setIsValidationGraphDialogOpen(true);
      toast.error(error instanceof Error ? error.message : 'Failed to evaluate rule');
    }
  };

  const handleLiveValidationGraph = useCallback((formValues: Record<string, any>) => {
    if (!isValidationGraphDialogOpen) return;
    try {
      const trace = evaluateRuleWithTrace(rule, formValues);
      const graphData = buildBusinessRuleGraph(rule, {
        groups: trace.groups,
        conditions: trace.conditions,
      });
      setValidationGraphData(graphData);
      setValidationResult(trace.isValid);
    } catch {
      setValidationGraphData(buildBusinessRuleGraph(rule));
      setValidationResult(null);
    }
  }, [isValidationGraphDialogOpen, rule]);

  useSetLayoutProps({ title });

  if (operatorsLoading || propertiesLoading) {
    return <BusinessRuleSkeleton />;
  }

  if (operatorsError || propertiesError) {
    return (
      <Card className="border-red-200 bg-red-50 dark:bg-red-950">
          <CardContent className="p-6">
            <p className="text-red-800 dark:text-red-200">
              Error: {operatorsError || propertiesError}
            </p>
          </CardContent>
        </Card>
    );
  }

  if (graphOnly) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{ruleGraphLabel}</CardTitle>
        </CardHeader>
        <CardContent>
          <GraphViewer
            key={`rule-graph-${graphViewerVersion}`}
            data={ruleGraphData}
            layout="dagre-lr"
            height="620px"
            allowSelection
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl border border-border/70 bg-background/80 p-4">
        {isAiAgentMode ? (
          <p className="text-sm text-muted-foreground">
            Validation rules for AI agent{' '}
            <span className="font-mono">{aiAgentId ?? 'unknown'}</span>. Properties come from
            agent validation parameters.
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {!isAiAgentMode ? (
            <PickerInput
              config={schemaPickerConfig}
              value={schemaPickerValue}
              onChange={(next) => {
                const selected = Array.isArray(next) ? next : [];
                const id = selected[0]?.id ? String(selected[0].id).trim() : '';
                onSchemaChange?.(id || null);
              }}
              disabled={readOnly || Boolean(lockedSchemaId)}
            />
          ) : null}
          <div className={`space-y-1.5 ${isAiAgentMode ? 'sm:col-span-2' : ''}`}>
            <Label htmlFor="rule-name" className="inline-flex items-center gap-0.5">
              {ruleNameLabel}
              <span className="text-red-500" aria-hidden>
                *
              </span>
            </Label>
            <TextInput
              config={{ name: 'rule-name', label: '' }}
              value={rule.name || ''}
              onChange={(value) => updateRule({ name: String(value ?? '') })}
              placeholder={ruleNamePlaceholder}
              disabled={readOnly}
              required
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-2 border-violet-300 bg-violet-50 text-violet-700 hover:border-violet-400 hover:bg-violet-100 hover:text-violet-800 dark:border-violet-600 dark:bg-violet-950/50 dark:text-violet-200 dark:hover:border-violet-500 dark:hover:bg-violet-900/60 dark:hover:text-violet-100"
            onClick={handleOpenFilterDialog}
            disabled={filterSchemaLoading || (!isAiAgentMode && !selectedSchemaId)}
          >
            <ListFilter className="h-4 w-4" />
            {conditionsLabel}
            {filterLeafCount > 0 ? (
              <span className="rounded-full bg-violet-600 px-1.5 text-xs tabular-nums text-white dark:bg-violet-500">
                {filterLeafCount}
              </span>
            ) : null}
          </Button>
          {!readOnly && (
            <>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={isSaving || validationErrors.length > 0}
                className={`gap-2 ${validationErrors.length > 0 ? 'border border-red-400' : ''}`}
              >
                <Save className="h-4 w-4" />
                {isSaving ? savingLabel : saveLabel}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleTest}
                disabled={isTesting || validationErrors.length > 0}
                className={`gap-2 ${validationErrors.length > 0 ? 'border-red-400 text-red-600 hover:text-red-700' : ''}`}
              >
                {isTesting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : testResult === 'success' ? (
                  <CheckCircle className="h-4 w-4 text-green-600" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                {isTesting ? validatingLabel : validateLabel}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsConfirmResetOpen(true)}
                className="gap-2"
              >
                <RefreshCw className="h-4 w-4" />
                {resetLabel}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsImportJsonDialogOpen(true)}
                className="gap-2"
              >
                <Upload className="h-4 w-4" />
                {importLabel}
              </Button>
              {(isAiAgentMode || selectedSchemaId) ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleOpenTestData}
                  className="gap-2"
                >
                  <FlaskConical className="h-4 w-4" />
                  {simulateLabel}
                </Button>
              ) : null}
            </>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="rule-description" className="inline-flex items-center gap-0.5">
            {ruleDescriptionLabel}
            <span className="text-red-500" aria-hidden>
              *
            </span>
          </Label>
          <FormTextarea
            config={{ name: 'rule-description', label: '', placeholder: ruleDescriptionPlaceholder }}
            value={rule.description || ''}
            onChange={(value) => updateRule({ description: String(value ?? '') })}
            rows={3}
            disabled={readOnly}
            required
          />
          {showAiDescriptionFromRule && !readOnly && (
            <div className="-mt-1 flex flex-wrap items-center justify-end gap-2">
              <div className="w-[170px]">
                <LanguageSelector
                  config={{ name: 'business-rule-output-language', label: '' }}
                  value={aiOutputLanguage}
                  onChange={(value) => setAiOutputLanguage(String(value || '').trim() || defaultLanguage || 'en')}
                  syncToStore={false}
                  disabled={isAiDescriptionLoading}
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="gap-1.5"
                onClick={() => void handleGenerateDescriptionFromRule()}
                disabled={isAiDescriptionLoading}
              >
                {isAiDescriptionLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden />
                )}
                {describeWithAiLabel}
              </Button>
            </div>
          )}
        </div>
      </div>

      {validationErrors.length > 0 && <ValidationMessage errors={validationErrors} />}

      <Tabs defaultValue="graph" className="w-full">
        <TabsList>
          <TabsTrigger value="graph" className="gap-1.5">
            <Workflow className="h-3.5 w-3.5 shrink-0" />
            {ruleGraphLabel}
          </TabsTrigger>
          <TabsTrigger value="json">{jsonTabLabel}</TabsTrigger>
        </TabsList>
        <TabsContent value="graph" className="mt-3 min-h-[420px]">
          <GraphViewer
            key={`rule-graph-${graphViewerVersion}-${ruleGraphData.nodes.length}-${ruleGraphData.edges.length}`}
            data={ruleGraphData}
            layout="dagre-lr"
            height="420px"
            allowSelection
          />
        </TabsContent>
        <TabsContent value="json" className="mt-3">
          <CodeViewer
            code={JSON.stringify(rule, null, 2)}
            programmingLanguage="json"
            title={jsonTabLabel}
            initialLineNumbers={12}
          />
        </TabsContent>
      </Tabs>

      <Dialog open={!readOnly && isImportJsonDialogOpen} onOpenChange={setIsImportJsonDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{importDialogTitle}</DialogTitle>
            <DialogDescription>{importDialogDescription}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <FormTextarea
              config={{
                name: 'import-rule-json',
                label: '',
                placeholder: importDialogPlaceholder,
              }}
              value={jsonInput}
              onChange={(value) => setJsonInput(String(value ?? ''))}
              rows={14}
              className="font-mono text-xs"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsImportJsonDialogOpen(false)}>
              {cancelLabel}
            </Button>
            <Button
              onClick={handleApplyJson}
              disabled={isApplyingJson || jsonInput.trim().length === 0}
              className="gap-2"
            >
              <Upload className="h-4 w-4" />
              {isApplyingJson ? validatingLabel : importJsonActionLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmationMessage
        isOpen={!readOnly && isConfirmReplaceOpen}
        onOpenChange={(open) => {
          setIsConfirmReplaceOpen(open);
          if (!open) {
            setPendingImportedRule(null);
          }
        }}
        title={importConfirmTitle}
        subtitle={importConfirmSubtitle}
        message={importConfirmMessage}
        variant="warning"
        buttons={[
          {
            label: cancelLabel,
            variant: 'outline',
            action: () => {
              setIsConfirmReplaceOpen(false);
              setPendingImportedRule(null);
            },
          },
          {
            label: importConfirmReplaceLabel,
            variant: 'default',
            icon: 'Upload',
            action: handleConfirmReplaceRule,
          },
        ]}
      />

      <ConfirmationMessage
        isOpen={!readOnly && isConfirmResetOpen}
        onOpenChange={setIsConfirmResetOpen}
        title={resetConfirmTitle}
        subtitle={resetConfirmSubtitle}
        message={resetConfirmMessage}
        variant="destructive"
        buttons={[
          {
            label: cancelLabel,
            variant: 'outline',
            action: () => setIsConfirmResetOpen(false),
          },
          {
            label: resetActionLabel,
            variant: 'destructive',
            icon: 'RotateCcw',
            action: handleConfirmResetRule,
          },
        ]}
      />

      <ConfirmationMessage
        isOpen={!readOnly && isAiSaveConfirmationOpen}
        onOpenChange={setIsAiSaveConfirmationOpen}
        title={aiSaveConfirmTitle}
        subtitle={aiSaveConfirmSubtitle}
        message={aiSaveConfirmMessage}
        variant="default"
        buttonsGapClassName="gap-1"
        buttons={[
          {
            label: cancelLabel,
            variant: 'outline',
            action: () => setIsAiSaveConfirmationOpen(false),
          },
          {
            label: aiSaveConfirmSaveWithoutUpdateLabel,
            variant: 'outline',
            action: () => void handleSaveWithoutAiDescription(),
          },
          {
            label: aiSaveConfirmUpdateAndSaveLabel,
            variant: 'default',
            icon: 'Sparkles',
            action: () => void handleSaveWithAiDescription(),
          },
        ]}
      />

      {filterSchema ? (
        <DataFilterDialog
          open={isFilterDialogOpen}
          onOpenChange={setIsFilterDialogOpen}
          schema={filterSchema}
          value={filterGroupValue}
          onChange={handleFilterChange}
          onApply={() => setIsFilterDialogOpen(false)}
          usedInBusinessRule
          title={conditionsLabel}
          renderConditionGraph={(fg) => {
            const graphData = buildBusinessRuleGraph({
              ...rule,
              rootGroup: filterGroupToConditionGroup(
                fg,
                bridgeProperties,
                operators,
                selectedSchemaId,
              ),
            });
            return (
              <GraphViewer
                key={`dialog-rule-graph-${fg.id}-${graphData.nodes.length}-${graphData.edges.length}`}
                data={graphData}
                layout="dagre-lr"
                height="480px"
                allowSelection
              />
            );
          }}
        />
      ) : null}

      <BusinessRuleTestDataModal
        isOpen={isTestDataModalOpen}
        schemaId={selectedSchemaId}
        rule={rule}
        onClose={() => setIsTestDataModalOpen(false)}
        onValidationGraph={handleValidationGraph}
        liveValidationEnabled={isValidationGraphDialogOpen}
        onLiveValidationGraph={handleLiveValidationGraph}
      />

      <BusinessRuleValidationGraphDialog
        open={isValidationGraphDialogOpen}
        onOpenChange={setIsValidationGraphDialogOpen}
        graphData={validationGraphData}
        isValid={validationResult}
      />
    </div>
  );
}
