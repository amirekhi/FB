'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TextInput, Textarea, IconInput, Switch, PickerInput, NameInput, CheckboxList } from '@/gradian-ui/form-builder/form-elements';
import { PopupPicker } from '@/gradian-ui/form-builder/form-elements/components/PopupPicker';
import { ContentTypeEditor } from '@/gradian-ui/form-builder/form-elements/content-type-editor';
import { Select as FormSelect } from '@/gradian-ui/form-builder/form-elements';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FormSchema } from '../types/form-schema';
import { getSchemaTranslatedSingularName } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { GitBranch, LayoutTemplate, Plus, Settings } from 'lucide-react';
import {
  getDefaultLanguage,
  getT,
  resolveFromTranslationsArray,
  isTranslationArray,
  recordToTranslationArray,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { API_ENDPOINTS } from '@/gradian-ui/shared/constants';
import {
  fetchBusinessRulesForSchema,
  type BusinessRuleListItem,
  businessRuleListItemToRule,
} from '@/gradian-ui/form-builder/utils/content-type-business-rules-api';
import { BusinessRuleList } from '@/domains/business-rule-engine/components/BusinessRuleList';
import { BusinessRuleModal } from '@/domains/business-rule-engine/components/BusinessRuleModal';
import { BusinessRuleValidationGraphDialog } from '@/domains/business-rule-engine/components/BusinessRuleValidationGraphDialog';
import { buildBusinessRuleGraph } from '@/domains/business-rule-engine/utils/business-rule-graph-utils';
import type { BusinessRuleGraphData } from '@/domains/business-rule-engine/utils/business-rule-graph-utils';
import { Button } from '@/components/ui/button';
import { SerializationStrategyDialog } from './SerializationStrategyDialog';
import { UniquenessStrategyDialog } from './UniquenessStrategyDialog';
import { SchemaCompliancePanel } from './SchemaCompliancePanel';
import { QuadrantConfigDialog } from '@/gradian-ui/data-display/quadrant/QuadrantConfigDialog';
import { EntityTypeSystemFieldConfigDialog } from '@/gradian-ui/schema-manager/components/EntityTypeSystemFieldConfigDialog';
import { SchemaLookupSourceField } from '@/gradian-ui/schema-manager/components/SchemaLookupSourceField';
import {
  DEFAULT_SERIALIZATION_STRATEGY,
  generateSchemaCodeFromSchemaSingularName,
  resolveSingularNameForSchemaCode,
} from '../utils/serialization-strategy-utils';
import {
  DEFAULT_ATTACHMENT_SETTINGS,
  attachmentMaxSizeMb,
  mbToAttachmentBytes,
  normalizeAttachmentSettings,
} from '../utils/attachment-settings-utils';
import {
  ATTACHMENT_FILE_EXTENSION_PARAMETER_GROUP_ID,
  ATTACHMENT_FILE_EXTENSION_PARAMETER_TYPE,
  allowedExtensionsFromPickerSelections,
  attachmentFileExtensionItemsSourceUrl,
  normalizeExtensionPickerSelections,
  pickerValueFromExtensionTokens,
} from '../utils/attachment-file-extension.utils';
import { ALL_RELATIONS_GROUPED_DATA_PATH } from '@/gradian-ui/shared/utils/column-mapper';
import {
  DEFAULT_UNIQUENESS_STRATEGY,
  formatUniquenessPreview,
  isUniquenessStrategyActive,
  normalizeUniquenessStrategies,
} from '../utils/uniqueness-strategy-utils';
import { getSystemSectionFields } from '@/gradian-ui/form-builder/configs/system-section-fields';
import { extractIds } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import {
  SYSTEM_SECTION_BUILDER_PREVIEW_VALUES,
  getSystemSectionFieldOptionsFromConfigs,
  pruneRequiredSystemSectionFields,
  resolveRequiredSystemSectionFields,
} from '@/gradian-ui/form-builder/utils/required-system-section-fields.util';
import { isPublishedForAllTenants } from '@/gradian-ui/schema-manager/utils/published-for-tenants.util';

/** Legacy `parameterGroup` mirrors `statusGroup` only (never entity type). */
function deriveLegacyParameterGroup(
  statusGroup?: FormSchema['statusGroup'],
): FormSchema['parameterGroup'] {
  if (Array.isArray(statusGroup) && statusGroup.length > 0) return statusGroup;
  return undefined;
}

interface GeneralInfoTabProps {
  schema: FormSchema;
  onUpdate: (updates: Partial<FormSchema>) => void;
  readonly?: boolean;
}

export function GeneralInfoTab({ schema, onUpdate, readonly = false }: GeneralInfoTabProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const schemaType = schema.schemaType ?? (schema.isSystemSchema ? 'system' : 'business');
  const [sourceSchemaForCrudPickerOpen, setSourceSchemaForCrudPickerOpen] = useState(false);
  const titleInfo = getT(TRANSLATION_KEYS.SCHEMA_TITLE_INFO, language, defaultLang);
  const labelSchemaId = getT(TRANSLATION_KEYS.SCHEMA_LABEL_ID, language, defaultLang);
  const labelSchemaType = getT(TRANSLATION_KEYS.SCHEMA_LABEL_TYPE, language, defaultLang);
  const labelSingularName = getT(TRANSLATION_KEYS.SCHEMA_LABEL_SINGULAR_NAME, language, defaultLang);
  const labelPluralName = getT(TRANSLATION_KEYS.SCHEMA_LABEL_PLURAL_NAME, language, defaultLang);
  const headingDataMgmt = getT(TRANSLATION_KEYS.SCHEMA_HEADING_DATA_MANAGEMENT, language, defaultLang);
  const headingEntityCodeRules = getT(TRANSLATION_KEYS.SCHEMA_HEADING_ENTITY_CODE_RULES, language, defaultLang);
  const headingUniquenessRules = getT(TRANSLATION_KEYS.SCHEMA_HEADING_UNIQUENESS_RULES, language, defaultLang);
  const headingTenantScope = getT(TRANSLATION_KEYS.SCHEMA_HEADING_TENANT_SCOPE, language, defaultLang);
  const labelApplyToAllTenants = getT(TRANSLATION_KEYS.SCHEMA_LABEL_APPLY_TO_ALL_TENANTS, language, defaultLang);
  const descApplyToAllTenants = getT(TRANSLATION_KEYS.SCHEMA_DESC_APPLY_TO_ALL_TENANTS, language, defaultLang);
  const labelSyncStrategy = getT(TRANSLATION_KEYS.SCHEMA_LABEL_SYNC_STRATEGY, language, defaultLang);
  const descSyncStrategy = getT(TRANSLATION_KEYS.SCHEMA_DESC_SYNC_STRATEGY, language, defaultLang);
  const optionSyncSchemaOnly = getT(TRANSLATION_KEYS.SCHEMA_OPTION_SYNC_SCHEMA_ONLY, language, defaultLang);
  const optionSyncSchemaAndData = getT(TRANSLATION_KEYS.SCHEMA_OPTION_SYNC_SCHEMA_AND_DATA, language, defaultLang);
  const labelStatusGroup = getT(TRANSLATION_KEYS.SCHEMA_LABEL_STATUS_GROUP, language, defaultLang);
  const descStatusGroup = getT(TRANSLATION_KEYS.SCHEMA_DESC_STATUS_GROUP, language, defaultLang);
  const labelEntityTypeGroup = getT(TRANSLATION_KEYS.SCHEMA_LABEL_ENTITY_TYPE_GROUP, language, defaultLang);
  const descEntityTypeGroup = getT(TRANSLATION_KEYS.SCHEMA_DESC_ENTITY_TYPE_GROUP, language, defaultLang);
  const labelEntityCategoryGroup = getT(TRANSLATION_KEYS.SCHEMA_LABEL_ENTITY_CATEGORY_GROUP, language, defaultLang);
  const descEntityCategoryGroup = getT(TRANSLATION_KEYS.SCHEMA_DESC_ENTITY_CATEGORY_GROUP, language, defaultLang);
  const labelRatingGroup = getT(TRANSLATION_KEYS.SCHEMA_LABEL_RATING_GROUP, language, defaultLang);
  const descRatingGroup = getT(TRANSLATION_KEYS.SCHEMA_DESC_RATING_GROUP, language, defaultLang);
  const labelLookupSourceParameterGroup = getT(
    TRANSLATION_KEYS.SCHEMA_LABEL_LOOKUP_SOURCE_PARAMETER_GROUP,
    language,
    defaultLang,
  );
  const labelLookupSourceTargetSchema = getT(
    TRANSLATION_KEYS.SCHEMA_LABEL_LOOKUP_SOURCE_TARGET_SCHEMA,
    language,
    defaultLang,
  );
  const labelStatusTargetSchema = getT(
    TRANSLATION_KEYS.SCHEMA_LABEL_STATUS_TARGET_SCHEMA,
    language,
    defaultLang,
  );
  const descStatusTargetSchema = getT(
    TRANSLATION_KEYS.SCHEMA_DESC_STATUS_TARGET_SCHEMA,
    language,
    defaultLang,
  );
  const labelEntityTypeTargetSchema = getT(
    TRANSLATION_KEYS.SCHEMA_LABEL_ENTITY_TYPE_TARGET_SCHEMA,
    language,
    defaultLang,
  );
  const descEntityTypeTargetSchema = getT(
    TRANSLATION_KEYS.SCHEMA_DESC_ENTITY_TYPE_TARGET_SCHEMA,
    language,
    defaultLang,
  );
  const labelEntityCategoryTargetSchema = getT(
    TRANSLATION_KEYS.SCHEMA_LABEL_ENTITY_CATEGORY_TARGET_SCHEMA,
    language,
    defaultLang,
  );
  const descEntityCategoryTargetSchema = getT(
    TRANSLATION_KEYS.SCHEMA_DESC_ENTITY_CATEGORY_TARGET_SCHEMA,
    language,
    defaultLang,
  );
  const labelRatingTargetSchema = getT(
    TRANSLATION_KEYS.SCHEMA_LABEL_RATING_TARGET_SCHEMA,
    language,
    defaultLang,
  );
  const descRatingTargetSchema = getT(
    TRANSLATION_KEYS.SCHEMA_DESC_RATING_TARGET_SCHEMA,
    language,
    defaultLang,
  );
  const labelForceGroup = 'Force Group';
  const descForceGroup = 'Select the force group used by force-related controls in system fields.';
  const labelTerminationGroup =
    getT(TRANSLATION_KEYS.LABEL_TERMINATION_GROUP, language, defaultLang) || 'Termination Group';
  const descTerminationGroup =
    getT(TRANSLATION_KEYS.DESCRIPTION_TERMINATION_GROUP, language, defaultLang) ||
    'Select the termination group used for reject/cancel reasons in process flow.';
  const labelRelatedTenants = getT(TRANSLATION_KEYS.SCHEMA_LABEL_RELATED_TENANTS, language, defaultLang);
  const descRelatedTenants = getT(TRANSLATION_KEYS.SCHEMA_DESC_RELATED_TENANTS, language, defaultLang);
  const labelPublishForAllTenants = getT(TRANSLATION_KEYS.SCHEMA_LABEL_PUBLISH_FOR_ALL_TENANTS, language, defaultLang);
  const descPublishForAllTenants = getT(TRANSLATION_KEYS.SCHEMA_DESC_PUBLISH_FOR_ALL_TENANTS, language, defaultLang);
  const labelPublishedForTenants = getT(TRANSLATION_KEYS.SCHEMA_LABEL_PUBLISHED_FOR_TENANTS, language, defaultLang);
  const descPublishedForTenants = getT(TRANSLATION_KEYS.SCHEMA_DESC_PUBLISHED_FOR_TENANTS, language, defaultLang);
  const labelCanSelectMulti = getT(TRANSLATION_KEYS.SCHEMA_LABEL_CAN_SELECT_MULTI_COMPANIES, language, defaultLang);
  const descCanSelectMulti = getT(TRANSLATION_KEYS.SCHEMA_DESC_CAN_SELECT_MULTI_COMPANIES, language, defaultLang);
  const labelAllowRelatedTenants = getT(TRANSLATION_KEYS.SCHEMA_LABEL_ALLOW_DATA_RELATED_TENANTS, language, defaultLang);
  const descAllowRelatedTenants = getT(TRANSLATION_KEYS.SCHEMA_DESC_ALLOW_DATA_RELATED_TENANTS, language, defaultLang);
  const optionSystem = getT(TRANSLATION_KEYS.SCHEMA_TYPE_SYSTEM, language, defaultLang);
  const optionBusiness = getT(TRANSLATION_KEYS.SCHEMA_TYPE_BUSINESS, language, defaultLang);
  const optionActionForm = getT(TRANSLATION_KEYS.SCHEMA_TYPE_ACTION_FORM, language, defaultLang);
  const labelInactive = getT(TRANSLATION_KEYS.LABEL_INACTIVE, language, defaultLang);
  const [activeMetaTab, setActiveMetaTab] = useState<'content-types' | 'business-rules'>('content-types');
  const [allBusinessRules, setAllBusinessRules] = useState<BusinessRuleListItem[]>([]);
  const [businessRulesLoading, setBusinessRulesLoading] = useState(false);
  const [graphOpen, setGraphOpen] = useState(false);
  const [graphData, setGraphData] = useState<BusinessRuleGraphData | null>(null);
  const [ruleEditorOpen, setRuleEditorOpen] = useState(false);
  const [ruleEditorRuleId, setRuleEditorRuleId] = useState<string | null>(null);
  const [businessRulesRefreshNonce, setBusinessRulesRefreshNonce] = useState(0);
  const [isSchemaCodeCustom, setIsSchemaCodeCustom] = useState(
    () => Boolean(String(schema.schemaCode ?? '').trim()),
  );
  const [strategyDialogOpen, setStrategyDialogOpen] = useState(false);
  const [uniquenessDialogOpen, setUniquenessDialogOpen] = useState(false);
  const [quadrantConfigOpen, setQuadrantConfigOpen] = useState(false);
  const [entityTypeConfigOpen, setEntityTypeConfigOpen] = useState(false);
  const uniquenessEnabled = isUniquenessStrategyActive(schema.uniquenessStrategy);
  const uniquenessPreview = formatUniquenessPreview(schema.uniquenessStrategy);
  const entityTypeGroupId =
    Array.isArray(schema.entityTypeGroup) && schema.entityTypeGroup.length > 0
      ? schema.entityTypeGroup[0]?.id
      : null;
  const entityTypeTargetSchemaId =
    Array.isArray(schema.entityTypeTargetSchema) && schema.entityTypeTargetSchema.length > 0
      ? schema.entityTypeTargetSchema[0]?.id
      : null;
  const hasEntityTypeSource = Boolean(entityTypeGroupId || entityTypeTargetSchemaId);

  useEffect(() => {
    setIsSchemaCodeCustom(Boolean(String(schema.schemaCode ?? '').trim()));
  }, [schema.id]);
  const bumpBusinessRulesList = useCallback(() => {
    setBusinessRulesRefreshNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const sid = String(schema?.id || '').trim();
    if (!sid) {
      setAllBusinessRules([]);
      return;
    }

    void (async () => {
      setBusinessRulesLoading(true);
      try {
        const rows = await fetchBusinessRulesForSchema(sid);
        if (!cancelled) setAllBusinessRules(rows);
      } catch {
        if (!cancelled) setAllBusinessRules([]);
      } finally {
        if (!cancelled) setBusinessRulesLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [schema?.id, businessRulesRefreshNonce]);

  const sortedBusinessRules = useMemo(
    () =>
      [...allBusinessRules].sort((a, b) =>
        String(a.label || a.id).localeCompare(String(b.label || b.id)),
      ),
    [allBusinessRules],
  );

  const englishSingularNameForSchemaCode = useMemo(
    () =>
      resolveSingularNameForSchemaCode(schema.singular_name, schema.singular_name_translations),
    [schema.singular_name, schema.singular_name_translations],
  );

  const generatedSchemaCode = useMemo(
    () => generateSchemaCodeFromSchemaSingularName(schema.singular_name, schema.singular_name_translations),
    [schema.singular_name, schema.singular_name_translations],
  );

  useEffect(() => {
    if (!schema.allowDataEntityCode || isSchemaCodeCustom || readonly) return;
    const existing = String(schema.schemaCode ?? '').trim();
    if (existing) return;
    if (generatedSchemaCode) {
      onUpdate({ schemaCode: generatedSchemaCode });
    }
  }, [
    generatedSchemaCode,
    isSchemaCodeCustom,
    onUpdate,
    readonly,
    schema.allowDataEntityCode,
    schema.schemaCode,
  ]);

  const openRuleGraph = (rule: BusinessRuleListItem) => {
    try {
      const normalized = businessRuleListItemToRule(rule);
      setGraphData(buildBusinessRuleGraph(normalized));
      setGraphOpen(true);
    } catch {
      // Ignore malformed rule graph payload
    }
  };
  const relatedTenantsDisplay = Array.isArray(schema.relatedTenants)
    ? schema.relatedTenants.map((item: any) => {
        if (!item) return item;
        if (typeof item === 'string') return { id: item, label: item };
        const label =
          item.label ||
          item.displayName ||
          item.name ||
          item.title ||
          item.tenantName ||
          item.companyName ||
          item.code ||
          `${item.id ?? ''}`.trim();
        return {
          ...item,
          id: `${item.id ?? item.value ?? ''}`,
          label: label || `${item.id ?? ''}`,
        };
      })
    : schema.relatedTenants;

  const publishedForTenantsDisplay = Array.isArray(schema.publishedForTenants)
    ? schema.publishedForTenants.map((item: any) => {
        if (!item) return item;
        if (typeof item === 'string') return { id: item, label: item };
        const label =
          item.label ||
          item.displayName ||
          item.name ||
          item.title ||
          item.tenantName ||
          item.companyName ||
          item.code ||
          `${item.id ?? ''}`.trim();
        return {
          ...item,
          id: `${item.id ?? item.value ?? ''}`,
          label: label || `${item.id ?? ''}`,
        };
      })
    : schema.publishedForTenants;

  const systemSectionT = useCallback(
    (key: string, fallback: string, params?: Record<string, string>) => {
      let text = getT(key, language, defaultLang) || fallback;
      if (params && text) {
        text = Object.entries(params).reduce(
          (acc, [k, v]) => acc.replace(new RegExp(`\\{${k}\\}`, 'g'), v),
          text,
        );
      }
      return text;
    },
    [language, defaultLang],
  );

  const activeSystemSectionFieldOptions = useMemo(() => {
    const configs = getSystemSectionFields(schema, SYSTEM_SECTION_BUILDER_PREVIEW_VALUES, {
      t: systemSectionT,
      getEntityDisplayName: (s) =>
        getSchemaTranslatedSingularName(s, language, s.singular_name || 'item'),
    });
    return getSystemSectionFieldOptionsFromConfigs(
      configs,
      schema,
      SYSTEM_SECTION_BUILDER_PREVIEW_VALUES,
    );
  }, [schema, systemSectionT, language]);

  const requiredSystemSectionValue = useMemo(() => {
    const activeIds = new Set(activeSystemSectionFieldOptions.map((option) => option.id));
    return resolveRequiredSystemSectionFields(schema)
      .filter((name) => activeIds.has(name))
      .map((name) => {
        const option = activeSystemSectionFieldOptions.find((entry) => entry.id === name);
        return { id: name, label: option?.label ?? name };
      });
  }, [schema, activeSystemSectionFieldOptions]);

  const labelRequiredSystemSectionFields = getT(
    TRANSLATION_KEYS.SCHEMA_LABEL_REQUIRED_SYSTEM_SECTION_FIELDS,
    language,
    defaultLang,
  );
  const descRequiredSystemSectionFields = getT(
    TRANSLATION_KEYS.SCHEMA_DESC_REQUIRED_SYSTEM_SECTION_FIELDS,
    language,
    defaultLang,
  );

  useEffect(() => {
    if (!Array.isArray(schema.requiredSystemSectionFields)) return;
    const activeNames = activeSystemSectionFieldOptions.map((option) => option.id);
    const pruned = pruneRequiredSystemSectionFields(schema, activeNames);
    const current = schema.requiredSystemSectionFields;
    if (
      pruned.length !== current.length ||
      pruned.some((name, index) => name !== current[index])
    ) {
      onUpdate({ requiredSystemSectionFields: pruned });
    }
  }, [activeSystemSectionFieldOptions, onUpdate, schema]);

  return (
    <Card className="border border-slate-200 dark:border-slate-700 rounded-2xl bg-slate-50 dark:bg-slate-800/30 overflow-visible">
      <CardHeader>
        <CardTitle>{titleInfo}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <SchemaCompliancePanel schema={schema} onUpdate={onUpdate} readonly={readonly} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <TextInput
            config={{ name: 'schema-id', label: labelSchemaId }}
            value={schema.id}
            onChange={() => {}}
            disabled
            className="[&_input]:bg-slate-50"
          />
        </div>
        <div>
            <FormSelect
              config={{ name: 'schema-type', label: labelSchemaType }}
              value={schema.schemaType || (schema.isSystemSchema ? 'system' : 'business')}
              onValueChange={(value: 'system' | 'business' | 'action-form') =>
                onUpdate({
                  schemaType: value,
                  isSystemSchema: value === 'system' ? true : value === 'business' ? false : undefined,
                })
              }
              options={[
                { id: 'system', label: optionSystem },
                { id: 'business', label: optionBusiness },
                { id: 'action-form', label: optionActionForm },
              ]}
            disabled={readonly}
          />
          </div>
        </div>
        {schemaType === 'system' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Switch
              config={{
                name: 'allow-crud-in-production',
                label: 'Allow CRUD in production (System Administrators)',
                description:
                  'When enabled, System Administrators can create, update, and delete records for this system schema in production.',
              }}
              value={schema.allowCrudInProduction || false}
              onChange={(checked: boolean) => onUpdate({ allowCrudInProduction: checked })}
              disabled={readonly}
            />
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <TextInput
              config={{ name: 'singular-name', label: labelSingularName }}
              value={
                schema.singular_name_translations ??
                (schema.singular_name
                  ? recordToTranslationArray({ [defaultLang]: schema.singular_name })
                  : [])
              }
              onChange={(value) => {
                if (isTranslationArray(value)) {
                  onUpdate({
                    singular_name_translations: value,
                    singular_name:
                      resolveFromTranslationsArray(value, defaultLang, defaultLang) || schema.singular_name || '',
                  });
                } else if (typeof value === 'string') {
                  onUpdate({ singular_name: value });
                }
              }}
              disabled={readonly}
              allowTranslation
              language={language}
              defaultLanguage={defaultLang}
            />
          </div>
          <div>
            <TextInput
              config={{ name: 'plural-name', label: labelPluralName }}
              value={
                schema.plural_name_translations ??
                (schema.plural_name
                  ? recordToTranslationArray({ [defaultLang]: schema.plural_name })
                  : [])
              }
              onChange={(value) => {
                if (isTranslationArray(value)) {
                  onUpdate({
                    plural_name_translations: value,
                    plural_name:
                      resolveFromTranslationsArray(value, defaultLang, defaultLang) || schema.plural_name || '',
                  });
                } else if (typeof value === 'string') {
                  onUpdate({ plural_name: value });
                }
              }}
              disabled={readonly}
              allowTranslation
              language={language}
              defaultLanguage={defaultLang}
            />
          </div>
        </div>
        <div>
          <Textarea
            config={{ name: 'schema-description', label: getT(TRANSLATION_KEYS.SECTION_LABEL_DESCRIPTION, language, defaultLang) }}
            value={
              schema.description_translations ??
              (schema.description
                ? recordToTranslationArray({ [defaultLang]: schema.description })
                : [])
            }
            onChange={(value) => {
              if (isTranslationArray(value)) {
                onUpdate({
                  description_translations: value,
                  description:
                    resolveFromTranslationsArray(value, defaultLang, defaultLang) || schema.description || '',
                });
              } else if (typeof value === 'string') {
                onUpdate({ description: value });
              }
            }}
            rows={3}
            disabled={readonly}
            allowTranslation
            language={language}
            defaultLanguage={defaultLang}
          />
        </div>
        <div className="grid grid-cols-2 gap-2 items-center">
        <IconInput
          config={{ name: 'schema-icon', label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ICON, language, defaultLang) }}
          value={schema.icon || ''}
          onChange={(value) => onUpdate({ icon: value })}
          disabled={readonly}
        />
          <Switch
            config={{ name: 'inactive-schema', label: labelInactive }}
            value={schema.inactive || false}
            onChange={(checked: boolean) => onUpdate({ inactive: checked })}
            disabled={readonly}
          />
          <Switch
            config={{ name: 'show-in-navigation', label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_SHOW_IN_NAVIGATION, language, defaultLang) }}
            value={schema.showInNavigation || false}
            onChange={(checked: boolean) => onUpdate({ showInNavigation: checked })}
            disabled={readonly}
          />
          <div className="col-span-2">
            <PickerInput
              config={{
                name: 'schema-application',
                label: 'Application',
                description:
                  'Owning application for this schema (sidebar nesting). One application per schema.',
                targetSchema: 'applications',
                metadata: {
                  allowMultiselect: false,
                },
                columnMap: {
                  id: 'id',
                  title: 'name',
                  icon: 'icon',
                },
              }}
              value={schema.application ? [schema.application] : []}
              onChange={(selections) => {
                const first =
                  Array.isArray(selections) && selections.length > 0
                    ? selections[0]
                    : null;
                if (!first || typeof first !== 'object' || !(first as { id?: string }).id) {
                  onUpdate({ application: null });
                  return;
                }
                const item = first as {
                  id: string;
                  name?: string | Array<Record<string, string>>;
                  label?: string;
                  icon?: string;
                  sortOrder?: number;
                };
                onUpdate({
                  application: {
                    id: item.id,
                    name: item.name ?? item.label ?? item.id,
                    icon: item.icon,
                    ...(item.sortOrder !== undefined
                      ? { sortOrder: item.sortOrder }
                      : {}),
                  },
                });
              }}
              disabled={readonly}
            />
          </div>
          <div className="col-span-2 space-y-1">
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Source Schema For CRUD
            </label>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              When set, standalone pages for this schema are view-only; edits happen via the parent schema.
            </p>
            <Button
              type="button"
              variant="outline"
              disabled={readonly}
              className="h-10 w-full justify-between rounded-lg border-slate-200 bg-white/90 dark:border-slate-600 dark:bg-slate-900/60"
              onClick={() => setSourceSchemaForCrudPickerOpen(true)}
            >
              <span className="truncate">
                {schema.sourceSchemaForCrud || 'None (standalone CRUD)'}
              </span>
            </Button>
            <PopupPicker
              isOpen={sourceSchemaForCrudPickerOpen}
              onClose={() => setSourceSchemaForCrudPickerOpen(false)}
              sourceUrl={API_ENDPOINTS.SCHEMAS_SUMMARY}
              selectedIds={schema.sourceSchemaForCrud ? [schema.sourceSchemaForCrud] : []}
              onSelect={(selections) => {
                onUpdate({
                  sourceSchemaForCrud:
                    selections.length > 0 ? String(selections[0].id || '') || undefined : undefined,
                });
                setSourceSchemaForCrudPickerOpen(false);
              }}
              title="Source Schema For CRUD"
              description="Select the parent schema used to create and edit records of this schema."
              allowMultiselect={false}
              columnMap={{
                response: { data: 'data' },
                item: { id: 'id', title: 'singular_name', icon: 'icon' },
              }}
              sourceColumnRoles={[
                { column: 'singular_name', role: 'title' },
                { column: 'description', role: 'description' },
                { column: 'icon', role: 'icon' },
              ]}
              sortType="ASC"
            />
          </div>
          <Switch
            config={{ name: 'is-not-company-based', label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_IS_NOT_COMPANY_BASED, language, defaultLang) }}
            value={schema.isNotCompanyBased || false}
            onChange={(checked: boolean) => onUpdate({ isNotCompanyBased: checked })}
            disabled={readonly}
          />
          <Switch
            config={{
              name: 'can-select-multi-companies',
              label: labelCanSelectMulti,
              description: descCanSelectMulti,
            }}
            value={schema.canSelectMultiCompanies || false}
            onChange={(checked: boolean) => onUpdate({ canSelectMultiCompanies: checked })}
            disabled={readonly}
          />
          <Switch
            config={{
              name: 'allow-data-related-tenants',
              label: labelAllowRelatedTenants,
              description: descAllowRelatedTenants,
            }}
            value={schema.allowDataRelatedTenants || false}
            onChange={(checked: boolean) => onUpdate({ allowDataRelatedTenants: checked })}
            disabled={readonly}
          />
        </div>
        <div className="border-t pt-4 mt-4 border-slate-200 dark:border-slate-700">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300">{headingDataMgmt}</h3>
            {hasEntityTypeSource ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={() => setEntityTypeConfigOpen(true)}
                disabled={readonly}
              >
                <Settings className="h-4 w-4 me-2" />
                {getT(TRANSLATION_KEYS.SCHEMA_BTN_ENTITY_TYPE_CONFIGURATIONS, language, defaultLang) ||
                  'Entity Type Configurations'}
              </Button>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Switch
              config={{ name: 'allow-data-inactive', label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ALLOW_DATA_INACTIVE, language, defaultLang) }}
              value={schema.allowDataInactive || false}
              onChange={(checked: boolean) => onUpdate({ allowDataInactive: checked })}
              disabled={readonly}
            />
            <Switch
              config={{
                name: 'enable-data-quick-edit',
                label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ENABLE_DATA_QUICK_EDIT, language, defaultLang),
                description: getT(TRANSLATION_KEYS.SCHEMA_DESC_ENABLE_DATA_QUICK_EDIT, language, defaultLang),
              }}
              value={schema.enableDataQuickEdit === true}
              onChange={(checked: boolean) => onUpdate({ enableDataQuickEdit: checked })}
              disabled={readonly}
            />
            <Switch
              config={{ name: 'allow-data-force', label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ALLOW_DATA_FORCE, language, defaultLang) }}
              value={schema.allowDataForce || false}
              onChange={(checked: boolean) => onUpdate({ allowDataForce: checked })}
              disabled={readonly}
            />
            <Switch
              config={{ name: 'allow-data-hard-delete', label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ALLOW_DATA_HARD_DELETE, language, defaultLang) }}
              value={schema.allowDataHardDelete || false}
              onChange={(checked: boolean) => onUpdate({ allowDataHardDelete: checked })}
              disabled={readonly}
            />
            <Switch
              config={{
                name: 'restrict-data-to-creator',
                label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_RESTRICT_DATA_TO_CREATOR, language, defaultLang),
                description: getT(TRANSLATION_KEYS.SCHEMA_DESC_RESTRICT_DATA_TO_CREATOR, language, defaultLang),
              }}
              value={schema.restrictDataToCreator || false}
              onChange={(checked: boolean) => onUpdate({ restrictDataToCreator: checked })}
              disabled={readonly}
            />
            <Switch
              config={{ name: 'allow-data-assigned-to', label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ALLOW_ASSIGNED_TO, language, defaultLang) }}
              value={schema.allowDataAssignedTo || false}
              onChange={(checked: boolean) => onUpdate({ allowDataAssignedTo: checked })}
              disabled={readonly}
            />
            <Switch
              config={{
                name: 'allow-data-assigned-to-process-definition',
                label: getT(
                  TRANSLATION_KEYS.SCHEMA_LABEL_ALLOW_ASSIGNED_TO_PROCESS_DEFINITION,
                  language,
                  defaultLang,
                ),
                description: getT(
                  TRANSLATION_KEYS.SCHEMA_DESC_ALLOW_ASSIGNED_TO_PROCESS_DEFINITION,
                  language,
                  defaultLang,
                ),
              }}
              value={schema.allowDataAssignedToProcessDefinition || false}
              onChange={(checked: boolean) =>
                onUpdate({ allowDataAssignedToProcessDefinition: checked })
              }
              disabled={readonly}
            />
            <Switch
              config={{
                name: 'allow-row-level-security',
                label: 'Row-level security',
                description: 'Enable per-record Security action and ACL on data rows.',
              }}
              value={schema.allowRowLevelSecurity || false}
              onChange={(checked: boolean) => onUpdate({ allowRowLevelSecurity: checked })}
              disabled={readonly}
            />
            <Switch
              config={{ name: 'allow-data-due-date', label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ALLOW_DUE_DATE, language, defaultLang) }}
              value={schema.allowDataDueDate || false}
              onChange={(checked: boolean) => onUpdate({ allowDataDueDate: checked })}
              disabled={readonly}
            />
            {schema.allowDataDueDate || schema.allowDataForce ? (
              <div className="space-y-1">
                <TextInput
                  config={{
                    name: 'minimum-distance-to-due-date',
                    label: getT(
                      TRANSLATION_KEYS.SCHEMA_LABEL_MINIMUM_DISTANCE_TO_DUE_DATE,
                      language,
                      defaultLang,
                    ),
                    type: 'number',
                    validation: { min: 0 },
                  }}
                  value={
                    schema.minimumDistanceToDueDate == null
                      ? ''
                      : String(schema.minimumDistanceToDueDate)
                  }
                  onChange={(raw) => {
                    const trimmed = String(raw ?? '').trim();
                    if (trimmed === '') {
                      onUpdate({ minimumDistanceToDueDate: null });
                      return;
                    }
                    const n = Number(trimmed);
                    if (!Number.isFinite(n) || n < 0) {
                      onUpdate({ minimumDistanceToDueDate: null });
                      return;
                    }
                    onUpdate({ minimumDistanceToDueDate: Math.floor(n) });
                  }}
                  disabled={readonly}
                />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {getT(
                    TRANSLATION_KEYS.SCHEMA_DESC_MINIMUM_DISTANCE_TO_DUE_DATE,
                    language,
                    defaultLang,
                  )}
                </p>
              </div>
            ) : null}
            <Switch
              config={{ name: 'allow-data-start-date', label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ALLOW_START_DATE, language, defaultLang) }}
              value={schema.allowDataStartDate || false}
              onChange={(checked: boolean) => onUpdate({ allowDataStartDate: checked })}
              disabled={readonly}
            />
            <Switch
              config={{ name: 'allow-data-bookmark', label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ALLOW_DATA_BOOKMARK, language, defaultLang) }}
              value={schema.allowDataBookmark || false}
              onChange={(checked: boolean) => onUpdate({ allowDataBookmark: checked })}
              disabled={readonly}
            />
            <Switch
              config={{ name: 'allow-hierarchical-parent', label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ALLOW_HIERARCHICAL_PARENT, language, defaultLang) }}
              value={schema.allowHierarchicalParent || false}
              onChange={(checked: boolean) => onUpdate({ allowHierarchicalParent: checked })}
              disabled={readonly}
            />
            <Switch
              config={{
                name: 'allow-fill-with-ai',
                label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ALLOW_FILL_WITH_AI, language, defaultLang),
                description: getT(TRANSLATION_KEYS.SCHEMA_DESC_ALLOW_FILL_WITH_AI, language, defaultLang),
              }}
              value={schema.allowFillWithAi || false}
              onChange={(checked: boolean) => onUpdate({ allowFillWithAi: checked })}
              disabled={readonly}
            />
            <Switch
              config={{
                name: 'allow-attachment',
                label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ALLOW_ATTACHMENT, language, defaultLang),
                description: getT(TRANSLATION_KEYS.SCHEMA_DESC_ALLOW_ATTACHMENT, language, defaultLang),
              }}
              value={schema.allowAttachment || false}
              onChange={(checked: boolean) => {
                const updates: Partial<FormSchema> = { allowAttachment: checked };
                if (checked) {
                  updates.attachmentSettings = normalizeAttachmentSettings(
                    schema.attachmentSettings ?? DEFAULT_ATTACHMENT_SETTINGS,
                  );
                } else {
                  updates.attachmentSettings = undefined;
                }
                onUpdate(updates);
              }}
              disabled={readonly}
            />
            <Switch
              config={{
                name: 'allow-data-timesheet',
                label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ALLOW_DATA_TIMESHEET, language, defaultLang),
                description: getT(TRANSLATION_KEYS.SCHEMA_DESC_ALLOW_DATA_TIMESHEET, language, defaultLang),
              }}
              value={schema.allowDataTimesheet || false}
              onChange={(checked: boolean) => {
                const updates: Partial<FormSchema> = { allowDataTimesheet: checked };
                if (!checked) updates.requireDataTimesheet = false;
                onUpdate(updates);
              }}
              disabled={readonly}
            />
            <Switch
              config={{
                name: 'require-data-timesheet',
                label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_REQUIRE_DATA_TIMESHEET, language, defaultLang),
                description: getT(TRANSLATION_KEYS.SCHEMA_DESC_REQUIRE_DATA_TIMESHEET, language, defaultLang),
              }}
              value={schema.requireDataTimesheet || false}
              onChange={(checked: boolean) => onUpdate({ requireDataTimesheet: checked })}
              disabled={readonly || schema.allowDataTimesheet !== true}
            />
            {schema.allowDataTimesheet ? (
              <TextInput
                config={{
                  name: 'timesheet-max-past-days',
                  label: getT(
                    TRANSLATION_KEYS.SCHEMA_LABEL_TIMESHEET_MAX_PAST_DAYS,
                    language,
                    defaultLang,
                  ),
                  description: getT(
                    TRANSLATION_KEYS.SCHEMA_DESC_TIMESHEET_MAX_PAST_DAYS,
                    language,
                    defaultLang,
                  ),
                  type: 'number',
                  validation: { min: 0 },
                }}
                value={String(
                  typeof schema.timesheetMaxPastDays === 'number' &&
                    Number.isFinite(schema.timesheetMaxPastDays)
                    ? schema.timesheetMaxPastDays
                    : 7,
                )}
                onChange={(raw: string) => {
                  const n = Number(raw);
                  onUpdate({
                    timesheetMaxPastDays: Number.isFinite(n) && n >= 0 ? Math.floor(n) : 7,
                  });
                }}
                disabled={readonly}
              />
            ) : null}
            {schema.allowAttachment ? (
              <div className="flex min-w-0 flex-col gap-4 rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4 dark:border-white/10 dark:bg-slate-900/40">
                <div className="flex min-w-0 flex-col gap-1.5">
                  <TextInput
                    config={{
                      name: 'attachment-max-file-size-mb',
                      label: getT(
                        TRANSLATION_KEYS.SCHEMA_LABEL_ATTACHMENT_MAX_FILE_SIZE_MB,
                        language,
                        defaultLang,
                      ),
                      type: 'number',
                      validation: { min: 0.1 },
                    }}
                    value={String(
                      attachmentMaxSizeMb(
                        schema.attachmentSettings
                          ? normalizeAttachmentSettings(schema.attachmentSettings)
                          : DEFAULT_ATTACHMENT_SETTINGS,
                      ),
                    )}
                    disabled={readonly}
                    onChange={(raw) => {
                      const current = normalizeAttachmentSettings(
                        schema.attachmentSettings ?? DEFAULT_ATTACHMENT_SETTINGS,
                      );
                      const n = typeof raw === 'string' ? Number(raw) : Number(raw);
                      if (!Number.isFinite(n) || n <= 0) {
                        onUpdate({
                          attachmentSettings: {
                            ...current,
                            maxFileSizeBytes: DEFAULT_ATTACHMENT_SETTINGS.maxFileSizeBytes,
                          },
                        });
                        return;
                      }
                      onUpdate({
                        attachmentSettings: {
                          ...current,
                          maxFileSizeBytes: mbToAttachmentBytes(n),
                        },
                      });
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    {getT(
                      TRANSLATION_KEYS.SCHEMA_DESC_ATTACHMENT_MAX_FILE_SIZE_MB,
                      language,
                      defaultLang,
                    )}
                  </p>
                </div>
                <PickerInput
                  config={{
                    name: 'attachment-allowed-extensions',
                    label: getT(
                      TRANSLATION_KEYS.SCHEMA_LABEL_ATTACHMENT_ALLOWED_EXTENSIONS,
                      language,
                      defaultLang,
                    ),
                    description: getT(
                      TRANSLATION_KEYS.SCHEMA_DESC_ATTACHMENT_ALLOWED_EXTENSIONS,
                      language,
                      defaultLang,
                    ),
                    targetSchema: 'parameter-items',
                    referenceSchema: 'parameter-groups',
                    referenceRelationTypeId: 'HAS_PARAMETER_ITEM',
                    referenceEntityId: ATTACHMENT_FILE_EXTENSION_PARAMETER_GROUP_ID,
                    sourceUrl: attachmentFileExtensionItemsSourceUrl(),
                    columnMap: {
                      response: { data: ALL_RELATIONS_GROUPED_DATA_PATH },
                      item: {
                        id: 'id',
                        label: 'label',
                        icon: 'icon',
                        color: 'color',
                        parent: 'parent',
                      },
                    },
                    queryParams: {
                      parameterType: ATTACHMENT_FILE_EXTENSION_PARAMETER_TYPE,
                    },
                    metadata: {
                      allowMultiselect: true,
                      showAddButton: false,
                      canViewList: true,
                    },
                  }}
                  value={(() => {
                    const current = normalizeAttachmentSettings(
                      schema.attachmentSettings ?? DEFAULT_ATTACHMENT_SETTINGS,
                    );
                    if (current.allowedExtensionItems?.length) {
                      return current.allowedExtensionItems;
                    }
                    return pickerValueFromExtensionTokens(current.allowedExtensions);
                  })()}
                  disabled={readonly}
                  onChange={(selections) => {
                    const current = normalizeAttachmentSettings(
                      schema.attachmentSettings ?? DEFAULT_ATTACHMENT_SETTINGS,
                    );
                    const items = normalizeExtensionPickerSelections(
                      Array.isArray(selections) ? selections : selections ? [selections] : [],
                    );
                    onUpdate({
                      attachmentSettings: {
                        ...current,
                        allowedExtensionItems: items.length ? items : undefined,
                        allowedExtensions: allowedExtensionsFromPickerSelections(items),
                      },
                    });
                  }}
                />
                <PickerInput
                  config={{
                    name: 'attachment-blocked-extensions',
                    label: getT(
                      TRANSLATION_KEYS.SCHEMA_LABEL_ATTACHMENT_BLOCKED_EXTENSIONS,
                      language,
                      defaultLang,
                    ),
                    description: getT(
                      TRANSLATION_KEYS.SCHEMA_DESC_ATTACHMENT_BLOCKED_EXTENSIONS,
                      language,
                      defaultLang,
                    ),
                    targetSchema: 'parameter-items',
                    referenceSchema: 'parameter-groups',
                    referenceRelationTypeId: 'HAS_PARAMETER_ITEM',
                    referenceEntityId: ATTACHMENT_FILE_EXTENSION_PARAMETER_GROUP_ID,
                    sourceUrl: attachmentFileExtensionItemsSourceUrl(),
                    columnMap: {
                      response: { data: ALL_RELATIONS_GROUPED_DATA_PATH },
                      item: {
                        id: 'id',
                        label: 'label',
                        icon: 'icon',
                        color: 'color',
                        parent: 'parent',
                      },
                    },
                    queryParams: {
                      parameterType: ATTACHMENT_FILE_EXTENSION_PARAMETER_TYPE,
                    },
                    metadata: {
                      allowMultiselect: true,
                      showAddButton: false,
                      canViewList: true,
                    },
                  }}
                  value={(() => {
                    const current = normalizeAttachmentSettings(
                      schema.attachmentSettings ?? DEFAULT_ATTACHMENT_SETTINGS,
                    );
                    if (current.blockedExtensionItems?.length) {
                      return current.blockedExtensionItems;
                    }
                    return pickerValueFromExtensionTokens(current.blockedExtensions);
                  })()}
                  disabled={readonly}
                  onChange={(selections) => {
                    const current = normalizeAttachmentSettings(
                      schema.attachmentSettings ?? DEFAULT_ATTACHMENT_SETTINGS,
                    );
                    const items = normalizeExtensionPickerSelections(
                      Array.isArray(selections) ? selections : selections ? [selections] : [],
                    );
                    onUpdate({
                      attachmentSettings: {
                        ...current,
                        blockedExtensionItems: items.length ? items : undefined,
                        blockedExtensions: allowedExtensionsFromPickerSelections(items),
                      },
                    });
                  }}
                />
              </div>
            ) : null}
            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1 min-w-0">
                <Switch
                  config={{ name: 'allow-quadrant-view', label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ALLOW_QUADRANT_VIEW, language, defaultLang) }}
                  value={schema.allowQuadrantView || false}
                  onChange={(checked: boolean) => onUpdate({ allowQuadrantView: checked })}
                  disabled={readonly}
                />
              </div>
              {schema.allowQuadrantView ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => setQuadrantConfigOpen(true)}
                >
                  <Settings className="h-4 w-4 me-2" />
                  {getT(TRANSLATION_KEYS.QUADRANT_CONFIG_BUTTON, language, defaultLang) || 'Config'}
                </Button>
              ) : null}
            </div>
            <QuadrantConfigDialog
              open={quadrantConfigOpen}
              onOpenChange={setQuadrantConfigOpen}
              schema={schema}
              canEdit={!readonly}
              persist={false}
              onSaved={(nextSchema) => onUpdate({ fields: nextSchema.fields })}
            />
            <EntityTypeSystemFieldConfigDialog
              open={entityTypeConfigOpen}
              onOpenChange={setEntityTypeConfigOpen}
              schema={schema}
              canEdit={!readonly}
              onApply={(updates) => onUpdate(updates)}
            />
            <Switch
              config={{ name: 'allow-reference-entity', label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ALLOW_REFERENCE_ENTITY, language, defaultLang) }}
              value={schema.allowReferenceEntity || false}
              onChange={(checked: boolean) => onUpdate({ allowReferenceEntity: checked })}
              disabled={readonly}
            />
          </div>
          {activeSystemSectionFieldOptions.length > 0 && (
            <div className="mt-4">
              <CheckboxList
                config={{
                  name: 'required-system-section-fields',
                  label: labelRequiredSystemSectionFields || 'Required System Section Fields',
                  description: descRequiredSystemSectionFields,
                }}
                options={activeSystemSectionFieldOptions}
                value={requiredSystemSectionValue}
                onChange={(selection) => {
                  onUpdate({ requiredSystemSectionFields: extractIds(selection) });
                }}
                disabled={readonly}
              />
            </div>
          )}
        </div>
        <div className="border-t pt-4 mt-4 border-slate-200 dark:border-slate-700">
          <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-4">{headingEntityCodeRules}</h3>
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1 min-w-0">
                <Switch
                  config={{
                    name: 'allow-data-entity-code',
                    label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ALLOW_DATA_ENTITY_CODE, language, defaultLang),
                  }}
                  value={schema.allowDataEntityCode || false}
                  onChange={(checked: boolean) => {
                    const updates: Partial<FormSchema> = { allowDataEntityCode: checked };
                    if (checked && !schema.serializationStrategy) {
                      updates.serializationStrategy = { ...DEFAULT_SERIALIZATION_STRATEGY };
                    }
                    if (!checked) {
                      updates.serializationStrategy = undefined;
                    }
                    onUpdate(updates);
                  }}
                  disabled={readonly}
                />
              </div>
              {schema.allowDataEntityCode && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => setStrategyDialogOpen(true)}
                  disabled={readonly}
                >
                  <Settings className="h-4 w-4 me-2" />
                  {getT(TRANSLATION_KEYS.SCHEMA_BTN_CONFIGURE_SERIALIZATION, language, defaultLang)}
                </Button>
              )}
            </div>
            {schema.allowDataEntityCode && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <NameInput
                  config={{
                    name: 'schema-code',
                    label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_SCHEMA_CODE, language, defaultLang),
                    validation: { pattern: 'A', minLength: 2, maxLength: 4, required: true },
                  }}
                  value={schema.schemaCode ?? ''}
                  sourceLabel={englishSingularNameForSchemaCode}
                  isCustomizable
                  customMode={isSchemaCodeCustom}
                  onCustomModeChange={(custom) => {
                    if (!custom) {
                      const next = generateSchemaCodeFromSchemaSingularName(
                        schema.singular_name,
                        schema.singular_name_translations,
                      );
                      onUpdate({ schemaCode: next });
                      setIsSchemaCodeCustom(true);
                      return;
                    }
                    setIsSchemaCodeCustom(true);
                  }}
                  onChange={(v) => {
                    onUpdate({ schemaCode: v });
                    if (String(v ?? '').trim()) {
                      setIsSchemaCodeCustom(true);
                    }
                  }}
                  helperText={getT(TRANSLATION_KEYS.SCHEMA_DESC_SCHEMA_CODE, language, defaultLang)}
                  disabled={readonly}
                  required
                />
                {schema.serializationStrategy?.pattern && (
                  <div
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-900/40"
                    dir="ltr"
                  >
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      {getT(TRANSLATION_KEYS.SCHEMA_SERIALIZATION_PREVIEW, language, defaultLang)}
                    </p>
                    <p className="mt-1 break-all text-start font-mono text-sm text-slate-800 dark:text-slate-100">
                      {schema.serializationStrategy.pattern}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        <SerializationStrategyDialog
          isOpen={strategyDialogOpen}
          onClose={() => setStrategyDialogOpen(false)}
          strategy={schema.serializationStrategy}
          onSave={(next) => onUpdate({ serializationStrategy: next })}
        />
        <div className="border-t pt-4 mt-4 border-slate-200 dark:border-slate-700">
          <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-4">{headingUniquenessRules}</h3>
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1 min-w-0">
                <Switch
                  config={{
                    name: 'enforce-field-uniqueness',
                    label: getT(TRANSLATION_KEYS.SCHEMA_LABEL_ENFORCE_UNIQUENESS, language, defaultLang),
                  }}
                  value={uniquenessEnabled}
                  onChange={(checked: boolean) => {
                    if (checked) {
                      const existing = normalizeUniquenessStrategies(schema.uniquenessStrategy);
                      const next =
                        existing.length > 0
                          ? existing.map((rule) => ({ ...rule, enabled: true }))
                          : [{ ...DEFAULT_UNIQUENESS_STRATEGY }];
                      onUpdate({ uniquenessStrategy: next });
                      setUniquenessDialogOpen(true);
                      return;
                    }
                    onUpdate({ uniquenessStrategy: null });
                  }}
                  disabled={readonly}
                />
              </div>
              {uniquenessEnabled && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => setUniquenessDialogOpen(true)}
                  disabled={readonly}
                >
                  <Settings className="h-4 w-4 me-2" />
                  {getT(TRANSLATION_KEYS.SCHEMA_BTN_CONFIGURE_UNIQUENESS, language, defaultLang)}
                </Button>
              )}
            </div>
            {uniquenessEnabled && uniquenessPreview && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-900/40">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {getT(TRANSLATION_KEYS.SCHEMA_UNIQUENESS_PREVIEW, language, defaultLang)}
                </p>
                <p className="mt-1 whitespace-pre-wrap break-all font-mono text-sm text-slate-800 dark:text-slate-100">
                  {uniquenessPreview}
                </p>
              </div>
            )}
          </div>
        </div>
        <UniquenessStrategyDialog
          isOpen={uniquenessDialogOpen}
          onClose={() => {
            setUniquenessDialogOpen(false);
            // Cancel / dismiss without save: drop incomplete strategy from enable toggle.
            if (!isUniquenessStrategyActive(schema.uniquenessStrategy)) {
              onUpdate({ uniquenessStrategy: null });
            }
          }}
          strategy={schema.uniquenessStrategy}
          schema={schema}
          onSave={(next) => {
            onUpdate({ uniquenessStrategy: next });
            setUniquenessDialogOpen(false);
          }}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <SchemaLookupSourceField
            name="status"
            groupLabel={labelStatusGroup}
            groupDescription={descStatusGroup}
            targetSchemaLabel={labelStatusTargetSchema}
            targetSchemaDescription={descStatusTargetSchema}
            modeGroupLabel={labelLookupSourceParameterGroup}
            modeTargetSchemaLabel={labelLookupSourceTargetSchema}
            parameterType="status"
            groupValue={schema.statusGroup || []}
            targetSchemaValue={schema.statusTargetSchema || []}
            onGroupChange={(normalizedSelection) => {
              const hasStatus = Boolean(normalizedSelection?.length);
              const required = hasStatus
                ? Array.from(new Set([...resolveRequiredSystemSectionFields(schema), 'status']))
                : resolveRequiredSystemSectionFields(schema).filter((name) => name !== 'status');
              onUpdate({
                statusGroup: normalizedSelection ?? [],
                statusTargetSchema: [],
                parameterGroup: deriveLegacyParameterGroup(
                  hasStatus ? normalizedSelection : undefined,
                ),
                requiredSystemSectionFields: required,
              });
            }}
            onTargetSchemaChange={(normalizedSelection) => {
              const hasStatus = Boolean(normalizedSelection?.length);
              const required = hasStatus
                ? Array.from(new Set([...resolveRequiredSystemSectionFields(schema), 'status']))
                : resolveRequiredSystemSectionFields(schema).filter((name) => name !== 'status');
              onUpdate({
                statusTargetSchema: normalizedSelection ?? [],
                statusGroup: [],
                parameterGroup: undefined,
                requiredSystemSectionFields: required,
              });
            }}
            disabled={readonly}
          />
          <SchemaLookupSourceField
            name="entity-type"
            groupLabel={labelEntityTypeGroup}
            groupDescription={descEntityTypeGroup}
            targetSchemaLabel={labelEntityTypeTargetSchema}
            targetSchemaDescription={descEntityTypeTargetSchema}
            modeGroupLabel={labelLookupSourceParameterGroup}
            modeTargetSchemaLabel={labelLookupSourceTargetSchema}
            parameterType="entity-type"
            groupValue={schema.entityTypeGroup || []}
            targetSchemaValue={schema.entityTypeTargetSchema || []}
            onGroupChange={(normalizedSelection) => {
              onUpdate({
                entityTypeGroup: normalizedSelection,
                entityTypeTargetSchema: [],
                parameterGroup: deriveLegacyParameterGroup(schema.statusGroup),
                ...(normalizedSelection
                  ? {}
                  : {
                      requireReferenceOnEntityTypes: undefined,
                      entityTypeSystemFieldConfig: undefined,
                      entityTypeSystemFieldApplyToHierarchy: undefined,
                    }),
              });
            }}
            onTargetSchemaChange={(normalizedSelection) => {
              onUpdate({
                entityTypeTargetSchema: normalizedSelection,
                entityTypeGroup: [],
                parameterGroup: deriveLegacyParameterGroup(schema.statusGroup),
                ...(normalizedSelection
                  ? {}
                  : {
                      requireReferenceOnEntityTypes: undefined,
                      entityTypeSystemFieldConfig: undefined,
                      entityTypeSystemFieldApplyToHierarchy: undefined,
                    }),
              });
            }}
            disabled={readonly}
          />
          <SchemaLookupSourceField
            name="entity-category"
            groupLabel={labelEntityCategoryGroup}
            groupDescription={descEntityCategoryGroup}
            targetSchemaLabel={labelEntityCategoryTargetSchema}
            targetSchemaDescription={descEntityCategoryTargetSchema}
            modeGroupLabel={labelLookupSourceParameterGroup}
            modeTargetSchemaLabel={labelLookupSourceTargetSchema}
            parameterType="entity-type"
            groupValue={schema.entityCategoryGroup || []}
            targetSchemaValue={schema.entityCategoryTargetSchema || []}
            onGroupChange={(normalizedSelection) => {
              onUpdate({
                entityCategoryGroup: normalizedSelection,
                entityCategoryTargetSchema: [],
              });
            }}
            onTargetSchemaChange={(normalizedSelection) => {
              onUpdate({
                entityCategoryTargetSchema: normalizedSelection,
                entityCategoryGroup: [],
              });
            }}
            disabled={readonly}
          />
          <SchemaLookupSourceField
            name="rating"
            groupLabel={labelRatingGroup}
            groupDescription={descRatingGroup}
            targetSchemaLabel={labelRatingTargetSchema}
            targetSchemaDescription={descRatingTargetSchema}
            modeGroupLabel={labelLookupSourceParameterGroup}
            modeTargetSchemaLabel={labelLookupSourceTargetSchema}
            parameterType="rating"
            groupValue={schema.ratingGroup || []}
            targetSchemaValue={schema.ratingTargetSchema || []}
            onGroupChange={(normalizedSelection) => {
              onUpdate({
                ratingGroup: normalizedSelection,
                ratingTargetSchema: [],
              });
            }}
            onTargetSchemaChange={(normalizedSelection) => {
              onUpdate({
                ratingTargetSchema: normalizedSelection,
                ratingGroup: [],
              });
            }}
            disabled={readonly}
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {schema.allowDataForce && (
            <PickerInput
              config={{
                name: 'force-group',
                label: labelForceGroup,
                description: descForceGroup,
                targetSchema: 'parameter-groups',
                sourceUrl: '/api/data/parameter-groups?parameterType=force-group',
                metadata: {
                  allowMultiselect: false,
                },
              }}
              value={schema.forceGroup || []}
              onChange={(selections) => {
                onUpdate({ forceGroup: selections && selections.length > 0 ? selections : undefined });
              }}
              disabled={readonly}
            />
          )}
          <PickerInput
            config={{
              name: 'termination-group',
              label: labelTerminationGroup,
              description: descTerminationGroup,
              targetSchema: 'parameter-groups',
              sourceUrl: '/api/data/parameter-groups?parameterType=termination-group',
              metadata: {
                allowMultiselect: false,
              },
            }}
            value={schema.terminationGroup || []}
            onChange={(selections) => {
              onUpdate({
                terminationGroup: selections && selections.length > 0 ? selections : undefined,
              });
            }}
            disabled={readonly}
          />
        </div>
        <div className="border-t pt-4 mt-4 border-slate-200 dark:border-slate-700">
          <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-4">{headingTenantScope}</h3>
          <div className="space-y-4">
            <Switch
              config={{
                name: 'apply-to-all-tenants',
                label: labelApplyToAllTenants,
                description: descApplyToAllTenants,
              }}
              value={schema.applyToAllTenants || false}
              onChange={(checked: boolean) =>
                onUpdate({
                  applyToAllTenants: checked,
                  relatedTenants: checked ? undefined : schema.relatedTenants,
                })
              }
              disabled={readonly}
            />
            {!schema.applyToAllTenants && (
              <PickerInput
                config={{
                  name: 'related-tenants',
                  label: labelRelatedTenants,
                  description: descRelatedTenants,
                  targetSchema: 'tenants',
                  metadata: {
                    allowMultiselect: true,
                  },
                }}
                value={relatedTenantsDisplay || []}
                onChange={(value) => {
                  const normalizedValue = Array.isArray(value)
                    ? value
                        .map((item: any) => {
                          if (!item) return undefined;
                          if (typeof item === 'string') {
                            return { id: item, label: item };
                          }
                          if (item?.id) {
                            const label =
                              item.label ||
                              item.displayName ||
                              item.name ||
                              item.title ||
                              item.tenantName ||
                              item.companyName ||
                              item.code ||
                              `${item.id}`;
                            return {
                              id: `${item.id}`,
                              label,
                              color: item.color,
                              icon: item.icon,
                            };
                          }
                          return undefined;
                        })
                        .filter(Boolean)
                    : [];
                  onUpdate({
                    relatedTenants: normalizedValue.length > 0 ? (normalizedValue as any) : undefined,
                  });
                }}
                disabled={readonly}
              />
            )}
            {schema.schemaType !== 'system' && (
              <>
                <Switch
                  config={{
                    name: 'publish-for-all-tenants',
                    label: labelPublishForAllTenants,
                    description: descPublishForAllTenants,
                  }}
                  value={isPublishedForAllTenants(schema)}
                  onChange={(checked: boolean) =>
                    onUpdate({
                      publishForAllTenants: checked,
                      // Always persist an array when restricted so false+null
                      // cannot be misread as publish-for-all on older clients.
                      publishedForTenants: checked
                        ? null
                        : Array.isArray(schema.publishedForTenants)
                          ? schema.publishedForTenants
                          : [],
                    })
                  }
                  disabled={readonly}
                />
                {!isPublishedForAllTenants(schema) && (
                  <PickerInput
                    config={{
                      name: 'published-for-tenants',
                      label: labelPublishedForTenants,
                      description: descPublishedForTenants,
                      targetSchema: 'tenants',
                      metadata: {
                        allowMultiselect: true,
                      },
                    }}
                    value={publishedForTenantsDisplay || []}
                    onChange={(value) => {
                      const normalizedValue = Array.isArray(value)
                        ? value
                            .map((item: any) => {
                              if (!item) return undefined;
                              if (typeof item === 'string') {
                                return { id: item, label: item };
                              }
                              if (item?.id) {
                                const label =
                                  item.label ||
                                  item.displayName ||
                                  item.name ||
                                  item.title ||
                                  item.tenantName ||
                                  item.companyName ||
                                  item.code ||
                                  `${item.id}`;
                                return {
                                  id: `${item.id}`,
                                  label,
                                  color: item.color,
                                  icon: item.icon,
                                };
                              }
                              return undefined;
                            })
                            .filter(Boolean)
                        : [];
                      onUpdate({
                        publishForAllTenants: false,
                        publishedForTenants: normalizedValue as any,
                      });
                    }}
                    disabled={readonly}
                  />
                )}
              </>
            )}
            <FormSelect
              config={{
                name: 'sync-strategy',
                label: labelSyncStrategy,
                description: descSyncStrategy,
              }}
              value={schema.syncStrategy || 'schema-only'}
              onValueChange={(value: 'schema-only' | 'schema-and-data') =>
                onUpdate({ syncStrategy: value })
              }
              options={[
                { id: 'schema-only', label: optionSyncSchemaOnly },
                { id: 'schema-and-data', label: optionSyncSchemaAndData },
              ]}
              disabled={readonly}
            />
          </div>
        </div>
        <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-700">
          <Tabs value={activeMetaTab} onValueChange={(v) => setActiveMetaTab(v as 'content-types' | 'business-rules')}>
            <TabsList className="grid h-auto w-full grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-900/40 select-none">
              <TabsTrigger value="content-types" className="gap-2">
                <LayoutTemplate className="h-4 w-4" />
                Content Types
              </TabsTrigger>
              <TabsTrigger value="business-rules" className="gap-2">
                <GitBranch className="h-4 w-4" />
                Business Rules
              </TabsTrigger>
            </TabsList>

            <TabsContent value="content-types" className="mt-4">
              <ContentTypeEditor
                schema={schema}
                contentTypes={schema.contentTypes ?? []}
                onChange={(contentTypes) => onUpdate({ contentTypes })}
                readonly={readonly}
                enableSchemaSimulate
                businessRulesRefreshNonce={businessRulesRefreshNonce}
                onBusinessRulesPersisted={bumpBusinessRulesList}
              />
            </TabsContent>

            <TabsContent value="business-rules" className="mt-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/30">
                <div className="mb-3 flex items-center justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="gap-1.5"
                    disabled={readonly}
                    onClick={() => {
                      setRuleEditorRuleId(null);
                      setRuleEditorOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4 shrink-0" aria-hidden />
                    Add Business Rule
                  </Button>
                </div>
                <BusinessRuleList
                  rules={sortedBusinessRules}
                  loading={businessRulesLoading}
                  loadingMessage="Loading business rules..."
                  emptyMessage="No business rules found for this schema."
                  readonly={readonly}
                  className="max-h-[min(56vh,560px)] overflow-y-auto p-2"
                  onOpenGraph={openRuleGraph}
                  onEditRule={(r) => {
                    setRuleEditorRuleId(r.id);
                    setRuleEditorOpen(true);
                  }}
                />
              </div>
            </TabsContent>
          </Tabs>
        </div>

        <BusinessRuleValidationGraphDialog
          open={graphOpen}
          onOpenChange={setGraphOpen}
          graphData={graphData}
          isValid={null}
        />

        <BusinessRuleModal
          isOpen={ruleEditorOpen}
          onClose={() => {
            setRuleEditorOpen(false);
            setRuleEditorRuleId(null);
          }}
          businessRuleId={ruleEditorRuleId}
          processSchemaId={String(schema?.id || '') || null}
          readOnly={readonly}
          onAfterPersist={bumpBusinessRulesList}
        />
      </CardContent>
    </Card>
  );
}

