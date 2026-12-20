// Form System Section Component

import React, { useEffect, useMemo } from 'react';
import {
  type FormField,
  FormSchema,
  FormData,
  FormErrors,
  FormTouched,
  type FormSection,
} from '@/gradian-ui/schema-manager/types/form-schema';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Settings } from 'lucide-react';
import { cn } from '../../shared/utils';
import { FormElementFactory } from '../form-elements/components/FormElementFactory';
import { ForceSwitch } from '../form-elements/components/ForceSwitch';
import { getSystemSectionFields, type SystemSectionTranslator } from '../configs/system-section-fields';
import { useLanguageStore } from '@/stores/language.store';
import { useViewAsStore } from '@/stores/view-as.store';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { getSchemaTranslatedSingularName } from '@/gradian-ui/schema-manager/utils/schema-utils';
import {
  findRule,
  getEffectiveWizards,
  getRulesForContentType,
  isSectionHiddenByContentType,
  resolveFieldContentTypeDisplayState,
} from '../utils/content-type-rule-renderer';
import {
  mergeEntityTypeModeWithContentTypeDisplay,
  resolveEntityTypeSystemFieldMode,
} from '../utils/entity-type-system-field-config.util';
import { ContentTypeRulePreviewIcons } from '@/gradian-ui/form-builder/components/ContentTypeRulePreviewIcons';
import { useApprovalToPostLevelFilter } from '@/domains/process-flow/hooks/use-approval-to-post-level-filter';
import { readPostLevelParameterId } from '@/gradian-ui/shared/utils/post-level.utils';

import {
  FORM_SECTION_CONTAINER_CLASS,
  SYSTEM_SECTION_FIELD_GRID_CLASS,
  SYSTEM_SECTION_SCOPE_ROW_CLASS,
  getFormSectionFieldColSpanClass,
} from '../utils/form-section-layout';
import { FORM_SECTION_SHELL } from '../utils/form-chrome-styles';

const SYSTEM_SECTION_CT: FormSection = { id: 'system-section', title: '' };
/** Matches {@link SYSTEM_SECTION_FIELD_GRID_CLASS} (max 3 columns at `@lg`). */
const SYSTEM_SECTION_COLUMNS = 3;

function getSystemFieldColSpan(field: Partial<FormField>): number {
  if (field.colSpan != null) return field.colSpan;
  const layoutColSpan = (field.layout as { colSpan?: number } | undefined)?.colSpan;
  if (layoutColSpan != null) return layoutColSpan;
  return 1;
}

export interface FormSystemSectionProps {
  schema: FormSchema;
  values: FormData;
  errors?: FormErrors;
  touched?: FormTouched;
  onChange: (fieldName: string, value: any) => void;
  onBlur: (fieldName: string) => void;
  disabled?: boolean;
  highlightedFieldNames?: string[];
  activeContentTypeId?: string | null;
  /** Process-flow initiator — locks Require My Approval / Approval To Post Level for non-initiators. */
  processFlowInitiatorUserId?: string | null;
  /** Current / acting-as user for initiator-owned approval field locks. */
  processFlowActingUserId?: string | null;
  contentTypeEditorChrome?: {
    onOpenRuleEditor: (ctx: { objectType: 'wizard' | 'section' | 'field'; objectId: string }) => void;
  };
  contentTypeExplicitFieldRule?: Record<string, boolean>;
  contentTypeSectionHasExplicitRule?: boolean;
}

export const FormSystemSection: React.FC<FormSystemSectionProps> = ({
  schema,
  values,
  errors,
  touched,
  onChange,
  onBlur,
  disabled = false,
  highlightedFieldNames,
  activeContentTypeId,
  processFlowInitiatorUserId = null,
  processFlowActingUserId = null,
  contentTypeEditorChrome,
  contentTypeExplicitFieldRule,
  contentTypeSectionHasExplicitRule = false,
}) => {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const viewAsActive = useViewAsStore((s) => s.active);
  const t: SystemSectionTranslator = useMemo(() => {
    return (key, fallback, params) => {
      const s = getT(key, language ?? defaultLang, defaultLang) || fallback;
      if (params && s) {
        return Object.entries(params).reduce((acc, [k, v]) => acc.replace(new RegExp(`\\{${k}\\}`, 'g'), v), s);
      }
      return s;
    };
  }, [language, defaultLang]);

  const systemSectionValues = useMemo(
    () => ({ ...values, __viewAsActive: viewAsActive === true }),
    [values, viewAsActive],
  );

  // Get system section field configurations
  const systemFields = useMemo(() => {
    return getSystemSectionFields(schema, systemSectionValues, {
      t,
      getEntityDisplayName: (s: FormSchema) => getSchemaTranslatedSingularName(s, language ?? defaultLang, s.singular_name || 'item'),
      initiatorUserId: processFlowInitiatorUserId,
      actingUserId: processFlowActingUserId,
    });
  }, [
    schema,
    systemSectionValues,
    t,
    language,
    defaultLang,
    processFlowInitiatorUserId,
    processFlowActingUserId,
  ]);

  const contentTypeRules = useMemo(
    () => getRulesForContentType(schema, activeContentTypeId),
    [schema, activeContentTypeId]
  );

  const effectiveWizardId = useMemo(() => {
    const firstWizard = getEffectiveWizards(schema)[0];
    return firstWizard?.id ?? '__default__';
  }, [schema]);

  const systemSectionRule = useMemo(
    () => findRule(contentTypeRules, 'section', 'system-section'),
    [contentTypeRules]
  );

  const isSystemSectionHidden = useMemo(
    () =>
      isSectionHiddenByContentType({
        rules: contentTypeRules,
        section: SYSTEM_SECTION_CT,
        wizardId: effectiveWizardId,
      }),
    [contentTypeRules, effectiveWizardId]
  );

  const resolveSystemFieldCt = useMemo(
    () => (field: Partial<FormSchema['fields'][number]>) =>
      resolveFieldContentTypeDisplayState({
        rules: contentTypeRules,
        field: field as FormField,
        section: SYSTEM_SECTION_CT,
        wizardId: effectiveWizardId,
      }),
    [contentTypeRules, effectiveWizardId]
  );

  const hasExplicitCtFieldRule = (field: Partial<FormSchema['fields'][number]>) => {
    const fieldId = String(field.id || '').trim();
    const fieldName = String(field.name || '').trim();
    return (
      Boolean(fieldId && contentTypeExplicitFieldRule?.[fieldId]) ||
      Boolean(fieldName && contentTypeExplicitFieldRule?.[fieldName])
    );
  };

  // Check if any system field has a validation error (must be before early return - hooks rule)
  const hasAnyError = useMemo(() => {
    return systemFields.some((f) => {
      if (f.shouldShow && !f.shouldShow(schema, systemSectionValues)) return false;
      const name = f.field.name || f.field.id || '';
      return Boolean(errors?.[name]);
    });
  }, [systemFields, errors, schema, systemSectionValues]);

  const approvalToFilterEnabled = schema.allowDataAssignedToProcessDefinition === true;
  const {
    allowedIds: approvalToAllowedIds,
    isLoading: approvalToFilterLoading,
    restrictOptions: approvalToRestrictOptions,
  } = useApprovalToPostLevelFilter(
    systemSectionValues as Record<string, unknown>,
    approvalToFilterEnabled,
  );

  const approvalToAllowedIdSet = useMemo(
    () => new Set(approvalToAllowedIds),
    [approvalToAllowedIds],
  );

  // Clear Approval To when assignedTo changes and current value is no longer above assignee.
  useEffect(() => {
    if (!approvalToFilterEnabled || !approvalToRestrictOptions) return;
    if (approvalToFilterLoading) return;
    const currentId = readPostLevelParameterId(values?.approvalToPostLevel);
    if (!currentId) return;
    if (approvalToAllowedIdSet.has(currentId)) return;
    onChange('approvalToPostLevel', []);
  }, [
    approvalToFilterEnabled,
    approvalToRestrictOptions,
    approvalToFilterLoading,
    approvalToAllowedIdSet,
    values?.approvalToPostLevel,
    onChange,
  ]);

  const highlightedFieldSet = useMemo(
    () =>
      new Set(
        (highlightedFieldNames ?? [])
          .map((name) => String(name || '').trim())
          .filter(Boolean)
      ),
    [highlightedFieldNames]
  );

  const getFieldWrapperClassName = (fieldName?: string, fieldId?: string) => {
    const name = String(fieldName || '').trim();
    const id = String(fieldId || '').trim();
    const fromHighlight = highlightedFieldSet.has(name) || highlightedFieldSet.has(id);
    const fromExplicitCtRule =
      Boolean(contentTypeEditorChrome) &&
      (Boolean(contentTypeExplicitFieldRule?.[name]) || Boolean(contentTypeExplicitFieldRule?.[id]));
    return fromHighlight || fromExplicitCtRule
      ? 'rounded-lg border border-dashed border-amber-500 dark:border-amber-300/90 p-1 -m-0.5'
      : '';
  };

  const hiddenFieldHint = 'Field hidden for this content type';

  const buildSystemFieldFactoryProps = (
    field: Partial<FormSchema['fields'][number]>,
    ct: ReturnType<typeof resolveFieldContentTypeDisplayState>,
  ) => {
    const effectiveRequired = ct.required ?? field.validation?.required ?? false;
    return {
      effectiveRequired,
      field: {
        ...(field as any),
        readonly: Boolean((field as any).readonly) || ct.readonly,
        readOnly: Boolean((field as any).readOnly) || ct.readonly,
        validation: {
          ...(field.validation || {}),
          required: effectiveRequired,
        },
      },
    };
  };

  const renderHiddenFieldPlaceholder = (
    field: Partial<FormSchema['fields'][number]>,
    ct: ReturnType<typeof resolveFieldContentTypeDisplayState>,
    extraClassName?: string
  ) => {
    const explicit = hasExplicitCtFieldRule(field);
    return (
      <div key={String(field.id || field.name)} className={cn('relative', extraClassName)}>
        {contentTypeEditorChrome && field.id ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute end-0 top-0 z-10 h-7 w-7 shrink-0 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            disabled={disabled}
            aria-label="System field content-type rules"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              contentTypeEditorChrome.onOpenRuleEditor({ objectType: 'field', objectId: String(field.id) });
            }}
          >
            <Settings className="h-3.5 w-3.5" />
          </Button>
        ) : null}
        <div
          className={cn(
            'rounded-lg px-3 py-2 pe-9',
            explicit
              ? 'border border-dashed border-amber-500 dark:border-amber-300/90 bg-amber-50/45 dark:bg-amber-950/30'
              : 'border border-amber-200/90 bg-amber-50/30 dark:border-amber-800/55 dark:bg-amber-950/20'
          )}
        >
          <div className="flex items-start gap-2">
            <ContentTypeRulePreviewIcons
              ruleType={ct.ruleType}
              showRuleRequiredAsterisk={Boolean(ct.showRuleRequiredInChrome)}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-amber-950 dark:text-amber-100/90" dir="auto">
                {String(field.label || field.name || field.id || 'Field')}
              </p>
              <p className="text-[11px] text-amber-800/80 dark:text-amber-200/65">{hiddenFieldHint}</p>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Hide when nothing to show. `isTestData` is always registered (name reserved) but
  // only visible in view-as — without this check that alone renders an empty card.
  const hasVisibleSystemField = systemFields.some(
    (f) => !f.shouldShow || f.shouldShow(schema, systemSectionValues),
  );
  if (systemFields.length === 0 || (!hasVisibleSystemField && !contentTypeEditorChrome)) {
    return null;
  }

  if (isSystemSectionHidden) {
    return null;
  }

  const isParentLocked = values.__parentLocked === true;

  const renderSystemField = (
    fieldConfig: (typeof systemFields)[number],
    options?: { embeddedInRowGroup?: boolean },
  ) => {
    if (fieldConfig.shouldShow && !fieldConfig.shouldShow(schema, systemSectionValues)) {
      return <React.Fragment key={fieldConfig.field.id ?? fieldConfig.field.name} />;
    }

    let field = fieldConfig.getFieldConfig(schema, values);
    if (field.name === 'approvalToPostLevel' && approvalToRestrictOptions) {
      // While loading assignee/company, keep current value visible but lock the control.
      // After load, apply strict includeIds whitelist (empty = no options).
      field = {
        ...field,
        ...(approvalToFilterLoading
          ? { disabled: true, readonly: true }
          : { includeIds: approvalToAllowedIds }),
      };
    }
    const fieldName = String(field.name || '').trim();
    const baseCt = resolveSystemFieldCt(field);
    const etMode =
      fieldName && fieldName !== 'entityType'
        ? resolveEntityTypeSystemFieldMode(schema, values, fieldName)
        : null;
    const ct =
      etMode != null && fieldName
        ? mergeEntityTypeModeWithContentTypeDisplay(fieldName, etMode, baseCt)
        : baseCt;
    const showFieldRuleAmberChrome =
      Boolean(contentTypeEditorChrome) && hasExplicitCtFieldRule(field);
    const colSpan = getSystemFieldColSpan(field);
    const colSpanClass = options?.embeddedInRowGroup
      ? 'col-span-1 min-w-0'
      : getFormSectionFieldColSpanClass(colSpan, SYSTEM_SECTION_COLUMNS);

    if (ct.hidden) {
      return contentTypeEditorChrome
        ? renderHiddenFieldPlaceholder(
            field,
            ct,
            cn('space-y-2', colSpanClass, getFieldWrapperClassName(field.name, field.id))
          )
        : (<React.Fragment key={field.id ?? field.name} />);
    }

    const fieldValue = fieldConfig.getValue ? fieldConfig.getValue(values) : values?.[field.name || ''];
    const fieldError = errors?.[field.name || ''];
    const fieldTouched = typeof touched?.[field.name || ''] === 'boolean' ? touched[field.name || ''] : undefined;
    const { field: factoryField, effectiveRequired } = buildSystemFieldFactoryProps(field, ct);
    const isSwitchField = field.component === 'switch';

    const statusGroupId =
      Array.isArray(schema.statusGroup) && schema.statusGroup.length > 0
        ? schema.statusGroup[0]?.id
        : null;
    const entityTypeGroupId =
      Array.isArray(schema.entityTypeGroup) && schema.entityTypeGroup.length > 0
        ? schema.entityTypeGroup[0]?.id
        : null;
    const entityCategoryGroupId =
      Array.isArray(schema.entityCategoryGroup) && schema.entityCategoryGroup.length > 0
        ? schema.entityCategoryGroup[0]?.id
        : null;
    const stableKey = field.name === 'status'
      ? `status-picker-${statusGroupId || 'dynamic'}`
      : field.name === 'entityType'
      ? `entity-type-picker-${entityTypeGroupId || 'dynamic'}`
      : field.name === 'entityCategory'
      ? `entity-category-picker-${entityCategoryGroupId || 'dynamic'}`
      : field.name === 'forceGroup'
      ? `force-group-picker-${Array.isArray(schema.forceGroup) && schema.forceGroup.length > 0 ? schema.forceGroup[0]?.id : 'dynamic'}`
      : field.id;

    return (
      <div
        key={stableKey}
        data-form-field={field.name || undefined}
        className={cn(
          'relative space-y-2',
          colSpanClass,
          contentTypeEditorChrome && 'pe-8',
          getFieldWrapperClassName(field.name, field.id)
        )}
      >
        {contentTypeEditorChrome && field.id ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute end-0 top-0 z-10 h-7 w-7 shrink-0 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            disabled={disabled}
            aria-label="System field content-type rules"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              contentTypeEditorChrome.onOpenRuleEditor({ objectType: 'field', objectId: String(field.id) });
            }}
          >
            <Settings className="h-3.5 w-3.5" />
          </Button>
        ) : null}
        {showFieldRuleAmberChrome && ct.ruleType ? (
          <div className="mb-1 flex items-center gap-1.5">
            <ContentTypeRulePreviewIcons
              ruleType={ct.ruleType}
              showRuleRequiredAsterisk={Boolean(ct.showRuleRequiredInChrome)}
            />
          </div>
        ) : null}
        {field.name === 'isForce' ? (
          <ForceSwitch
            config={factoryField as Partial<FormField> & { name: string; label?: string }}
            checked={Boolean(fieldValue)}
            error={typeof fieldError === 'string' ? fieldError : undefined}
            required={effectiveRequired}
            onChange={onChange}
            onBlur={() => onBlur(field.name || '')}
            disabled={disabled || ct.readonly}
          />
        ) : (
          <FormElementFactory
            field={factoryField}
            value={fieldValue}
            checked={isSwitchField ? fieldValue : undefined}
            error={fieldError}
            touched={fieldTouched}
            required={effectiveRequired}
            onChange={(value) => {
              if (fieldConfig.onChange) {
                fieldConfig.onChange(value, onChange);
              } else {
                onChange(field.name || '', value);
              }
            }}
            onBlur={() => onBlur(field.name || '')}
            disabled={
              disabled ||
              ct.readonly ||
              Boolean((field as any).disabled) ||
              (field.name === 'parent' && isParentLocked)
            }
            className={isSwitchField ? undefined : 'w-full'}
            rows={
              field.name === 'forceReason' || field.name === 'terminationReason' ? 3 : undefined
            }
          />
        )}
      </div>
    );
  };

  const renderSystemFieldRows = () => {
    const rows: React.ReactNode[] = [];
    let index = 0;

    while (index < systemFields.length) {
      const fieldConfig = systemFields[index];
      const rowGroup = fieldConfig.rowGroup;

      if (rowGroup) {
        const groupedFields: (typeof systemFields)[number][] = [];
        while (index < systemFields.length && systemFields[index].rowGroup === rowGroup) {
          groupedFields.push(systemFields[index]);
          index += 1;
        }

        rows.push(
          <div
            key={`system-row-group-${rowGroup}`}
            className={SYSTEM_SECTION_SCOPE_ROW_CLASS}
          >
            {groupedFields.map((groupedField) =>
              renderSystemField(groupedField, { embeddedInRowGroup: true }),
            )}
          </div>,
        );
        continue;
      }

      rows.push(renderSystemField(fieldConfig));
      index += 1;
    }

    return rows;
  };

  return (
    <Card
      data-form-section="system-section"
      className={cn(
        FORM_SECTION_SHELL,
        'overflow-visible',
        // Span full form grid width when the parent form `@container` is wide enough
        '@md:col-span-2',
        hasAnyError && 'border border-red-500 dark:border-red-500',
        !hasAnyError &&
          Boolean(contentTypeEditorChrome) &&
          contentTypeSectionHasExplicitRule &&
          'border border-dashed border-amber-500 dark:border-amber-300/90',
      )}
    >
      
      <CardContent className="p-6 overflow-visible">
        <div className="space-y-4">
          {contentTypeEditorChrome && (
            <div className="flex items-center justify-end gap-1.5">
              {contentTypeSectionHasExplicitRule && systemSectionRule ? (
                <ContentTypeRulePreviewIcons
                  ruleType={systemSectionRule.ruleType}
                  showRuleRequiredAsterisk={systemSectionRule.required === true}
                />
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                disabled={disabled}
                aria-label="System section content-type rules"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  contentTypeEditorChrome.onOpenRuleEditor({ objectType: 'section', objectId: 'system-section' });
                }}
              >
                <Settings className="h-4 w-4" />
              </Button>
            </div>
          )}
          <div className={FORM_SECTION_CONTAINER_CLASS}>
            <div className={SYSTEM_SECTION_FIELD_GRID_CLASS}>
              {renderSystemFieldRows()}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

FormSystemSection.displayName = 'FormSystemSection';
