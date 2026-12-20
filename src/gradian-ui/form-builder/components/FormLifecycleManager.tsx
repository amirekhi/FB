// Schema-based Form Wrapper Component

import { CompanySelector } from '@/components/layout/CompanySelector';
import { Button } from '@/components/ui/button';
import { HEADER_SQUARE_SURFACE_CLASS } from '@/gradian-ui/layout/constants/page-action-toolbar';
import { FormAlert, FormAlertMessage } from '@/components/ui/form-alert';
import { FormModalSkeleton } from './FormModalSkeleton';
import {
  FormContextType,
  FormData,
  FormErrors,
  FormSchema,
  FormState,
  FormWizard,
  FormWrapperProps,
  type ContentTypeRuleType,
} from '@/gradian-ui/schema-manager/types/form-schema';
import { FormContext } from '@/gradian-ui/schema-manager/context/FormContext';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { cn } from '@/gradian-ui/shared/utils';
import { validateSchemaFieldValue } from '../utils/validate-schema-field-value';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { buildCrudSourceRequestHeaders } from '@/gradian-ui/schema-manager/utils/crud-source-schema.util';
import {
  TASK_FLOW_CONTEXT_SECTION_ID,
  TASKS_SCHEMA_ID,
} from '@/domains/process-flow/constants/task-flow.constants';
import React, { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useLatestRef } from '@/gradian-ui/shared/hooks/use-latest-ref';
import dynamic from 'next/dynamic';
import { ulid } from 'ulid';
import { GoToTopForm, scrollFormToTop, scrollToFirstFormError, FORM_EXPAND_FOR_FIELD_ERRORS_EVENT } from '../form-elements/go-to-top-form';
import { buildFormValidationErrorSummary } from '../utils/build-form-validation-error-summary';
import {
  buildPendingRelationsFlushErrorMessage,
  ensureConnectToSchemaRelation,
  flushPendingRelationsAfterSave,
} from '../utils/flush-pending-relations.util';
import { toast } from '@/components/ui/sonner';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import { useUserStore } from '@/stores/user.store';
import { getActionConfig, getSingularName, isEditMode } from '../utils/action-config';
import { AccordionFormSection } from './AccordionFormSection';
import { HiddenFormulaFields } from './HiddenFormulaFields';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage, getTranslationsArray, resolveDisplayLabel, resolveFromTranslationsArray } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getSchemaTranslatedSingularName } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { sortSectionsByOrder } from '@/gradian-ui/schema-manager/utils/builder-utils';
import {
  resolveValidationRulesForField,
  isSliderTwoPowersField,
} from '@/gradian-ui/schema-manager/utils/resolve-field-validation-rules';
import {
  isReferencedKeyValueField,
  validateReferencedKeyValueFields,
  validateRequiredLetterTemplateFields,
  validateStandardFormField,
} from '../utils/validate-form-section-fields';
import { isLetterTemplateFieldComponent } from '@/gradian-ui/form-builder/form-elements/utils/letter-template-field-validation';
import { hasActiveFieldValidationRules } from '../utils/field-validation-rules-utils';
import {
  hasDefinedFieldDefaultValue,
  resolveFieldDefaultValue,
} from '@/gradian-ui/form-builder/utils/resolve-field-default-value';
import { getDependentPickerFieldNames } from '@/gradian-ui/form-builder/utils/query-params-template.util';
import {
  editFormHasChanges,
  withFormDirtyFlag,
} from '../utils/form-dirty-state.util';
import {
  areFormFieldValuesEqual,
  getFormFieldValueFromData,
} from '@/gradian-ui/form-builder/utils/form-field-value-equal.util';
import {
  buildContentTypeExplicitRuleFlags,
  buildContentTypeExplicitRuleFlagsFromRules,
  buildContentTypeFieldUiMap,
  buildMergedInitialValuesFromContentTypeFieldDefaults,
  findRule,
  getEffectiveRequiredForFieldValidation,
  getEffectiveWizardIdForSection,
  getRulesForContentType,
  isSectionHiddenByContentType,
  isEmptyForContentTypeDefaultOverlay,
  isUnsetContentTypeDefaultValue,
} from '@/gradian-ui/form-builder/utils/content-type-rule-renderer';
import {
  fetchContentTypesForSchema,
  loadBusinessRulesMapForSchema,
} from '@/gradian-ui/form-builder/utils/content-type-business-rules-api';
import {
  buildFlowActivityWithUsersAndBusinessRulesMergedPreview,
  buildMergedBusinessRuleContentTypePreview,
  resolveOrderedContentTypeIdsForFieldDefaults,
} from '@/gradian-ui/form-builder/utils/content-type-business-rule-merge-preview';
import { getDefaultContentTypeId, schemaHasRuleGatedContentTypes } from '@/gradian-ui/form-builder/utils/content-type-active-from-rules';
import type { BusinessRule } from '@/domains/business-rule-engine/types';
import { extractFieldsFromRule } from '@/domains/business-rule-engine/utils/rule-field-extractor';
import type { FieldContentTypeDisplayState } from '@/gradian-ui/form-builder/utils/content-type-rule-renderer';
import type { FormValidationIntent } from '@/gradian-ui/schema-manager/types/form-schema';
import { FormSystemSection } from './FormSystemSection';
import { validateSystemSectionFields, validateSingleSystemSectionField } from '../utils/validate-system-section-fields';
import { getSystemSectionFieldNamesShownInForm } from '../utils/system-section-form-fields';
import { ExpandCollapseControls } from '@/gradian-ui/data-display/components/HierarchyExpandCollapseControls';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { Sparkles, MoreVertical, MessageCircle, Clock, Loader2, ChevronRight, FlaskConical, Save, FileCheck } from 'lucide-react';
import { SplitButton } from '@/components/ui/split-button';
import { useTimesheetsForEntity } from '@/gradian-ui/time-tracking';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { DynamicQuickActions } from '@/gradian-ui/data-display/components/DynamicQuickActions';
import { getDisplayQuickActions } from '@/gradian-ui/data-display/utils/surface-quick-actions';
import { EntityRowActionsCell } from '@/gradian-ui/data-display/components/EntityRowActionsCell';
import { buildEntityRowMenuProps } from '@/gradian-ui/data-display/utils/build-entity-row-menu-props';
import { useSharedSchemaRecordMutationAccess } from '@/gradian-ui/shared/hooks/use-shared-schema-record-mutation-access';
import { useEntityGraphAnalysisMenuProps } from '@/gradian-ui/data-display/graph-navigator/utils/entity-graph-analysis-menu-props';
import { getDiscussionCount } from '@/gradian-ui/data-display/utils';
import { useIsProcessFlowEligible } from '@/domains/process-flow/hooks/useProcessFlowEligibility';
import { useProcessFlowCanSend } from '@/gradian-ui/process-flow-admin/hooks/use-process-flow-can-send';
import { useUserRoleIds } from '@/gradian-ui/process-flow-admin/hooks/use-user-role-ids';
import { ProcessFlowTaskTypeActions } from '@/gradian-ui/process-flow-admin/components/ProcessFlowTaskTypeActions';
import { ProcessFlowSendButton } from '@/gradian-ui/process-flow-admin/components/ProcessFlowSendButton';
import { WizardStepper } from './WizardStepper';
import { WizardViewSwitcher, type WizardViewMode } from './WizardViewSwitcher';
import { FORM_WIZARD_SHELL } from '../utils/form-chrome-styles';
import { FormStickyActionsShell } from './FormStickyActionsShell';
import {
  FormToolbarSlotProvider,
  type FormToolbarSlotContextValue,
} from '@/gradian-ui/shared/contexts/FormToolbarSlotContext';
import { motion, AnimatePresence } from 'framer-motion';
import { getSchemasWithClientCache } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import { useQueryClient } from '@tanstack/react-query';
import { cacheSchemaClientSide } from '@/gradian-ui/schema-manager/utils/schema-client-cache';
import { GraphDesignerFormProvider } from '../contexts/GraphDesignerFormContext';
import { WhiteboardDesignerFormProvider } from '../contexts/WhiteboardDesignerFormContext';
import { componentRenderDevLog } from '@/gradian-ui/form-builder/utils/form-modal-dev-log';
import { formatFormFieldLog, formatFormValuesSummary } from '@/gradian-ui/form-builder/utils/form-log.util';
import { EndLine } from '@/gradian-ui/layout/end-line/components/EndLine';
import {
  resolveBusinessRuleWatchTokensToFormFieldNames,
  serializeWatchedFormValues,
} from '@/gradian-ui/form-builder/utils/business-rule-watch-serialization.util';
import { isNextPublicDebugFormModalEnabled } from '@/gradian-ui/shared/utils/next-public-env-flags';

/** AI form filler mounts only when opened — keep AI builder graph off FormModal sync path. */
const AiFormFillerDialog = dynamic(
  () =>
    import('@/gradian-ui/ai/builder/components/AiFormFillerDialog').then((mod) => ({
      default: mod.AiFormFillerDialog,
    })),
  { ssr: false },
);

const DiscussionsDialog = dynamic(
  () =>
    import('@/gradian-ui/communication/discussion/components/DiscussionsDialog').then((mod) => ({
      default: mod.DiscussionsDialog,
    })),
  { ssr: false },
);

const AuditTrailDialog = dynamic(
  () =>
    import('@/gradian-ui/form-builder/components/AuditTrailDialog').then((mod) => ({
      default: mod.AuditTrailDialog,
    })),
  { ssr: false },
);

const FormModal = dynamic(
  () => import('./FormModal').then((m) => ({ default: m.FormModal })),
  { ssr: false },
);

/** Min/max counts for connectToSchema repeating sections must match AccordionFormSection: normalized rows in form state plus pending, reconciled with server relation count (handles API lag / proxy mismatch). */
function getRelationBasedRepeatingItemCount(
  sectionId: string,
  formValues: FormData,
  pendingForSection:
    | { selectedIds: string[]; addedIds: string[] }
    | undefined,
  relationCounts: Record<string, number>,
  hasEntityId: boolean
): number {
  const relationValueArray = Array.isArray(formValues[sectionId]) ? formValues[sectionId] : [];
  const pendingCount = pendingForSection
    ? pendingForSection.selectedIds.length + pendingForSection.addedIds.length
    : 0;
  const serverCount = hasEntityId ? (relationCounts[sectionId] ?? 0) : 0;
  return Math.max(Array.isArray(relationValueArray) ? relationValueArray.length : 0, serverCount + pendingCount);
}

export const useFormContext = () => {
  const context = useContext(FormContext);
  if (!context) {
    throw new Error('useFormContext must be used within a SchemaFormWrapper');
  }
  return context;
};

// Helper function to merge initial values with default values from schema
export function mergeInitialValuesWithDefaults(
  initialValues: FormData,
  schema: FormSchema,
  referenceEntityData?: Record<string, any>,
  contentTypeDefaultProfileIds?: string[] | null,
): FormData {
  const mergedValues = { ...initialValues };

  const hasRelatedTenants =
    Array.isArray(mergedValues.relatedTenants) && mergedValues.relatedTenants.length > 0;
  const hasRelatedCompanies =
    Array.isArray(mergedValues.relatedCompanies) && mergedValues.relatedCompanies.length > 0;

  // System-level default: if tenant linking is enabled, allTenants defaults to true
  // unless the record already has related tenants (edit) or an explicit value.
  if (schema?.allowDataRelatedTenants === true) {
    if (hasRelatedTenants) {
      mergedValues.allTenants = false;
    } else if (mergedValues.allTenants === undefined || mergedValues.allTenants === null) {
      mergedValues.allTenants = true;
    }
  }

  // Match tenant scoping behavior for company scoping as well.
  if (schema?.canSelectMultiCompanies === true) {
    if (hasRelatedCompanies) {
      mergedValues.allCompanies = false;
    } else if (mergedValues.allCompanies === undefined || mergedValues.allCompanies === null) {
      mergedValues.allCompanies = true;
    }
  }

  const fields = Array.isArray(schema?.fields) ? schema.fields : [];
  const sections = Array.isArray(schema?.sections) ? schema.sections : [];
  if (fields.length === 0) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[mergeInitialValuesWithDefaults] Schema fields is missing or not an array: ${JSON.stringify({ schemaId: schema?.id })}`);
    return mergedValues;
  }

  const ctIds = Array.isArray(contentTypeDefaultProfileIds)
    ? contentTypeDefaultProfileIds.map((id) => String(id || '').trim()).filter(Boolean)
    : [];
  const mergedCtFieldDefaults =
    ctIds.length > 0 ? buildMergedInitialValuesFromContentTypeFieldDefaults(schema, ctIds) : {};

  // Process all fields to apply default values where needed
  fields.forEach(field => {
    // Skip if field is in a repeating section (handled separately)
    const section = sections.find(s => s.id === field.sectionId);
    if (section?.isRepeatingSection) {
      return;
    }

    const dynamicContext = {
      formSchema: schema,
      formData: mergedValues,
      referenceData: referenceEntityData ?? useDynamicFormContextStore.getState().referenceData,
    };

    // Check if existing value is a template string that needs resolution
    const currentValue = mergedValues[field.name];
    if (typeof currentValue === 'string' && currentValue.includes('{{') && currentValue.includes('}}')) {
      mergedValues[field.name] = resolveFieldDefaultValue(
        { component: field.component, defaultValue: currentValue },
        dynamicContext,
      );
    }
    // Apply defaultValue if field value is undefined, null, or empty string
    // (ignore JSON-null defaults persisted by Genora after clearing a default)
    else if (hasDefinedFieldDefaultValue(field.defaultValue) &&
      (mergedValues[field.name] === undefined ||
        mergedValues[field.name] === null ||
        mergedValues[field.name] === '')) {
      mergedValues[field.name] = resolveFieldDefaultValue(field, dynamicContext);
    }

    const ctRaw = mergedCtFieldDefaults[field.name];
    if (
      !isUnsetContentTypeDefaultValue(ctRaw) &&
      isEmptyForContentTypeDefaultOverlay(mergedValues[field.name])
    ) {
      mergedValues[field.name] = resolveFieldDefaultValue(
        { component: field.component, defaultValue: ctRaw },
        dynamicContext,
      );
    }
  });

  return mergedValues;
}

// Helper function to ensure repeating section items have unique IDs
const ensureRepeatingItemIds = (
  values: FormData,
  schema: FormSchema,
  referenceEntityData?: Record<string, any>,
  contentTypeDefaultProfileIds?: string[] | null,
): FormData => {
  const newValues = mergeInitialValuesWithDefaults(values, schema, referenceEntityData, contentTypeDefaultProfileIds);

  const ctIds = Array.isArray(contentTypeDefaultProfileIds)
    ? contentTypeDefaultProfileIds.map((id) => String(id || '').trim()).filter(Boolean)
    : [];
  const mergedCtFlat =
    ctIds.length > 0 ? buildMergedInitialValuesFromContentTypeFieldDefaults(schema, ctIds) : {};

  const sections = Array.isArray(schema?.sections) ? schema.sections : [];
  const fields = Array.isArray(schema?.fields) ? schema.fields : [];
  if (sections.length === 0) {
    loggingCustom(LogType.CLIENT_LOG, 'warn', `[ensureRepeatingItemIds] Schema sections is missing or not an array: ${JSON.stringify({ schemaId: schema?.id })}`);
    return newValues;
  }

  // In edit mode (existing entity), we should NOT auto-add an initial item to
  // empty repeating sections. Auto-adding one item is only useful on new forms
  // to surface validation for sections that require at least one item.
  const isEdit = isEditMode(values);

  sections.forEach(section => {
    if (section.isRepeatingSection) {
      // Initialize repeating sections to empty array if they don't exist or are null/undefined
      if (!newValues[section.id] || !Array.isArray(newValues[section.id])) {
        newValues[section.id] = [];
      }

      // Only on a NEW form, show one item on load when empty for:
      // - fieldRelationType "addFields", or
      // - inline repeating sections (no relation config, e.g. tender-items)
      // This ensures validation (e.g. required sub-fields) is visible up-front
      // for new records, while edit forms keep the entity's actual item count.
      const isAddFields = section.repeatingConfig?.fieldRelationType === 'addFields';
      const isInlineRepeating = !section.repeatingConfig?.targetSchema && !section.repeatingConfig?.relationTypeId;
      const shouldInitOneItem = !isEdit && (isAddFields || isInlineRepeating) && Array.isArray(newValues[section.id]) && newValues[section.id].length === 0;
      if (shouldInitOneItem) {
        newValues[section.id] = [{ id: ulid() }];
      }

      const items = newValues[section.id];
      if (Array.isArray(items)) {
        newValues[section.id] = items.map((item: any, index: number) => {
          // Only add id if it doesn't already exist
          if (!item.id) {
            const itemWithId = {
              ...item,
              id: ulid()
            };

            // Apply default values to repeating section items
            const sectionFields = fields.filter(f => f.sectionId === section.id);
            sectionFields.forEach(field => {
              if (hasDefinedFieldDefaultValue(field.defaultValue) &&
                (itemWithId[field.name] === undefined ||
                  itemWithId[field.name] === null ||
                  itemWithId[field.name] === '')) {
                itemWithId[field.name] = resolveFieldDefaultValue(field, {
                  formSchema: schema,
                  formData: itemWithId,
                  referenceData: referenceEntityData ?? useDynamicFormContextStore.getState().referenceData,
                });
              }
              const ctRaw = mergedCtFlat[field.name];
              if (
                !isUnsetContentTypeDefaultValue(ctRaw) &&
                (itemWithId[field.name] === undefined ||
                  itemWithId[field.name] === null ||
                  itemWithId[field.name] === '')
              ) {
                itemWithId[field.name] = resolveFieldDefaultValue(
                  { component: field.component, defaultValue: ctRaw },
                  {
                    formSchema: schema,
                    formData: { ...newValues, ...itemWithId },
                    referenceData: referenceEntityData ?? useDynamicFormContextStore.getState().referenceData,
                  },
                );
              }
            });

            return itemWithId;
          }

          // Apply default values to existing items too
          const sectionFields = fields.filter(f => f.sectionId === section.id);
          sectionFields.forEach(field => {
            if (hasDefinedFieldDefaultValue(field.defaultValue) &&
              (item[field.name] === undefined ||
                item[field.name] === null ||
                item[field.name] === '')) {
              item[field.name] = resolveFieldDefaultValue(field, {
                formSchema: schema,
                formData: item,
                referenceData: referenceEntityData ?? useDynamicFormContextStore.getState().referenceData,
              });
            }
            const ctRaw = mergedCtFlat[field.name];
            if (
              !isUnsetContentTypeDefaultValue(ctRaw) &&
              (item[field.name] === undefined ||
                item[field.name] === null ||
                item[field.name] === '')
            ) {
              item[field.name] = resolveFieldDefaultValue(
                { component: field.component, defaultValue: ctRaw },
                {
                  formSchema: schema,
                  formData: { ...newValues, ...item },
                  referenceData: referenceEntityData ?? useDynamicFormContextStore.getState().referenceData,
                },
              );
            }
          });

          return item;
        });
      }
    }
  });

  return newValues;
};

function applyFieldValueToFormData(values: FormData, fieldName: string, value: unknown): FormData {
  const match = fieldName.match(/^(.+)\[(\d+)\]\.(.+)$/);
  if (match) {
    const [, sectionId, itemIndex, nestedFieldName] = match;
    const index = Number.parseInt(itemIndex, 10);
    const currentArray = Array.isArray(values[sectionId]) ? [...values[sectionId]] : [];
    const newArray = currentArray.map((item: FormData) => ({ ...item }));

    while (newArray.length <= index) {
      newArray.push({ id: ulid() });
    }

    if (!newArray[index].id) {
      newArray[index] = { ...newArray[index], id: ulid() };
    }

    newArray[index] = {
      ...newArray[index],
      [nestedFieldName]: value,
    };

    return {
      ...values,
      [sectionId]: newArray,
    };
  }

  return {
    ...values,
    [fieldName]: value,
  };
}

// Form State Reducer
type FormAction =
  | { type: 'SET_VALUE'; fieldName: string; value: any; skipDirty?: boolean }
  | { type: 'MARK_DIRTY' }
  | { type: 'SET_ERROR'; fieldName: string; error: string }
  | { type: 'SET_TOUCHED'; fieldName: string; touched: boolean }
  | { type: 'SET_SUBMITTING'; isSubmitting: boolean }
  | {
      type: 'RESET';
      initialValues: FormData;
      schema: FormSchema;
      referenceEntityData?: Record<string, any>;
      activeContentTypeId?: string | null;
      contentTypeDefaultProfileIds?: string[] | null;
    }
  | {
      type: 'VALIDATE_FIELD';
      fieldName: string;
      schema: FormSchema;
      contentTypeFieldUi?: Record<string, FieldContentTypeDisplayState>;
    }
  | {
      type: 'VALIDATE_FORM';
      schema: FormSchema;
      contentTypeFieldUi?: Record<string, FieldContentTypeDisplayState>;
    }
  | { type: 'ADD_REPEATING_ITEM'; sectionId: string; defaultValue: any }
  | { type: 'REMOVE_REPEATING_ITEM'; sectionId: string; index: number }
  | { type: 'UPDATE_ENTITY_AFTER_SAVE'; entityData: Record<string, any> }
  | { type: 'MARK_CLEAN' };

function logFormReducerDebug(message: string, level: 'log' | 'warn' = 'log'): void {
  if (!isNextPublicDebugFormModalEnabled()) return;
  loggingCustom(LogType.CLIENT_LOG, level, message);
}

const formReducer = (state: FormState, action: FormAction): FormState => {
  switch (action.type) {
    case 'SET_VALUE': {
      // Handle nested paths for repeating sections (e.g., "contacts[0].name")
      const match = action.fieldName.match(/^(.+)\[(\d+)\]\.(.+)$/);

      if (match) {
        // This is a repeating section field
        const [, sectionId, itemIndex, fieldName] = match;
        const index = parseInt(itemIndex);
        const currentArray = state.values[sectionId] || [];
        const existingNested =
          Array.isArray(currentArray) && currentArray[index] && typeof currentArray[index] === 'object'
            ? currentArray[index][fieldName]
            : undefined;
        if (areFormFieldValuesEqual(existingNested, action.value)) {
          return state;
        }

        // Create a deep copy of the array to avoid mutations
        const newArray = currentArray.map((item: any) => ({ ...item }));

        // Ensure the array is long enough and item exists at this index
        while (newArray.length <= index) {
          newArray.push({
            id: ulid()
          });
        }

        // If item at index doesn't have required structure, ensure it has an ID
        if (!newArray[index].id) {
          logFormReducerDebug(`[FormReducer] Item at index ${index} missing id, adding one`, 'warn');
          newArray[index] = {
            ...newArray[index],
            id: ulid()
          };
        }

        // Update the specific field in the item, preserving all other fields including id
        newArray[index] = {
          ...newArray[index],
          [fieldName]: action.value,
        };

        logFormReducerDebug(
          `[FormReducer] Updating repeating section item: ${formatFormFieldLog(`${sectionId}[${index}].${fieldName}`, action.value)}`,
        );

        return {
          ...state,
          values: {
            ...state.values,
            [sectionId]: newArray,
          },
          dirty: action.skipDirty ? state.dirty : true,
        };
      }

      // Regular field update
      if (areFormFieldValuesEqual(state.values[action.fieldName], action.value)) {
        return state;
      }

      logFormReducerDebug(
        `[FormReducer] Updating regular field: ${formatFormFieldLog(action.fieldName, action.value)}`,
      );

      return {
        ...state,
        values: { ...state.values, [action.fieldName]: action.value },
        dirty: action.skipDirty ? state.dirty : true,
      };
    }

    case 'MARK_DIRTY':
      return withFormDirtyFlag(state);

    case 'SET_ERROR':
      return {
        ...state,
        errors: { ...state.errors, [action.fieldName]: action.error },
      };

    case 'SET_TOUCHED':
      return {
        ...state,
        touched: { ...state.touched, [action.fieldName]: action.touched },
      };

    case 'SET_SUBMITTING':
      return {
        ...state,
        isSubmitting: action.isSubmitting,
      };

    case 'RESET':
      // Dispatch custom event to trigger formula refresh in dialogs
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('form-reset', {
          detail: { schemaId: action.schema?.id }
        }));
      }
      {
        const profileIds =
          Array.isArray(action.contentTypeDefaultProfileIds) &&
          action.contentTypeDefaultProfileIds.length > 0
            ? action.contentTypeDefaultProfileIds
            : action.activeContentTypeId != null && String(action.activeContentTypeId).trim() !== ''
              ? [String(action.activeContentTypeId).trim()]
              : null;
        return {
          values: ensureRepeatingItemIds(
            action.initialValues,
            action.schema,
            action.referenceEntityData,
            profileIds,
          ),
        errors: {},
        touched: {},
        dirty: false,
        isValid: true,
        isSubmitting: false,
      };
      }

    case 'VALIDATE_FIELD': {
      const fields = Array.isArray(action.schema?.fields) ? action.schema.fields : [];
      // Handle nested paths for repeating sections (e.g., "contacts[0].name")
      const match = action.fieldName.match(/^(.+)\[(\d+)\]\.(.+)$/);

      let field;
      let fieldValue;
      let fieldFormValues: Record<string, unknown> = state.values;

      if (match) {
        // This is a repeating section field
        const [, sectionId, itemIndex, fieldName] = match;
        const index = parseInt(itemIndex);
        field = fields.find(f => f.sectionId === sectionId && f.name === fieldName);
        fieldFormValues = state.values[sectionId]?.[index] ?? {};
        fieldValue = fieldFormValues[fieldName];
      } else {
        // Regular field
        field = fields.find(f => f.name === action.fieldName);
        fieldValue = state.values[action.fieldName];
      }

      if (!field) return state;

      if (field.inactive === true) {
        return {
          ...state,
          errors: { ...state.errors, [action.fieldName]: '' },
        };
      }

      const ctUi = action.contentTypeFieldUi?.[field.name];
      if (ctUi?.hidden) {
        return {
          ...state,
          errors: { ...state.errors, [action.fieldName]: '' },
        };
      }

      const isRequired = getEffectiveRequiredForFieldValidation(field, action.contentTypeFieldUi);
      const validationRules = resolveValidationRulesForField(field, { required: isRequired });
      if (!hasActiveFieldValidationRules(field, { required: isRequired, rules: validationRules })) {
        return {
          ...state,
          errors: { ...state.errors, [action.fieldName]: '' },
        };
      }

      const result = validateSchemaFieldValue(field, fieldValue, fieldFormValues, validationRules, {
        formSchema: action.schema,
      });
      return {
        ...state,
        errors: {
          ...state.errors,
          [action.fieldName]: result.isValid ? '' : result.error || 'Invalid value',
        },
      };
    }

    case 'VALIDATE_FORM': {
      const newErrors: FormErrors = {};
      let isValid = true;
      const fields = Array.isArray(action.schema?.fields) ? action.schema.fields : [];

      fields.forEach(field => {
        if (field.inactive === true) {
          return;
        }
        const ctUi = action.contentTypeFieldUi?.[field.name];
        if (ctUi?.hidden) {
          return;
        }
        const isRequired = getEffectiveRequiredForFieldValidation(field, action.contentTypeFieldUi);
        const validationRules = resolveValidationRulesForField(field, { required: isRequired });
        if (!hasActiveFieldValidationRules(field, { required: isRequired, rules: validationRules })) {
          return;
        }
        const result = validateSchemaFieldValue(
          field,
          state.values[field.name],
          state.values,
          validationRules,
          { formSchema: action.schema },
        );
        if (!result.isValid) {
          newErrors[field.name] = result.error || 'Invalid value';
          isValid = false;
        }
      });

      return {
        ...state,
        errors: newErrors,
        isValid,
      };
    }

    case 'ADD_REPEATING_ITEM': {
      const currentArray = state.values[action.sectionId] || [];
      // Add a unique ID to help React track items properly
      const itemWithId = {
        ...action.defaultValue,
        id: ulid()
      };
      return {
        ...state,
        values: {
          ...state.values,
          [action.sectionId]: [...currentArray, itemWithId],
        },
        dirty: true,
      };
    }

    case 'REMOVE_REPEATING_ITEM': {
      const currentArray = state.values[action.sectionId] || [];
      const newArray = currentArray.filter((_: any, index: number) => index !== action.index);
      return {
        ...state,
        values: {
          ...state.values,
          [action.sectionId]: newArray,
        },
        dirty: true,
      };
    }

    case 'UPDATE_ENTITY_AFTER_SAVE': {
      // Update entity data (especially ID) after save without marking as dirty
      // This allows the form to update when saved as incomplete
      return {
        ...state,
        values: {
          ...state.values,
          ...action.entityData,
        },
        dirty: false,
      };
    }

    case 'MARK_CLEAN':
      return {
        ...state,
        dirty: false,
      };

    default:
      return state;
  }
};

export const SchemaFormWrapper: React.FC<FormWrapperProps> = ({
  schema,
  onSubmit,
  onReset,
  onCancel,
  onFieldChange,
  onValuesChange,
  initialValues = {},
  referenceEntityData,
  parentFormSchema,
  validationMode = 'onSubmit',
  disabled = false,
  className,
  children,
  onMount,
  onFormStateChange,
  hideActions = false,
  submitDisabledReason = null,
  showReset = false,
  showCancel = false,
  error,
  message,
  errorStatusCode,
  onErrorDismiss,
  hideCollapseExpandButtons = false,
  forceExpandedSections = false,
  hideGoToTopButton = false,
  discussionConfig,
  annotationMode,
  onElementClick,
  annotatedFields,
  activeContentTypeId = null,
  suppressContentTypeRules = false,
  contentTypeEditorChrome,
  skipWizardStepValidation = false,
  formLeadingToolbar,
  formBeforeSections,
  highlightedFieldNames,
  autoSwitchContentTypeByBusinessRules,
  mergeFlowActivityWithBusinessRules = false,
  contentTypeMergedPreviewMaps = null,
  contentTypeMergedPreviewRulesForChrome = null,
  suppressContentTypeExplicitRuleChrome = false,
  enableRuntimeBusinessRuleSimulator = false,
  entityRowMenuHandlers,
  contentTypeDefaultProfileIdsOverride,
  processFlowActingAsUserId,
  processFlowPreferredHumanTaskId,
  processFlowForceCanSend = false,
  onProcessFlowSent,
  ...props
}) => {
  const queryClient = useQueryClient();
  const [resolvedContentTypes, setResolvedContentTypes] = useState<FormSchema['contentTypes'] | null>(
    null,
  );
  /** Block form paint until relation-backed content types are resolved (avoids flash of unmasked fields). */
  const [contentTypesLoadState, setContentTypesLoadState] = useState<'loading' | 'ready'>('loading');
  const [contentTypeDefaultsApplied, setContentTypeDefaultsApplied] = useState(false);
  const appliedContentTypeProfileKeyRef = useRef<string | null>(null);

  // Content-type editor preview passes live in-memory profiles via schema.contentTypes.
  // Prefer those over relation fetch so Reset/Apply chrome updates immediately.
  const preferEmbeddedContentTypes = Boolean(contentTypeEditorChrome);

  // Normalize schema so sections/fields are always arrays (never null) - prevents "Cannot read properties of null (reading 'length')"
  const safeSchema = useMemo((): FormSchema => {
    if (!schema || typeof schema !== 'object') {
      return {
        id: 'unknown',
        name: 'Item',
        title: 'Items',
        singular_name: 'Item',
        plural_name: 'Items',
        sections: [],
        fields: [],
        detailPageMetadata: { sections: [], componentRenderers: [], tableRenderers: [], quickActions: [] },
      } as FormSchema;
    }
    const sections = Array.isArray(schema.sections) ? schema.sections : [];
    const fields = Array.isArray(schema.fields) ? schema.fields : [];
    const dpm = schema.detailPageMetadata;
    const detailPageMetadata = dpm != null
      ? {
          ...dpm,
          sections: Array.isArray(dpm.sections) ? dpm.sections : [],
          componentRenderers: Array.isArray(dpm.componentRenderers) ? dpm.componentRenderers : [],
          tableRenderers: Array.isArray(dpm.tableRenderers) ? dpm.tableRenderers : [],
          quickActions: Array.isArray(dpm.quickActions) ? dpm.quickActions : [],
        }
      : { sections: [] as any[], componentRenderers: [] as any[], tableRenderers: [] as any[], quickActions: [] as any[] };
    const wizards = schema.wizards != null ? (Array.isArray(schema.wizards) ? schema.wizards : []) : undefined;
    const embeddedContentTypes = Array.isArray(schema.contentTypes) ? schema.contentTypes : undefined;
    return {
      ...schema,
      contentTypes: preferEmbeddedContentTypes
        ? embeddedContentTypes
        : (resolvedContentTypes ?? embeddedContentTypes),
      sections,
      fields,
      ...(wizards !== undefined ? { wizards } : {}),
      detailPageMetadata,
    } as FormSchema;
  }, [schema, resolvedContentTypes, preferEmbeddedContentTypes]);

  /** Sections visible at runtime (schema builder hides inactive; form must match). */
  const activeFormSections = useMemo(
    () =>
      safeSchema.sections.filter((section) => {
        if (section.inactive === true) return false;
        // Sticky/todo parent linkage lives in sticky UI — keep out of the task form.
        if (
          String(safeSchema.id || '').trim() === TASKS_SCHEMA_ID &&
          section.id === TASK_FLOW_CONTEXT_SECTION_ID
        ) {
          return false;
        }
        return true;
      }),
    [safeSchema.id, safeSchema.sections],
  );

  useEffect(() => {
    const sid = String(schema?.id || '').trim();
    const embedded = Array.isArray(schema?.contentTypes) ? schema.contentTypes : [];

    // Schema-builder content-type preview: keep live edits; do not re-fetch and overwrite rules.
    if (preferEmbeddedContentTypes) {
      setResolvedContentTypes(null);
      setContentTypesLoadState('ready');
      setContentTypeDefaultsApplied(false);
      appliedContentTypeProfileKeyRef.current = null;
      return;
    }

    if (!sid) {
      setResolvedContentTypes(null);
      setContentTypesLoadState('ready');
      return;
    }
    // Prefer relation-backed content types (includes isDefault / rules) over a stale
    // page-schema embed so Add New applies the current default profile.
    // Do not paint the form until this settles — otherwise restricted fields flash briefly.
    setContentTypesLoadState('loading');
    setContentTypeDefaultsApplied(false);
    appliedContentTypeProfileKeyRef.current = null;
    let cancelled = false;
    void fetchContentTypesForSchema(sid)
      .then((rows) => {
        if (cancelled) return;
        if (Array.isArray(rows) && rows.length > 0) {
          setResolvedContentTypes(rows);
        } else {
          setResolvedContentTypes(embedded.length > 0 ? embedded : null);
        }
        setContentTypesLoadState('ready');
      })
      .catch(() => {
        if (cancelled) return;
        setResolvedContentTypes(embedded.length > 0 ? embedded : null);
        setContentTypesLoadState('ready');
      });
    return () => {
      cancelled = true;
    };
  }, [schema?.id, schema?.contentTypes, preferEmbeddedContentTypes]);

  const bypassContentTypeReadyGate = useMemo(
    () =>
      Boolean(
        contentTypeEditorChrome ||
          contentTypeMergedPreviewMaps != null ||
          (Array.isArray(contentTypeDefaultProfileIdsOverride) &&
            contentTypeDefaultProfileIdsOverride.length > 0),
      ),
    [contentTypeEditorChrome, contentTypeMergedPreviewMaps, contentTypeDefaultProfileIdsOverride],
  );

  const schemaHasGatedContentTypes = useMemo(
    () =>
      !suppressContentTypeRules &&
      schemaHasRuleGatedContentTypes(safeSchema) &&
      autoSwitchContentTypeByBusinessRules !== false,
    [suppressContentTypeRules, safeSchema, autoSwitchContentTypeByBusinessRules],
  );

  const hasExplicitActiveContentType = useMemo(
    () =>
      !suppressContentTypeRules &&
      activeContentTypeId != null &&
      String(activeContentTypeId).trim() !== '',
    [suppressContentTypeRules, activeContentTypeId],
  );

  const mergeFlowWithBusinessRules = useMemo(
    () => Boolean(mergeFlowActivityWithBusinessRules && hasExplicitActiveContentType),
    [mergeFlowActivityWithBusinessRules, hasExplicitActiveContentType],
  );

  const mergeFlowViewerUserId = useUserStore((s) => s.user?.id);
  /** Roles for CT merge: effective subject (view-as / delegated) plus logged-in actor. */
  const mergeFlowEffectiveUserId =
    processFlowActingAsUserId?.trim() || mergeFlowViewerUserId?.trim() || null;
  const { roleIds: mergeFlowViewerRoleIds, ready: mergeFlowViewerRolesReady } = useUserRoleIds(
    [mergeFlowEffectiveUserId, mergeFlowViewerUserId],
    mergeFlowWithBusinessRules,
  );

  const schemaLoadsBusinessRules = useMemo(
    () =>
      !suppressContentTypeRules &&
      schemaHasRuleGatedContentTypes(safeSchema) &&
      (autoSwitchContentTypeByBusinessRules !== false || mergeFlowWithBusinessRules),
    [suppressContentTypeRules, safeSchema, autoSwitchContentTypeByBusinessRules, mergeFlowWithBusinessRules],
  );

  const [businessRulesById, setBusinessRulesById] = useState<Map<string, BusinessRule>>(() => new Map());
  const [businessRulesLoadState, setBusinessRulesLoadState] = useState<'idle' | 'loading' | 'ready' | 'skipped'>('idle');

  useEffect(() => {
    if (!schemaLoadsBusinessRules || (hasExplicitActiveContentType && !mergeFlowWithBusinessRules)) {
      setBusinessRulesById((prev) => (prev.size === 0 ? prev : new Map()));
      setBusinessRulesLoadState((prev) => (prev === 'skipped' ? prev : 'skipped'));
      return;
    }

    let cancelled = false;
    setBusinessRulesLoadState('loading');

    void loadBusinessRulesMapForSchema(safeSchema.id)
      .then((m) => {
        if (cancelled) return;
        setBusinessRulesById(m);
        setBusinessRulesLoadState('ready');
      })
      .catch(() => {
        if (!cancelled) {
          setBusinessRulesById(new Map());
          setBusinessRulesLoadState('ready');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [schemaLoadsBusinessRules, hasExplicitActiveContentType, mergeFlowWithBusinessRules, safeSchema.id]);

  /** True only when CT profiles (and BR map when needed) are resolved — form must not paint before this. */
  const contentTypeProfileReady = useMemo(() => {
    if (bypassContentTypeReadyGate) return true;
    if (contentTypesLoadState !== 'ready') return false;
    if (
      schemaHasGatedContentTypes &&
      !hasExplicitActiveContentType &&
      businessRulesLoadState !== 'ready' &&
      businessRulesLoadState !== 'skipped'
    ) {
      return false;
    }
    return true;
  }, [
    bypassContentTypeReadyGate,
    contentTypesLoadState,
    schemaHasGatedContentTypes,
    hasExplicitActiveContentType,
    businessRulesLoadState,
  ]);

  const contentTypeDefaultProfileIdsOverrideKey = useMemo(() => {
    if (!Array.isArray(contentTypeDefaultProfileIdsOverride)) return null;
    const joined = contentTypeDefaultProfileIdsOverride.map((id) => String(id || '').trim()).filter(Boolean).join('|');
    return joined.length > 0 ? joined : null;
  }, [contentTypeDefaultProfileIdsOverride]);

  const orderedCtIdsForFieldDefaults = useMemo(() => {
    if (contentTypeDefaultProfileIdsOverrideKey !== null) {
      return contentTypeDefaultProfileIdsOverrideKey.split('|').filter(Boolean);
    }
    return resolveOrderedContentTypeIdsForFieldDefaults({
      schema: safeSchema,
      formValues: (initialValues ?? {}) as Record<string, unknown>,
      rulesById: businessRulesById,
      autoSwitchContentTypeByBusinessRules: autoSwitchContentTypeByBusinessRules !== false,
      activeContentTypeId,
      businessRulesReady:
        hasExplicitActiveContentType ||
        businessRulesLoadState === 'ready' ||
        businessRulesLoadState === 'skipped',
    });
  }, [
    contentTypeDefaultProfileIdsOverrideKey,
    safeSchema,
    initialValues,
    businessRulesById,
    businessRulesLoadState,
    hasExplicitActiveContentType,
    activeContentTypeId,
    autoSwitchContentTypeByBusinessRules,
  ]);

  const rawBusinessRuleWatchTokens = useMemo(() => {
    const raw = new Set<string>();
    if (!schemaLoadsBusinessRules || (hasExplicitActiveContentType && !mergeFlowWithBusinessRules)) return raw;
    const list = safeSchema.contentTypes ?? [];
    for (const ct of list) {
      for (const rid of ct.businessRuleIds ?? []) {
        const r = businessRulesById.get(String(rid).trim());
        if (r) {
          extractFieldsFromRule(r).forEach((f) => raw.add(f));
        }
      }
    }
    return raw;
  }, [schemaLoadsBusinessRules, hasExplicitActiveContentType, mergeFlowWithBusinessRules, safeSchema, businessRulesById]);

  const watchedFieldSet = useMemo(
    () => resolveBusinessRuleWatchTokensToFormFieldNames(safeSchema, rawBusinessRuleWatchTokens),
    [safeSchema, rawBusinessRuleWatchTokens],
  );

  const unwatchedBrTokensWarnedRef = useRef(false);
  useEffect(() => {
    if (!schemaHasGatedContentTypes || hasExplicitActiveContentType) return;
    if (businessRulesLoadState !== 'ready') return;
    if (rawBusinessRuleWatchTokens.size === 0 || watchedFieldSet.size > 0) return;
    if (unwatchedBrTokensWarnedRef.current) return;
    unwatchedBrTokensWarnedRef.current = true;
    if (isNextPublicDebugFormModalEnabled()) {
      loggingCustom(
        LogType.CLIENT_LOG,
        'warn',
        `[SchemaFormWrapper] Business rules reference ${rawBusinessRuleWatchTokens.size} watch token(s) that did not map to form field names — merged BR preview will not react to field edits.`,
      );
    }
  }, [
    schemaHasGatedContentTypes,
    hasExplicitActiveContentType,
    businessRulesLoadState,
    rawBusinessRuleWatchTokens.size,
    watchedFieldSet.size,
  ]);

  const [runtimeBrSimulatorOpen, setRuntimeBrSimulatorOpen] = useState(false);
  const [runtimeBrMenuPopoverOpen, setRuntimeBrMenuPopoverOpen] = useState(false);
  const [runtimeSimulatorRulesById, setRuntimeSimulatorRulesById] = useState<Map<string, BusinessRule>>(() => new Map());
  const [runtimeSimulatorRulesListIds, setRuntimeSimulatorRulesListIds] = useState<string[]>([]);
  const [runtimeSimulatorRuleLabels, setRuntimeSimulatorRuleLabels] = useState<Record<string, string>>({});
  const [runtimeSimulatorRulesLoadState, setRuntimeSimulatorRulesLoadState] = useState<'idle' | 'loading' | 'ready'>(
    'idle',
  );

  const showRuntimeBusinessRuleSimulatorMenu = useMemo(
    () =>
      Boolean(enableRuntimeBusinessRuleSimulator) &&
      !hideActions &&
      Array.isArray(safeSchema.contentTypes) &&
      safeSchema.contentTypes.length > 0 &&
      String(safeSchema.id || '').trim() !== '' &&
      safeSchema.id !== 'unknown',
    [enableRuntimeBusinessRuleSimulator, hideActions, safeSchema.contentTypes, safeSchema.id],
  );

  useEffect(() => {
    if (!showRuntimeBusinessRuleSimulatorMenu) {
      setRuntimeSimulatorRulesById(new Map());
      setRuntimeSimulatorRulesListIds([]);
      setRuntimeSimulatorRuleLabels({});
      setRuntimeSimulatorRulesLoadState('idle');
      return;
    }
    const sid = String(safeSchema.id || '').trim();
    let cancelled = false;
    setRuntimeSimulatorRulesLoadState('loading');
    void loadBusinessRulesMapForSchema(sid).then((m) => {
      if (cancelled) return;
      setRuntimeSimulatorRulesById(m);
      setRuntimeSimulatorRulesListIds([...m.keys()].sort());
      const lab: Record<string, string> = {};
      m.forEach((rule, id) => {
        lab[id] = typeof rule.name === 'string' && rule.name.trim() ? rule.name.trim() : id;
      });
      setRuntimeSimulatorRuleLabels(lab);
      setRuntimeSimulatorRulesLoadState('ready');
    });
    return () => {
      cancelled = true;
    };
  }, [showRuntimeBusinessRuleSimulatorMenu, safeSchema.id]);

  // useEffect (not useLayoutEffect): diagnostic only; avoids extra work during layout / reflow-sensitive phases.
  // You may still see two lines in dev: React Strict Mode double-mount + React DevTools (installHook) mirroring console.
  useEffect(() => {
    componentRenderDevLog(
      `[SchemaFormWrapper] mounted schemaId=${safeSchema.id} fields=${safeSchema.fields?.length ?? 0}`
    );
  }, [safeSchema.id]);

  // Preload all target schemas used by this form (relation-based repeating sections and picker fields)
  useEffect(() => {
    const sections = Array.isArray(safeSchema.sections) ? safeSchema.sections : [];
    const fields = Array.isArray(safeSchema.fields) ? safeSchema.fields : [];

    const targetSchemaIds = new Set<string>();

    // Repeating sections with relation-based targetSchema
    sections.forEach((section) => {
      const ts = section.repeatingConfig?.targetSchema;
      if (section.isRepeatingSection && ts && typeof ts === 'string' && ts.trim() !== '') {
        targetSchemaIds.add(ts.trim());
      }
    });

    // Fields that reference other schemas (picker / popup-picker / graph sidebar or explicit targetSchema on config)
    fields.forEach((field) => {
      const componentType = (field as any).component;
      const ts = (field as any).targetSchema || (field as any).target_schema || (field as any)['target-schema'];
      if (typeof ts === 'string' && ts.trim() !== '') {
        if (
          componentType === 'picker' ||
          componentType === 'popup-picker' ||
          componentType === 'graph' ||
          componentType === 'opc-designer' ||
          componentType === 'template-designer'
        ) {
          targetSchemaIds.add(ts.trim());
        }
      }
    });

    const ids = Array.from(targetSchemaIds).filter((id) => id && id !== safeSchema.id);
    if (ids.length === 0) {
      return;
    }

    getSchemasWithClientCache(ids)
      .then((schemas) => {
        if (!queryClient || !schemas?.length) return;
        schemas.forEach((s) => {
          if (s?.id) {
            void cacheSchemaClientSide(s, { queryClient, persist: false });
          }
        });
      })
      .catch((err) => {
        loggingCustom(
          LogType.CLIENT_LOG,
          'warn',
          `[SchemaFormWrapper] Failed to preload target schemas: ${err instanceof Error ? err.message : String(err)}`
        );
      });
  }, [safeSchema, queryClient]);

  const highlightedFieldRuleMap = useMemo(() => {
    if (!Array.isArray(highlightedFieldNames) || highlightedFieldNames.length === 0) {
      return undefined;
    }

    const out: Record<string, boolean> = {};
    highlightedFieldNames.forEach((fieldName) => {
      const normalized = String(fieldName || '').trim();
      if (normalized) {
        out[normalized] = true;
      }
    });
    return Object.keys(out).length > 0 ? out : undefined;
  }, [highlightedFieldNames]);

  const language = useLanguageStore((s) => s.language) ?? 'en';
  const defaultLang = getDefaultLanguage();
  const t = useCallback((key: string, fallback: string) => getT(key, language, defaultLang) || fallback, [language, defaultLang]);
  const translatedSingularName = getSchemaTranslatedSingularName(schema, language, getSingularName(schema));

  const mergedInitialValues = useMemo(
    () =>
      mergeInitialValuesWithDefaults(
        initialValues ?? {},
        safeSchema,
        referenceEntityData,
        orderedCtIdsForFieldDefaults,
      ),
    [initialValues, safeSchema, referenceEntityData, orderedCtIdsForFieldDefaults],
  );

  // Ref for error alert to scroll to on 400 errors
  const errorAlertRef = useRef<HTMLDivElement>(null);
  const lastErrorStatusCodeRef = useRef<number | undefined>(undefined);

  const [state, dispatch] = useReducer(formReducer, {
    values: ensureRepeatingItemIds(mergedInitialValues, safeSchema, referenceEntityData, orderedCtIdsForFieldDefaults),
    errors: {},
    touched: {},
    dirty: false,
    isValid: true,
    isSubmitting: false,
  });

  const formErrorsRef = useLatestRef(state.errors);
  const onFieldChangeRef = useLatestRef(onFieldChange);
  const onErrorDismissRef = useLatestRef(onErrorDismiss);
  const formBannerErrorRef = useLatestRef(error);

  const valuesForCtHydrateRef = useLatestRef(state.values);
  const prevContentTypeDefaultProfileOverrideKeyRef = useRef<string | null>(null);

  const runtimeSimulatorMergedActiveIds = useMemo(() => {
    if (!showRuntimeBusinessRuleSimulatorMenu || runtimeSimulatorRulesLoadState !== 'ready') {
      return [] as string[];
    }
    return buildMergedBusinessRuleContentTypePreview(
      safeSchema,
      (state.values ?? {}) as Record<string, unknown>,
      runtimeSimulatorRulesById,
    ).activeContentTypeIds;
  }, [showRuntimeBusinessRuleSimulatorMenu, runtimeSimulatorRulesLoadState, safeSchema, state.values, runtimeSimulatorRulesById]);

  const watchedValuesSerialized = useMemo(
    () =>
      serializeWatchedFormValues(watchedFieldSet, (state.values ?? {}) as Record<string, unknown>, {
        schemaHasGatedContentTypes,
        hasExplicitActiveContentType,
        businessRulesReady: businessRulesLoadState === 'ready',
        // Flow-driven inbox/Send forms keep an explicit activity CT but still merge BR profiles.
        forceWatchSerialization: mergeFlowWithBusinessRules,
      }),
    [
      schemaHasGatedContentTypes,
      hasExplicitActiveContentType,
      watchedFieldSet,
      state.values,
      businessRulesLoadState,
      mergeFlowWithBusinessRules,
    ],
  );

  /** All satisfied rule-gated profiles merged (hidden > read-only > editable+required > editable per object). */
  const runtimeBusinessRuleMergedPreview = useMemo(() => {
    if (mergeFlowWithBusinessRules) return null;
    if (!schemaHasGatedContentTypes || hasExplicitActiveContentType || businessRulesLoadState !== 'ready') {
      return null;
    }
    if (watchedFieldSet.size === 0) {
      return null;
    }
    return buildMergedBusinessRuleContentTypePreview(
      safeSchema,
      (state.values ?? {}) as Record<string, unknown>,
      businessRulesById,
    );
  }, [
    mergeFlowWithBusinessRules,
    schemaHasGatedContentTypes,
    hasExplicitActiveContentType,
    businessRulesLoadState,
    safeSchema,
    watchedValuesSerialized,
    watchedFieldSet,
    businessRulesById,
  ]);

  const flowActivityBusinessRuleMergedPreview = useMemo(() => {
    if (!mergeFlowWithBusinessRules || businessRulesLoadState !== 'ready') return null;
    const flowCtId = String(activeContentTypeId || '').trim();
    if (!flowCtId) return null;
    // Recompute only when BR-watched values (or roles/CT) change — not on every keystroke.
    // Omit `state.values` from deps (use watchedValuesSerialized) so contentTypeFieldUi does not
    // thrash and remount/reset sibling pickers in task-inbox Send (flow-driven merge) forms.
    return buildFlowActivityWithUsersAndBusinessRulesMergedPreview(
      safeSchema,
      (state.values ?? {}) as Record<string, unknown>,
      businessRulesById,
      flowCtId,
      mergeFlowViewerRolesReady ? mergeFlowViewerRoleIds : null,
    );
  }, [
    mergeFlowWithBusinessRules,
    businessRulesLoadState,
    safeSchema,
    watchedValuesSerialized,
    businessRulesById,
    activeContentTypeId,
    mergeFlowViewerRolesReady,
    mergeFlowViewerRoleIds,
  ]);

  /**
   * Profile ids used to patch content-type field defaults as values change (list modals, entity forms).
   * Matches simulate: parent override > explicit single profile > merged BR-satisfied profiles > bootstrap order.
   * Stabilized by joined key so identical id sets keep referential equality across flow-merge recomputes.
   */
  const activeContentTypeIdsForDefaultHydrationKey = useMemo(() => {
    if (suppressContentTypeRules) return '';
    if (Array.isArray(contentTypeDefaultProfileIdsOverride)) {
      return contentTypeDefaultProfileIdsOverride.map((id) => String(id || '').trim()).filter(Boolean).join('|');
    }
    if (hasExplicitActiveContentType) {
      const id = String(activeContentTypeId || '').trim();
      if (flowActivityBusinessRuleMergedPreview?.activeContentTypeIds?.length) {
        return flowActivityBusinessRuleMergedPreview.activeContentTypeIds
          .map((x) => String(x || '').trim())
          .filter(Boolean)
          .join('|');
      }
      return id;
    }
    if (
      schemaHasGatedContentTypes &&
      autoSwitchContentTypeByBusinessRules !== false &&
      businessRulesLoadState === 'ready' &&
      runtimeBusinessRuleMergedPreview?.activeContentTypeIds?.length
    ) {
      return runtimeBusinessRuleMergedPreview.activeContentTypeIds
        .map((x) => String(x || '').trim())
        .filter(Boolean)
        .join('|');
    }
    return orderedCtIdsForFieldDefaults.map((x) => String(x || '').trim()).filter(Boolean).join('|');
  }, [
    suppressContentTypeRules,
    contentTypeDefaultProfileIdsOverride,
    hasExplicitActiveContentType,
    activeContentTypeId,
    schemaHasGatedContentTypes,
    autoSwitchContentTypeByBusinessRules,
    businessRulesLoadState,
    runtimeBusinessRuleMergedPreview,
    flowActivityBusinessRuleMergedPreview,
    orderedCtIdsForFieldDefaults,
  ]);

  const activeContentTypeIdsForDefaultHydration = useMemo(
    () => activeContentTypeIdsForDefaultHydrationKey.split('|').filter(Boolean),
    [activeContentTypeIdsForDefaultHydrationKey],
  );

  /**
   * When satisfied profiles change (simulate override or live BR merge on list add/edit), patch empty
   * fields from merged CT defaults without marking dirty — same behavior as SchemaContentTypeSimulateModal.
   * Never write empty defaults into state (empty arrays would later sync-delete HAS_FIELD_VALUE edges).
   */
  useEffect(() => {
    const ids = activeContentTypeIdsForDefaultHydration;
    const key = activeContentTypeIdsForDefaultHydrationKey;
    if (prevContentTypeDefaultProfileOverrideKeyRef.current === key) return;
    prevContentTypeDefaultProfileOverrideKeyRef.current = key;

    const layer = buildMergedInitialValuesFromContentTypeFieldDefaults(safeSchema, ids);
    const cur = valuesForCtHydrateRef.current;
    for (const [fieldName, value] of Object.entries(layer)) {
      if (!isEmptyForContentTypeDefaultOverlay(cur[fieldName])) continue;
      if (isEmptyForContentTypeDefaultOverlay(value)) continue;
      dispatch({ type: 'SET_VALUE', fieldName, value, skipDirty: true });
    }
  }, [activeContentTypeIdsForDefaultHydration, activeContentTypeIdsForDefaultHydrationKey, safeSchema]);

  const effectiveActiveContentTypeId = useMemo(() => {
    if (suppressContentTypeRules) return null;
    if (hasExplicitActiveContentType) return activeContentTypeId as string;
    const defaultId = getDefaultContentTypeId(safeSchema.contentTypes);
    // Ungated profiles (no business-rule links): still apply the schema default
    // content type so Add New / edit forms get field defaults, hide/readonly, etc.
    if (!schemaHasGatedContentTypes) return defaultId;
    // While BR map loads, use the default profile so create forms are not blank.
    if (businessRulesLoadState !== 'ready') return defaultId;
    const merged = runtimeBusinessRuleMergedPreview;
    if (merged?.activeContentTypeIds?.length) {
      return merged.activeContentTypeIds[0] as string;
    }
    return defaultId;
  }, [
    suppressContentTypeRules,
    hasExplicitActiveContentType,
    activeContentTypeId,
    schemaHasGatedContentTypes,
    businessRulesLoadState,
    safeSchema.contentTypes,
    runtimeBusinessRuleMergedPreview,
  ]);

  const contentTypeFieldUiCandidate = useMemo(() => {
    if (suppressContentTypeRules) return undefined;
    if (contentTypeMergedPreviewMaps?.fieldUi != null) {
      return contentTypeMergedPreviewMaps.fieldUi;
    }
    if (flowActivityBusinessRuleMergedPreview != null) {
      return flowActivityBusinessRuleMergedPreview.fieldUi;
    }
    if (runtimeBusinessRuleMergedPreview != null) {
      return runtimeBusinessRuleMergedPreview.fieldUi;
    }
    return buildContentTypeFieldUiMap(safeSchema, effectiveActiveContentTypeId);
  }, [
    suppressContentTypeRules,
    contentTypeMergedPreviewMaps?.fieldUi,
    flowActivityBusinessRuleMergedPreview,
    runtimeBusinessRuleMergedPreview,
    safeSchema,
    effectiveActiveContentTypeId,
  ]);

  // Keep referential equality when merge preview rebuilds with identical field UI
  // (section memo + setValue identity both key off this reference).
  const contentTypeFieldUiKey = useMemo(
    () => JSON.stringify(contentTypeFieldUiCandidate ?? null),
    [contentTypeFieldUiCandidate],
  );
  const contentTypeFieldUi = useMemo(
    () => contentTypeFieldUiCandidate,
    // Intentional: invalidate only when the semantic UI map changes, not on every merge rebuild.
     
    [contentTypeFieldUiKey],
  );

  const systemSectionFieldNames = useMemo(
    () =>
      getSystemSectionFieldNamesShownInForm(
        safeSchema,
        state.values,
        effectiveActiveContentTypeId,
      ),
    [safeSchema, state.values, effectiveActiveContentTypeId],
  );

  const contentTypeSectionHiddenMap = useMemo(() => {
    if (suppressContentTypeRules) return undefined;
    if (contentTypeMergedPreviewMaps?.sectionHidden != null) {
      return contentTypeMergedPreviewMaps.sectionHidden;
    }
    if (flowActivityBusinessRuleMergedPreview?.sectionHidden) {
      return flowActivityBusinessRuleMergedPreview.sectionHidden;
    }
    if (runtimeBusinessRuleMergedPreview?.sectionHidden) {
      return runtimeBusinessRuleMergedPreview.sectionHidden;
    }
    if (!effectiveActiveContentTypeId) return undefined;
    const rules = getRulesForContentType(safeSchema, effectiveActiveContentTypeId);
    const out: Record<string, boolean> = {};
    for (const section of safeSchema.sections) {
      const wizardId = getEffectiveWizardIdForSection(safeSchema, section);
      out[section.id] = isSectionHiddenByContentType({ rules, section, wizardId });
    }
    return out;
  }, [
    suppressContentTypeRules,
    contentTypeMergedPreviewMaps?.sectionHidden,
    flowActivityBusinessRuleMergedPreview?.sectionHidden,
    runtimeBusinessRuleMergedPreview?.sectionHidden,
    safeSchema,
    effectiveActiveContentTypeId,
  ]);

  const contentTypeExplicitRuleFlags = useMemo(() => {
    if (suppressContentTypeRules || suppressContentTypeExplicitRuleChrome) return undefined;
    if (contentTypeMergedPreviewRulesForChrome != null && contentTypeMergedPreviewMaps?.fieldUi != null) {
      return buildContentTypeExplicitRuleFlagsFromRules(safeSchema, contentTypeMergedPreviewRulesForChrome);
    }
    if (flowActivityBusinessRuleMergedPreview?.mergedRules?.length) {
      return buildContentTypeExplicitRuleFlagsFromRules(safeSchema, flowActivityBusinessRuleMergedPreview.mergedRules);
    }
    if (runtimeBusinessRuleMergedPreview?.mergedRules?.length) {
      return buildContentTypeExplicitRuleFlagsFromRules(safeSchema, runtimeBusinessRuleMergedPreview.mergedRules);
    }
    return buildContentTypeExplicitRuleFlags(safeSchema, effectiveActiveContentTypeId);
  }, [
    suppressContentTypeRules,
    suppressContentTypeExplicitRuleChrome,
    safeSchema,
    effectiveActiveContentTypeId,
    contentTypeMergedPreviewMaps?.fieldUi,
    contentTypeMergedPreviewRulesForChrome,
    flowActivityBusinessRuleMergedPreview?.mergedRules,
    runtimeBusinessRuleMergedPreview?.mergedRules,
  ]);

  const rulesForContentTypeChromePreview = useMemo(() => {
    if (!contentTypeEditorChrome) return null;
    if (contentTypeMergedPreviewRulesForChrome != null && contentTypeMergedPreviewMaps?.fieldUi != null) {
      return contentTypeMergedPreviewRulesForChrome;
    }
    if (flowActivityBusinessRuleMergedPreview?.mergedRules?.length) {
      return flowActivityBusinessRuleMergedPreview.mergedRules;
    }
    if (runtimeBusinessRuleMergedPreview?.mergedRules?.length) {
      return runtimeBusinessRuleMergedPreview.mergedRules;
    }
    if (!effectiveActiveContentTypeId) return null;
    return getRulesForContentType(safeSchema, effectiveActiveContentTypeId);
  }, [
    contentTypeEditorChrome,
    contentTypeMergedPreviewRulesForChrome,
    contentTypeMergedPreviewMaps?.fieldUi,
    flowActivityBusinessRuleMergedPreview?.mergedRules,
    runtimeBusinessRuleMergedPreview?.mergedRules,
    effectiveActiveContentTypeId,
    safeSchema,
  ]);

  const sectionContentTypeRulePreviewMap = useMemo(() => {
    const rules = rulesForContentTypeChromePreview;
    if (!rules || rules.length === 0) return undefined;
    const out: Record<string, { ruleType: ContentTypeRuleType; ruleRequired?: boolean }> = {};
    for (const sec of safeSchema.sections) {
      const r = findRule(rules, 'section', sec.id);
      if (r) {
        out[sec.id] = { ruleType: r.ruleType, ruleRequired: r.required === true };
      }
    }
    return Object.keys(out).length > 0 ? out : undefined;
  }, [rulesForContentTypeChromePreview, safeSchema.sections]);

  const [addItemErrors, setAddItemErrors] = React.useState<Record<string, FormAlertMessage | null>>({});
  const [isIncomplete, setIsIncomplete] = React.useState(false);
  // Track if form has been submitted at least once (to show incomplete message only after submit)
  const [hasSubmitted, setHasSubmitted] = React.useState(false);
  // Track which sections need items (for better error message)
  const [incompleteSections, setIncompleteSections] = React.useState<string[]>([]);

  // Pending relations (deferred until form save): selected from picker or added via FormModal.
  // Declared early so validateForm can include them in relation count.
  type PendingSectionState = {
    selectedIds: string[];
    selectedEntities: Record<string, any>;
    addedIds: string[];
    addedEntities: Record<string, any>;
  };
  const [pendingRelations, setPendingRelations] = React.useState<Record<string, PendingSectionState>>({});

  // State for AI Form Filler dialog
  const [isFormFillerOpen, setIsFormFillerOpen] = React.useState(false);
  // State for Discussions dialog
  const [isDiscussionsOpen, setIsDiscussionsOpen] = React.useState(false);
  // Audit trail is owned here (like discussions) so FormModal ellipsis always has it
  // and the dialog stacks above the form modal — parent list dialogs open underneath.
  const [isAuditTrailOpen, setIsAuditTrailOpen] = React.useState(false);

  // State to track which sections are expanded
  const [expandedSections, setExpandedSections] = React.useState<Record<string, boolean>>(() => {
    // Initialize based on section initialState prop or forceExpandedSections
    const initial: Record<string, boolean> = {};
    if (safeSchema.sections.length > 0) {
      safeSchema.sections.forEach(section => {
        // If forceExpandedSections is true, always expand; otherwise use initialState
        initial[section.id] = forceExpandedSections ? true : (section.initialState !== 'collapsed');
      });
    }
    return initial;
  });

  useEffect(() => {
    const handleExpandForErrors = (event: Event) => {
      const errorKeys = (event as CustomEvent<{ errorKeys?: string[] }>).detail?.errorKeys ?? [];
      if (errorKeys.length === 0) return;

      setExpandedSections((prev) => {
        const next = { ...prev };
        for (const key of errorKeys) {
          let sectionId = key;
          const nestedMatch = key.match(/^(.+)\[\d+\]\./);
          if (nestedMatch) {
            sectionId = nestedMatch[1];
          } else if (!safeSchema.sections.some((section) => section.id === key)) {
            const schemaField = safeSchema.fields.find((field) => field.name === key);
            if (schemaField) {
              sectionId = schemaField.sectionId;
            } else if (systemSectionFieldNames.has(key)) {
              continue;
            }
          }
          if (safeSchema.sections.some((section) => section.id === sectionId)) {
            next[sectionId] = true;
          }
        }
        return next;
      });
    };

    window.addEventListener(FORM_EXPAND_FOR_FIELD_ERRORS_EVENT, handleExpandForErrors);
    return () => {
      window.removeEventListener(FORM_EXPAND_FOR_FIELD_ERRORS_EVENT, handleExpandForErrors);
    };
  }, [safeSchema.sections, safeSchema.fields, systemSectionFieldNames]);

  // Wizard (stepper) state: when schema has wizards, track active step
  const [activeWizardIndex, setActiveWizardIndex] = React.useState(0);
  const [wizardViewMode, setWizardViewMode] = React.useState<WizardViewMode>('wizard');
  /** Keep wizard / all-in-one panels mounted after first visit so toggling view does not remount fields. */
  const [hasWizardPanelMounted, setHasWizardPanelMounted] = React.useState(
    () => wizardViewMode === 'wizard',
  );
  const [hasAllInOnePanelMounted, setHasAllInOnePanelMounted] = React.useState(
    () => wizardViewMode === 'all',
  );
  React.useEffect(() => {
    if (wizardViewMode === 'wizard') {
      setHasWizardPanelMounted(true);
    }
    if (wizardViewMode === 'all') {
      setHasAllInOnePanelMounted(true);
    }
  }, [wizardViewMode]);

  // Deep comparison to avoid unnecessary resets
  const prevInitialValuesRef = React.useRef<string>(JSON.stringify(mergedInitialValues));
  const isInitialMountRef = React.useRef<boolean>(true);
  // Fields that commit on blur (e.g. list/checklist): flush their current value into submission when submit runs
  const deferredFieldsRef = React.useRef<Map<string, () => unknown>>(new Map());
  const submitInFlightRef = React.useRef(false);
  const registerDeferredField = useCallback((fieldName: string, getValue: () => unknown) => {
    deferredFieldsRef.current.set(fieldName, getValue);
  }, []);
  const unregisterDeferredField = useCallback((fieldName: string) => {
    deferredFieldsRef.current.delete(fieldName);
  }, []);
  const markDirty = useCallback(() => {
    dispatch({ type: 'MARK_DIRTY' });
  }, []);

  /** Merge commitOnBlur list/checklist values into a copy of form values (and optionally sync into state). */
  const mergeDeferredFieldValues = useCallback(
    (base: FormData, options?: { syncToState?: boolean }): FormData => {
      if (deferredFieldsRef.current.size === 0) return base;
      const next: FormData = { ...base };
      deferredFieldsRef.current.forEach((getValue, fieldName) => {
        try {
          const value = getValue();
          next[fieldName] = value;
          if (options?.syncToState) {
            dispatch({ type: 'SET_VALUE', fieldName, value });
          }
        } catch {
          // keep base[fieldName]
        }
      });
      return next;
    },
    [dispatch],
  );

  // Update form state when initialValues change (for editing scenarios)
  // Only reset if the actual content has changed AND form is not dirty (user hasn't made changes)
  useEffect(() => {
    const currentInitialValues = JSON.stringify(mergedInitialValues);

    // On initial mount, always initialize (but don't reset if form is already initialized)
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      prevInitialValuesRef.current = currentInitialValues;
      // Don't reset on initial mount - form is already initialized with initialValues in useReducer
      return;
    }

    // Only reset if:
    // 1. The actual content has changed (not just reference)
    // 2. The form is not dirty (user hasn't made changes)
    if (prevInitialValuesRef.current !== currentInitialValues && !state.dirty) {
      prevInitialValuesRef.current = currentInitialValues;
      dispatch({
        type: 'RESET',
        initialValues: mergedInitialValues,
        schema: safeSchema,
        referenceEntityData: referenceEntityDataRef.current,
        activeContentTypeId,
        contentTypeDefaultProfileIds: orderedCtIdsForFieldDefaults,
      });
      // Check if loaded entity is incomplete (only for edit mode)
      if (mergedInitialValues?.incomplete === true) {
        setIsIncomplete(true);
        setHasSubmitted(true); // Entity was already saved, so consider it submitted
      } else {
        setIsIncomplete(false);
        setHasSubmitted(false); // Reset on new form
      }
    } else if (prevInitialValuesRef.current !== currentInitialValues) {
      // If form is dirty but initialValues changed (e.g., after incomplete save),
      // update the entity ID and other key fields to allow adding items
      const prevValues = JSON.parse(prevInitialValuesRef.current || '{}');
      const newId = mergedInitialValues?.id;
      const prevId = prevValues?.id;

      // If ID changed (e.g., from undefined to a value after incomplete save), update it
      if (newId && newId !== prevId && state.values?.id !== newId) {
        dispatch({ type: 'UPDATE_ENTITY_AFTER_SAVE', entityData: { id: newId, ...mergedInitialValues } });
      }

      // Update the ref even if we don't reset (to prevent future false positives)
      prevInitialValuesRef.current = currentInitialValues;
    }
  }, [mergedInitialValues, schema, state.dirty, state.values?.id, activeContentTypeId, orderedCtIdsForFieldDefaults]);

  // Apply CT defaults before first paint once profiles are ready (never show unmasked fields first).
  useLayoutEffect(() => {
    if (bypassContentTypeReadyGate) {
      setContentTypeDefaultsApplied(true);
      return;
    }
    if (!contentTypeProfileReady) {
      appliedContentTypeProfileKeyRef.current = null;
      setContentTypeDefaultsApplied(false);
      return;
    }
    const profileKey = orderedCtIdsForFieldDefaults.join('|') || '__none__';
    if (appliedContentTypeProfileKeyRef.current === profileKey) {
      setContentTypeDefaultsApplied(true);
      return;
    }
    if (!state.dirty) {
      // Prefer live non-empty picker/select values over a CT-profile RESET that can
      // drop HAS_FIELD_VALUE enrichment while flow-driven merge settles (task-inbox Send).
      const cur = valuesForCtHydrateRef.current ?? {};
      const preservedInitial: FormData = { ...mergedInitialValues };
      for (const field of safeSchema.fields ?? []) {
        const name = typeof field?.name === 'string' ? field.name.trim() : '';
        if (!name) continue;
        const component = String(field.component || '').toLowerCase();
        const isPickerLike =
          component === 'picker' ||
          component === 'popup-picker' ||
          component === 'select' ||
          component === 'multi-select' ||
          component === 'multiselect' ||
          component === 'checkbox-list' ||
          component === 'checkboxlist' ||
          component === 'radio' ||
          component === 'toggle-group' ||
          component === 'togglegroup';
        if (!isPickerLike) continue;
        if (!isEmptyForContentTypeDefaultOverlay(cur[name])) {
          preservedInitial[name] = cur[name];
        }
      }
      dispatch({
        type: 'RESET',
        initialValues: preservedInitial,
        schema: safeSchema,
        referenceEntityData: referenceEntityData,
        activeContentTypeId,
        contentTypeDefaultProfileIds: orderedCtIdsForFieldDefaults,
      });
      prevInitialValuesRef.current = JSON.stringify(preservedInitial);
      isInitialMountRef.current = false;
    }
    appliedContentTypeProfileKeyRef.current = profileKey;
    setContentTypeDefaultsApplied(true);
  }, [
    bypassContentTypeReadyGate,
    contentTypeProfileReady,
    mergedInitialValues,
    safeSchema,
    referenceEntityData,
    activeContentTypeId,
    orderedCtIdsForFieldDefaults,
    state.dirty,
  ]);

  const showContentTypeSecuredForm =
    bypassContentTypeReadyGate || (contentTypeProfileReady && contentTypeDefaultsApplied);

  // Update expanded sections when schema sections change
  const sectionIds = useMemo(() => {
    if (!safeSchema?.sections || !Array.isArray(safeSchema.sections)) {
      return '';
    }
    return safeSchema.sections.map(s => s.id).join(',');
  }, [safeSchema?.sections]);

  useEffect(() => {
    setExpandedSections((prev) => {
      const newExpanded: Record<string, boolean> = {};
      if (safeSchema?.sections && Array.isArray(safeSchema.sections)) {
        safeSchema.sections.forEach((section) => {
          newExpanded[section.id] = forceExpandedSections
            ? true
            : prev[section.id] !== undefined
              ? prev[section.id]
              : section.initialState !== 'collapsed';
        });
      }
      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(newExpanded);
      if (
        prevKeys.length === nextKeys.length &&
        nextKeys.every((key) => prev[key] === newExpanded[key])
      ) {
        return prev;
      }
      return newExpanded;
    });
  }, [sectionIds, forceExpandedSections, safeSchema?.sections]);

  // When schema has wizards, build effective list (sorted) and assign sections to wizards. Sections without wizardId go to first wizard.
  const effectiveWizards = useMemo((): FormWizard[] => {
    const list = safeSchema.wizards && safeSchema.wizards.length > 0
      ? [...safeSchema.wizards].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      : [{ id: '__default__', title: [{ en: 'Form' }], order: 0 }] as FormWizard[];
    return list;
  }, [safeSchema.wizards]);

  const sectionsByWizardId = useMemo(() => {
    const firstWizardId = effectiveWizards[0]?.id;
    const map = new Map<string, typeof safeSchema.sections>();
    activeFormSections.forEach(section => {
      const wizardId = section.wizardId && effectiveWizards.some(w => w.id === section.wizardId) ? section.wizardId : firstWizardId;
      const list = map.get(wizardId) ?? [];
      list.push(section);
      map.set(wizardId, list);
    });
    for (const [wizardId, list] of map) {
      map.set(wizardId, sortSectionsByOrder(list));
    }
    return map;
  }, [activeFormSections, effectiveWizards]);

  const wizardContentTypeHints = useMemo(() => {
    if (suppressContentTypeRules) return undefined;
    if (contentTypeMergedPreviewMaps?.wizardHints != null) {
      return contentTypeMergedPreviewMaps.wizardHints;
    }
    if (suppressContentTypeExplicitRuleChrome) return undefined;
    if (runtimeBusinessRuleMergedPreview?.wizardHints) {
      return runtimeBusinessRuleMergedPreview.wizardHints;
    }
    if (!effectiveActiveContentTypeId || !contentTypeExplicitRuleFlags) return undefined;
    const rules = getRulesForContentType(safeSchema, effectiveActiveContentTypeId);
    const out: Record<
      string,
      {
        hidden: boolean;
        hasExplicitRule: boolean;
        ruleType?: ContentTypeRuleType;
        ruleRequired?: boolean;
      }
    > = {};
    for (const w of effectiveWizards) {
      const r = findRule(rules, 'wizard', w.id);
      out[w.id] = {
        hidden: r?.ruleType === 'hidden',
        hasExplicitRule: Boolean(contentTypeExplicitRuleFlags.wizardById[w.id]),
        ruleType: r?.ruleType,
        ruleRequired: r?.required === true,
      };
    }
    return out;
  }, [
    suppressContentTypeRules,
    suppressContentTypeExplicitRuleChrome,
    contentTypeMergedPreviewMaps?.wizardHints,
    runtimeBusinessRuleMergedPreview?.wizardHints,
    safeSchema,
    effectiveActiveContentTypeId,
    effectiveWizards,
    contentTypeExplicitRuleFlags,
  ]);

  // End-user previews should hide wizard tabs explicitly hidden by content-type rules.
  // Builder annotation preview keeps all wizard tabs visible for rule authoring.
  const displayWizards = useMemo((): FormWizard[] => {
    if (contentTypeEditorChrome) return effectiveWizards;

    const hiddenWizardIds = new Set<string>();
    const hintSource = contentTypeMergedPreviewMaps?.wizardHints ?? wizardContentTypeHints;
    if (hintSource) {
      for (const wizard of effectiveWizards) {
        if (hintSource[wizard.id]?.hidden) hiddenWizardIds.add(wizard.id);
      }
    }

    const filtered = effectiveWizards.filter((wizard) => !hiddenWizardIds.has(wizard.id));
    return filtered.length > 0 ? filtered : effectiveWizards;
  }, [
    contentTypeEditorChrome,
    contentTypeMergedPreviewMaps?.wizardHints,
    wizardContentTypeHints,
    effectiveWizards,
  ]);

  const currentWizardSections = useMemo(() => {
    const wizardId = displayWizards[activeWizardIndex]?.id;
    return wizardId ? (sectionsByWizardId.get(wizardId) ?? []) : [];
  }, [displayWizards, activeWizardIndex, sectionsByWizardId]);

  const hasWizards = displayWizards.length > 1;

  // Reset wizard step when schema changes or step is out of range
  useEffect(() => {
    if (activeWizardIndex >= displayWizards.length) {
      setActiveWizardIndex(0);
    }
  }, [displayWizards.length, activeWizardIndex]);

  const syncSectionValue = useCallback((fieldName: string, value: any) => {
    dispatch({ type: 'SET_VALUE', fieldName, value, skipDirty: true });
  }, []);

  const contentTypeFieldUiForValidationRef = useLatestRef(contentTypeFieldUi);
  const systemSectionFieldNamesRef = useLatestRef(systemSectionFieldNames);
  const effectiveActiveContentTypeIdRef = useLatestRef(effectiveActiveContentTypeId);

  const setValue = useCallback((fieldName: string, value: any) => {
    const currentValues = valuesForCtHydrateRef.current;
    const currentValue = getFormFieldValueFromData(currentValues, fieldName);
    if (areFormFieldValuesEqual(currentValue, value)) {
      return;
    }

    if (isNextPublicDebugFormModalEnabled()) {
      loggingCustom(LogType.FORM_DATA, 'info', `Setting ${formatFormFieldLog(fieldName, value)}`);
    }
    const simpleFieldName = fieldName.match(/^.+\[\d+\]\.(.+)$/)?.[1] ?? fieldName;
    const schemaFieldForDirty = safeSchema.fields.find((field) => field.name === simpleFieldName);
    const skipDirty = schemaFieldForDirty?.component === 'formula';
    dispatch({ type: 'SET_VALUE', fieldName, value, skipDirty });
    onFieldChangeRef.current?.(fieldName, value);
    const dependentPickerFields = getDependentPickerFieldNames(safeSchema.fields, simpleFieldName);
    for (const dependentField of dependentPickerFields) {
      // Skip already-empty dependents so we do not materialize `[]` (which sync deletes HAS_FIELD_VALUE).
      const existingDependent = getFormFieldValueFromData(currentValues, dependentField);
      if (isEmptyForContentTypeDefaultOverlay(existingDependent)) continue;
      dispatch({ type: 'SET_VALUE', fieldName: dependentField, value: [] });
    }

    if (formBannerErrorRef.current && onErrorDismissRef.current) {
      onErrorDismissRef.current();
    }

    const hadFieldError = Boolean(formErrorsRef.current[fieldName]);
    const shouldRevalidate = validationMode === 'onChange' || hadFieldError;
    if (!shouldRevalidate) {
      return;
    }

    const schemaField = safeSchema.fields.find((field) => field.name === simpleFieldName);
    const fieldUi = contentTypeFieldUiForValidationRef.current;

    if (schemaField && isReferencedKeyValueField(schemaField)) {
      const nextValues = applyFieldValueToFormData(currentValues, fieldName, value);
      void validateReferencedKeyValueFields([schemaField], {
        schema: safeSchema,
        values: nextValues,
        contentTypeFieldUi: fieldUi,
      }).then((errors) => {
        dispatch({ type: 'SET_ERROR', fieldName: schemaField.name, error: errors[schemaField.name] || '' });
      });
      return;
    }

    if (schemaField && isLetterTemplateFieldComponent(schemaField)) {
      const nextValues = applyFieldValueToFormData(currentValues, fieldName, value);
      void validateRequiredLetterTemplateFields([schemaField], {
        schema: safeSchema,
        values: nextValues,
        contentTypeFieldUi: fieldUi,
      }).then((errors) => {
        dispatch({
          type: 'SET_ERROR',
          fieldName: schemaField.name,
          error: errors[schemaField.name] || '',
        });
      });
      return;
    }

    if (systemSectionFieldNamesRef.current.has(simpleFieldName)) {
      const nextValues = applyFieldValueToFormData(currentValues, fieldName, value);
      const { error: systemFieldError } = validateSingleSystemSectionField(simpleFieldName, {
        schema,
        values: nextValues,
        contentTypeFieldUi: fieldUi,
        activeContentTypeId: effectiveActiveContentTypeIdRef.current,
      });
      dispatch({ type: 'SET_ERROR', fieldName: simpleFieldName, error: systemFieldError });
      return;
    }

    dispatch({ type: 'VALIDATE_FIELD', fieldName, schema: safeSchema, contentTypeFieldUi: fieldUi });
  }, [
    validationMode,
    safeSchema,
    schema,
  ]);

  const setError = useCallback((fieldName: string, error: string) => {
    dispatch({ type: 'SET_ERROR', fieldName, error });
  }, []);

  const setTouched = useCallback((fieldName: string, touched: boolean) => {
    dispatch({ type: 'SET_TOUCHED', fieldName, touched });

    if (validationMode === 'onBlur') {
      dispatch({ type: 'VALIDATE_FIELD', fieldName, schema: safeSchema, contentTypeFieldUi });
    }
  }, [validationMode, safeSchema, contentTypeFieldUi]);

  const validateField = useCallback((fieldName: string) => {
    dispatch({ type: 'VALIDATE_FIELD', fieldName, schema: safeSchema, contentTypeFieldUi });
    return !state.errors[fieldName];
  }, [safeSchema, state.errors, contentTypeFieldUi]);

  // Validate only sections in the given list (for wizard "Next" step validation)
  const validateSectionsSubset = useCallback(async (sectionIds: Set<string>): Promise<{ isValid: boolean; newErrors: FormErrors }> => {
    let isValid = true;
    const newErrors: FormErrors = {};
    // Flush deferred list/checklist values so required checks see items added without blur/submit.
    const valuesForValidation = mergeDeferredFieldValues(state.values as FormData, { syncToState: true });
    activeFormSections.filter(s => sectionIds.has(s.id)).forEach(section => {
      if (contentTypeSectionHiddenMap?.[section.id]) {
        return;
      }
      if (section.isRepeatingSection && section.repeatingConfig && !section.repeatingConfig.targetSchema) {
        const items = valuesForValidation[section.id] || [];
        const { maxItems } = section.repeatingConfig;
        if (maxItems !== undefined && items.length > maxItems) {
          newErrors[section.id] = `Maximum ${maxItems} item(s) allowed`;
          isValid = false;
        }
        const sectionFields = safeSchema.fields.filter(f => f.sectionId === section.id);
        items.forEach((item: any, itemIndex: number) => {
          sectionFields.forEach(field => {
            if (field.inactive === true) {
              return;
            }
            if (systemSectionFieldNames.has(field.name)) {
              return;
            }
            if (contentTypeFieldUi?.[field.name]?.hidden) {
              return;
            }
            const result = validateStandardFormField(
              field,
              item[field.name],
              item,
              contentTypeFieldUi,
              safeSchema,
            );
            if (!result.isValid) {
              newErrors[`${section.id}[${itemIndex}].${field.name}`] = result.error || 'Invalid value';
              isValid = false;
            }
          });
        });
      } else {
        safeSchema.fields.filter(f => f.sectionId === section.id).forEach(field => {
          if (field.inactive === true) {
            return;
          }
          if (systemSectionFieldNames.has(field.name)) {
            return;
          }
          if (contentTypeFieldUi?.[field.name]?.hidden) {
            return;
          }
          const result = validateStandardFormField(
            field,
            valuesForValidation[field.name],
            valuesForValidation,
            contentTypeFieldUi,
            safeSchema,
          );
          if (!result.isValid) {
            newErrors[field.name] = result.error || 'Invalid value';
            isValid = false;
          }
        });
      }
    });

    const fieldsInSections = safeSchema.fields.filter(
      (field) =>
        sectionIds.has(field.sectionId) &&
        field.inactive !== true &&
        !systemSectionFieldNames.has(field.name) &&
        !contentTypeFieldUi?.[field.name]?.hidden,
    );
    const keyValueErrors = await validateReferencedKeyValueFields(fieldsInSections, {
      schema: safeSchema,
      values: valuesForValidation,
      contentTypeFieldUi,
    });
    if (Object.keys(keyValueErrors).length > 0) {
      Object.assign(newErrors, keyValueErrors);
      isValid = false;
    }

    const letterTemplateErrors = await validateRequiredLetterTemplateFields(fieldsInSections, {
      schema: safeSchema,
      values: valuesForValidation,
      contentTypeFieldUi,
    });
    if (Object.keys(letterTemplateErrors).length > 0) {
      Object.assign(newErrors, letterTemplateErrors);
      isValid = false;
    }

    return { isValid, newErrors };
  }, [activeFormSections, safeSchema, state.values, contentTypeFieldUi, contentTypeSectionHiddenMap, systemSectionFieldNames, mergeDeferredFieldValues]);

  // Which wizards have at least one validation error (for red border on stepper)
  const wizardHasError = useMemo((): Record<string, boolean> => {
    const out: Record<string, boolean> = {};
    const sectionToWizard = new Map<string, string>();
    const firstWizardId = effectiveWizards[0]?.id;
    effectiveWizards.forEach(w => {
      (sectionsByWizardId.get(w.id) ?? []).forEach(s => sectionToWizard.set(s.id, w.id));
    });
    Object.keys(state.errors).forEach(key => {
      if (!state.errors[key]) return;
      if (systemSectionFieldNames.has(key)) {
        if (firstWizardId) out[firstWizardId] = true;
        return;
      }
      let sectionId: string | null = null;
      if (safeSchema.sections.some(s => s.id === key)) sectionId = key;
      else if (key.includes('[') && key.includes('].')) {
        const match = key.match(/^(.+)\[\d+\]\./);
        if (match) sectionId = match[1];
      } else {
        const field = safeSchema.fields.find(f => f.name === key);
        if (field) sectionId = field.sectionId;
      }
      if (sectionId) {
        const wid = sectionToWizard.get(sectionId);
        if (wid) out[wid] = true;
      }
    });
    return out;
  }, [state.errors, effectiveWizards, sectionsByWizardId, safeSchema.sections, safeSchema.fields, systemSectionFieldNames]);

  const validateForm = useCallback(async (
    intent: FormValidationIntent = 'save',
  ): Promise<{ isValid: boolean; isIncomplete: boolean; errors: FormErrors }> => {
    // STEP 1: Validate main form first (required fields, maxItems, field validations)
    // This sets isValid - if false, form should not save
    let isValid = true;
    const newErrors: FormErrors = {};

    // Flush deferred list/checklist (commitOnBlur) values so required checks see added items.
    const valuesForValidation = mergeDeferredFieldValues(state.values as FormData, { syncToState: true });

    activeFormSections.forEach(section => {
      if (contentTypeSectionHiddenMap?.[section.id]) {
        return;
      }
      // Check repeating section constraints
      if (section.isRepeatingSection && section.repeatingConfig) {
        const { maxItems } = section.repeatingConfig;

        // Check if this is a relation-based repeating section
        const isRelationBased = section.repeatingConfig.targetSchema && section.repeatingConfig.relationTypeId;

        // For regular repeating sections, get item count from form values
        if (!isRelationBased) {
          const items = valuesForValidation[section.id] || [];
          const itemCount = items.length;

          // Validate maxItems (this is a real validation error, not incomplete)
          if (maxItems !== undefined && itemCount > maxItems) {
            const sectionLabel = section.title || section.id;
            const errorMessage = `Maximum ${maxItems} item(s) allowed for ${sectionLabel}`;
            newErrors[section.id] = errorMessage;
            isValid = false;
          }

          // Validate fields within each repeating item
          const sectionFields = safeSchema.fields.filter(f => f.sectionId === section.id);
          items.forEach((item: any, itemIndex: number) => {
            sectionFields.forEach(field => {
              if (field.inactive === true) {
                return;
              }
              if (systemSectionFieldNames.has(field.name)) {
                return;
              }
              if (contentTypeFieldUi?.[field.name]?.hidden) {
                return;
              }
              const result = validateStandardFormField(
                field,
                item[field.name],
                item,
                contentTypeFieldUi,
                safeSchema,
                intent,
              );
              if (!result.isValid) {
                const errorKey = `${section.id}[${itemIndex}].${field.name}`;
                newErrors[errorKey] = result.error || 'Invalid value';
                isValid = false;
              }
            });
          });
        }
        // Note: For relation-based sections, field validation is handled by the relation items themselves
      } else {
        // Validate individual fields in non-repeating sections
        const sectionFields = safeSchema.fields.filter(f => f.sectionId === section.id);
        sectionFields.forEach(field => {
          if (field.inactive === true) {
            return;
          }
          if (systemSectionFieldNames.has(field.name)) {
            return;
          }
          if (contentTypeFieldUi?.[field.name]?.hidden) {
            return;
          }
          const result = validateStandardFormField(
            field,
            valuesForValidation[field.name],
            valuesForValidation,
            contentTypeFieldUi,
            safeSchema,
            intent,
          );
          if (!result.isValid) {
            newErrors[field.name] = result.error || 'Invalid value';
            isValid = false;
          }
        });
      }
    });

    // Key-value fields with a referenced checklist group: validate required sub-fields from definitions
    const keyValueErrors = await validateReferencedKeyValueFields(safeSchema.fields, {
      schema: safeSchema,
      values: valuesForValidation,
      contentTypeFieldUi,
      intent,
    });
    if (Object.keys(keyValueErrors).length > 0) {
      Object.assign(newErrors, keyValueErrors);
      isValid = false;
    }

    const letterTemplateErrors = await validateRequiredLetterTemplateFields(safeSchema.fields, {
      schema: safeSchema,
      values: valuesForValidation,
      contentTypeFieldUi,
      intent,
    });
    if (Object.keys(letterTemplateErrors).length > 0) {
      Object.assign(newErrors, letterTemplateErrors);
      isValid = false;
    }

    // System section fields (status, entity type, force reason, etc.) — same rules as system-section-fields config
    const systemValidation = validateSystemSectionFields({
      schema,
      values: valuesForValidation,
      contentTypeFieldUi,
      activeContentTypeId: effectiveActiveContentTypeId,
      intent,
    });
    if (!systemValidation.isValid) {
      Object.assign(newErrors, systemValidation.errors);
      isValid = false;
    }

    // Update errors in state immediately and mark fields as touched
    Object.entries(newErrors).forEach(([fieldName, error]) => {
      dispatch({ type: 'SET_ERROR', fieldName, error });
      dispatch({ type: 'SET_TOUCHED', fieldName, touched: true });
    });

    // Clear errors for fields that are now valid
    Object.keys(state.errors).forEach(fieldName => {
      if (!newErrors[fieldName] && state.errors[fieldName]) {
        dispatch({ type: 'SET_ERROR', fieldName, error: '' });
      }
    });

    // STEP 2: Check minItems - if form is already incomplete, minItems becomes a blocking validation error
    // If form is not yet incomplete, allow saving with incomplete flag (first save)
    let isIncomplete = false;
    const isAlreadyIncomplete = valuesForValidation?.incomplete === true || mergedInitialValues?.incomplete === true;

    if (isValid) {
      // For relation-based sections, we need to fetch relations count for validation
      const relationCounts: Record<string, number> = {};
      const hasEntityId = !!(valuesForValidation?.id);

      // Fetch relation counts for relation-based sections
      if (hasEntityId) {
        const relationPromises = activeFormSections
          .filter(section =>
            section.isRepeatingSection &&
            section.repeatingConfig?.targetSchema &&
            section.repeatingConfig?.relationTypeId
          )
          .map(async (section) => {
            try {
              // Build query params ensuring 'id' is always last
              const queryParams = new URLSearchParams();
              queryParams.append('sourceSchema', schema.id);
              queryParams.append('sourceId', String(valuesForValidation.id));
              if (section.repeatingConfig!.relationTypeId) {
                queryParams.append('relationTypeId', section.repeatingConfig!.relationTypeId);
              }
              if (section.repeatingConfig!.targetSchema) {
                queryParams.append('targetSchema', section.repeatingConfig!.targetSchema);
              }
              // If id needs to be added, append it here as the last parameter

              const response = await apiRequest<any>(
                `/api/relations?${queryParams.toString()}`
              );
              if (response.success) {
                const countFromResponse = (response as { count?: number }).count;
                const resolvedCount =
                  typeof countFromResponse === 'number'
                    ? countFromResponse
                    : Array.isArray(response.data)
                      ? response.data.length
                      : 0;
                relationCounts[section.id] = resolvedCount;
              } else {
                relationCounts[section.id] = 0;
              }
            } catch (error) {
              loggingCustom(LogType.CLIENT_LOG, 'error', `Error fetching relations count for section ${section.id}: ${error instanceof Error ? error.message : String(error)}`);
              relationCounts[section.id] = 0;
            }
          });

        await Promise.all(relationPromises);
      }

      // Check minItems for all repeating sections (only if main form is valid)
      const sectionsNeedingItems: string[] = [];
      activeFormSections.forEach(section => {
        if (contentTypeSectionHiddenMap?.[section.id]) {
          return;
        }
        if (section.isRepeatingSection && section.repeatingConfig) {
          const { minItems } = section.repeatingConfig;

          if (minItems !== undefined && minItems > 0) {
            const isRelationBased = section.repeatingConfig.targetSchema && section.repeatingConfig.relationTypeId;

            let itemCount: number;
            if (isRelationBased) {
              itemCount = getRelationBasedRepeatingItemCount(
                section.id,
                valuesForValidation,
                pendingRelations[section.id],
                relationCounts,
                hasEntityId
              );
            } else {
              const items = valuesForValidation[section.id] || [];
              itemCount = items.length;
            }

            if (itemCount < minItems) {
              const sectionLabel = section.title || section.id;
              const itemLabel = minItems === 1 ? 'item' : 'items';
              const errorMessage = `At least ${minItems} ${itemLabel} required for ${sectionLabel}`;
              sectionsNeedingItems.push(sectionLabel);

              // If form is already incomplete, minItems becomes a blocking validation error
              // Otherwise, allow first save with incomplete flag
              if (isAlreadyIncomplete) {
                // Form is already incomplete - minItems is now a blocking error
                newErrors[section.id] = errorMessage;
                isValid = false; // Block submission
              } else {
                // First save - allow with incomplete flag
                isIncomplete = true;
                newErrors[section.id] = errorMessage; // Show error but allow save
              }
            }
          }
        }
      });

      // Update incomplete sections list
      setIncompleteSections(sectionsNeedingItems);

      // Update section errors for incomplete sections (after main validation)
      Object.entries(newErrors).forEach(([fieldName, error]) => {
        // Only update section-level errors (not field errors which were already updated)
        if (safeSchema.sections.some(s => s.id === fieldName && s.isRepeatingSection)) {
          dispatch({ type: 'SET_ERROR', fieldName, error });
          dispatch({ type: 'SET_TOUCHED', fieldName, touched: true });
        }
      });

      // Clear errors for sections that are now complete
      activeFormSections.forEach(section => {
        if (contentTypeSectionHiddenMap?.[section.id]) {
          return;
        }
        if (section.isRepeatingSection && section.repeatingConfig) {
          const { minItems } = section.repeatingConfig;
          if (minItems !== undefined && minItems > 0) {
            const isRelationBased = section.repeatingConfig.targetSchema && section.repeatingConfig.relationTypeId;
            let itemCount: number;
            if (isRelationBased) {
              itemCount = getRelationBasedRepeatingItemCount(
                section.id,
                valuesForValidation,
                pendingRelations[section.id],
                relationCounts,
                hasEntityId
              );
            } else {
              const items = valuesForValidation[section.id] || [];
              itemCount = items.length;
            }

            // Clear error if minItems is now met
            if (itemCount >= minItems && state.errors[section.id] && !newErrors[section.id]) {
              dispatch({ type: 'SET_ERROR', fieldName: section.id, error: '' });
            }
          }
        }
      });
    } else {
      // If form is invalid, clear incomplete sections and their errors
      setIncompleteSections([]);
      // Clear any incomplete section errors when form is invalid
      safeSchema.sections.forEach(section => {
        if (section.isRepeatingSection && section.repeatingConfig?.minItems && state.errors[section.id]) {
          // Only clear if it's an incomplete error (not a maxItems error)
          const errorMsg = state.errors[section.id];
          if (errorMsg && errorMsg.includes('At least')) {
            dispatch({ type: 'SET_ERROR', fieldName: section.id, error: '' });
          }
        }
      });
    }

    return { isValid, isIncomplete, errors: newErrors };
  }, [
    schema,
    safeSchema,
    activeFormSections,
    state.values,
    state.errors,
    mergedInitialValues,
    t,
    pendingRelations,
    contentTypeFieldUi,
    contentTypeSectionHiddenMap,
    effectiveActiveContentTypeId,
    systemSectionFieldNames,
    mergeDeferredFieldValues,
  ]);

  // Check incomplete status (minItems) without full validation
  // This only checks for incomplete status, not required field validation
  const checkIncompleteStatus = useCallback(async (): Promise<boolean> => {
    let isIncomplete = false;
    const hasEntityId = !!(state.values?.id);

    // For relation-based sections, we need to fetch relations count for validation
    const relationCounts: Record<string, number> = {};

    // Fetch relation counts for relation-based sections
    if (hasEntityId) {
      const relationPromises = safeSchema.sections
        .filter(section =>
          section.isRepeatingSection &&
          section.repeatingConfig?.targetSchema &&
          section.repeatingConfig?.relationTypeId
        )
        .map(async (section) => {
          try {
            // Build query params ensuring 'id' is always last
            const queryParams = new URLSearchParams();
            queryParams.append('sourceSchema', schema.id);
            queryParams.append('sourceId', state.values.id);
            if (section.repeatingConfig!.relationTypeId) {
              queryParams.append('relationTypeId', section.repeatingConfig!.relationTypeId);
            }
            if (section.repeatingConfig!.targetSchema) {
              queryParams.append('targetSchema', section.repeatingConfig!.targetSchema);
            }
            // If id needs to be added, append it here as the last parameter

            const response = await apiRequest<any>(
              `/api/relations?${queryParams.toString()}`
            );
            if (response.success) {
              const countFromResponse = (response as { count?: number }).count;
              const resolvedCount =
                typeof countFromResponse === 'number'
                  ? countFromResponse
                  : Array.isArray(response.data)
                    ? response.data.length
                    : 0;
              relationCounts[section.id] = resolvedCount;
            } else {
              relationCounts[section.id] = 0;
            }
          } catch (error) {
            loggingCustom(LogType.CLIENT_LOG, 'error', `Error fetching relations count for section ${section.id}: ${error instanceof Error ? error.message : String(error)}`);
            relationCounts[section.id] = 0;
          }
        });

      await Promise.all(relationPromises);
    }

    // Only check minItems for incomplete status, don't validate required fields
    safeSchema.sections.forEach(section => {
      if (section.isRepeatingSection && section.repeatingConfig) {
        const { minItems } = section.repeatingConfig;

        if (minItems !== undefined && minItems > 0) {
          const isRelationBased = section.repeatingConfig.targetSchema && section.repeatingConfig.relationTypeId;

          let itemCount: number;
          if (isRelationBased) {
            itemCount = getRelationBasedRepeatingItemCount(
              section.id,
              state.values,
              pendingRelations[section.id],
              relationCounts,
              hasEntityId
            );
          } else {
            const items = state.values[section.id] || [];
            itemCount = items.length;
          }

          if (itemCount < minItems) {
            isIncomplete = true;
          }
        }
      }
    });

    return isIncomplete;
  }, [schema, safeSchema, state.values, pendingRelations]);

  const resetBase = useCallback(() => {
    dispatch({
      type: 'RESET',
      initialValues: mergedInitialValues,
      schema: safeSchema,
      referenceEntityData: referenceEntityDataRef.current,
      activeContentTypeId,
      contentTypeDefaultProfileIds: orderedCtIdsForFieldDefaults,
    });
    onReset?.();
  }, [mergedInitialValues, onReset, safeSchema, activeContentTypeId, orderedCtIdsForFieldDefaults]);

  // State for relation-based repeating sections
  const [relationModalState, setRelationModalState] = React.useState<{
    isOpen: boolean;
    sectionId: string;
    targetSchema?: string;
    relationTypeId?: string;
  }>({ isOpen: false, sectionId: '' });

  // Trigger to refresh relation-based sections (increments when relations are created)
  const [refreshRelationsTrigger, setRefreshRelationsTrigger] = React.useState(0);

  const addPendingSelected = useCallback((sectionId: string, ids: string[], entities?: any[]) => {
    setPendingRelations(prev => {
      const current = prev[sectionId] || { selectedIds: [], selectedEntities: {}, addedIds: [], addedEntities: {} };
      const entityMap: Record<string, any> = { ...current.selectedEntities };
      (entities || []).forEach(e => { if (e?.id != null) entityMap[String(e.id)] = e; });
      const mergedIds = Array.from(new Set([...current.selectedIds, ...ids]));
      return {
        ...prev,
        [sectionId]: { ...current, selectedIds: mergedIds, selectedEntities: entityMap },
      };
    });
  }, []);

  const addPendingAdded = useCallback((sectionId: string, id: string, entity: any) => {
    setPendingRelations(prev => {
      const current = prev[sectionId] || { selectedIds: [], selectedEntities: {}, addedIds: [], addedEntities: {} };
      if (current.addedIds.includes(id)) return prev;
      return {
        ...prev,
        [sectionId]: {
          ...current,
          addedIds: [...current.addedIds, id],
          addedEntities: { ...current.addedEntities, [id]: entity ?? { id } },
        },
      };
    });
  }, []);

  /**
   * After creating a child from a relation-based repeating section FormModal:
   * parent is already saved (Add is blocked otherwise), so create the graph edge
   * immediately. Fall back to pending only if the edge POST fails.
   */
  const linkCreatedRelationChild = useCallback(
    async (
      createdEntity: any,
      options: { closeModal: boolean },
    ) => {
      const targetEntityId = createdEntity?.id || createdEntity?.data?.id;
      const sectionId = relationModalState.sectionId;
      const targetSchema =
        relationModalState.targetSchema ||
        safeSchema.sections?.find((s) => s.id === sectionId)?.repeatingConfig?.targetSchema;
      const relationTypeId =
        relationModalState.relationTypeId ||
        safeSchema.sections?.find((s) => s.id === sectionId)?.repeatingConfig?.relationTypeId;
      const parentId = state.values?.id != null ? String(state.values.id).trim() : '';
      const entityData = createdEntity?.data ?? createdEntity;

      if (!sectionId || !targetEntityId) {
        if (options.closeModal) {
          setRelationModalState({ isOpen: false, sectionId: '' });
        }
        return;
      }

      if (parentId && targetSchema && relationTypeId) {
        const linkResult = await ensureConnectToSchemaRelation({
          sourceSchema: safeSchema.id,
          sourceId: parentId,
          targetSchema,
          targetId: String(targetEntityId),
          relationTypeId,
          callerName: 'FormLifecycleManager.linkCreatedRelationChild',
        });
        if (!linkResult.success) {
          loggingCustom(
            LogType.CLIENT_LOG,
            'error',
            `Created ${targetSchema}/${targetEntityId} but failed to link to ${safeSchema.id}/${parentId}: ${linkResult.error || 'unknown'}`,
          );
          toast.error('Item was created but could not be linked to this record.');
          addPendingAdded(sectionId, String(targetEntityId), entityData);
        }
      } else {
        addPendingAdded(sectionId, String(targetEntityId), entityData);
      }

      setRefreshRelationsTrigger((prev) => prev + 1);
      if (options.closeModal) {
        setRelationModalState({ isOpen: false, sectionId: '' });
      }
    },
    [
      addPendingAdded,
      relationModalState.relationTypeId,
      relationModalState.sectionId,
      relationModalState.targetSchema,
      safeSchema.id,
      safeSchema.sections,
      state.values?.id,
    ],
  );

  const handleBulkAiItemsCreated = useCallback(
    (sectionId: string, entities: any[]) => {
      for (const entity of entities) {
        const id = entity?.id != null ? String(entity.id) : '';
        if (!id) continue;
        addPendingAdded(sectionId, id, entity);
      }
      setRefreshRelationsTrigger((prev) => prev + 1);
    },
    [addPendingAdded],
  );

  const removePending = useCallback(async (sectionId: string, targetId: string, wasAdded: boolean) => {
    const section = safeSchema.sections.find(s => s.id === sectionId);
    const targetSchema = section?.repeatingConfig?.targetSchema;

    let snapshot: (typeof pendingRelations)[string] | undefined;
    setPendingRelations((prev) => {
      const current = prev[sectionId];
      if (!current) return prev;
      snapshot = { ...current, addedIds: [...current.addedIds], selectedIds: [...current.selectedIds], addedEntities: { ...current.addedEntities }, selectedEntities: { ...current.selectedEntities } };
      const next = { ...current };
      if (wasAdded) {
        next.addedIds = current.addedIds.filter((x) => x !== targetId);
        const { [targetId]: _, ...rest } = next.addedEntities;
        next.addedEntities = rest;
      } else {
        next.selectedIds = current.selectedIds.filter((x) => x !== targetId);
        const { [targetId]: __, ...rest } = next.selectedEntities;
        next.selectedEntities = rest;
      }
      const isEmpty = next.selectedIds.length === 0 && next.addedIds.length === 0;
      if (isEmpty) {
        const { [sectionId]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [sectionId]: next };
    });

    if (!snapshot) return;

    if (wasAdded && targetSchema) {
      try {
        const parentInstanceId =
          state.values?.id != null
            ? String(state.values.id)
            : (state.values as any)?.[safeSchema.id]?.id != null
              ? String((state.values as any)[safeSchema.id].id)
              : undefined;
        const response = await apiRequest(`/api/data/${targetSchema}/${targetId}`, {
          method: 'DELETE',
          headers: buildCrudSourceRequestHeaders(safeSchema.id, parentInstanceId),
          callerName: 'FormLifecycleManager.removePending',
        });
        if (!response.success) {
          setPendingRelations((prev) => ({ ...prev, [sectionId]: snapshot! }));
          loggingCustom(LogType.CLIENT_LOG, 'error', `Failed to delete pending entity ${targetSchema}/${targetId}: ${response.error}`);
        }
      } catch (err) {
        setPendingRelations((prev) => ({ ...prev, [sectionId]: snapshot! }));
        loggingCustom(LogType.CLIENT_LOG, 'error', `Failed to delete orphan entity ${targetSchema}/${targetId}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }, [safeSchema.id, safeSchema.sections, state.values]);

  const handleCancel = useCallback(async () => {
    const parentInstanceId =
      state.values?.id != null
        ? String(state.values.id)
        : (state.values as any)?.[safeSchema.id]?.id != null
          ? String((state.values as any)[safeSchema.id].id)
          : undefined;
    const crudSourceHeaders = buildCrudSourceRequestHeaders(safeSchema.id, parentInstanceId);
    for (const [sectionId, pending] of Object.entries(pendingRelations)) {
      if (pending.addedIds.length === 0) continue;
      const section = safeSchema.sections.find(s => s.id === sectionId);
      const targetSchema = section?.repeatingConfig?.targetSchema;
      if (!targetSchema) continue;
      for (const id of pending.addedIds) {
        try {
          await apiRequest(`/api/data/${targetSchema}/${id}`, {
            method: 'DELETE',
            headers: crudSourceHeaders,
          });
        } catch (err) {
          loggingCustom(LogType.CLIENT_LOG, 'error', `Failed to delete orphan entity ${targetSchema}/${id}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }
    setPendingRelations({});
    onCancel?.();
  }, [pendingRelations, safeSchema.id, safeSchema.sections, state.values, onCancel]);

  const reset = useCallback(() => {
    const parentInstanceId =
      state.values?.id != null
        ? String(state.values.id)
        : (state.values as any)?.[safeSchema.id]?.id != null
          ? String((state.values as any)[safeSchema.id].id)
          : undefined;
    const crudSourceHeaders = buildCrudSourceRequestHeaders(safeSchema.id, parentInstanceId);
    for (const [sectionId, pending] of Object.entries(pendingRelations)) {
      if (pending.addedIds.length === 0) continue;
      const section = safeSchema.sections.find(s => s.id === sectionId);
      const targetSchema = section?.repeatingConfig?.targetSchema;
      if (!targetSchema) continue;
      pending.addedIds.forEach(id => {
        apiRequest(`/api/data/${targetSchema}/${id}`, {
          method: 'DELETE',
          headers: crudSourceHeaders,
        }).catch(err =>
          loggingCustom(LogType.CLIENT_LOG, 'error', `Failed to delete orphan on reset: ${err instanceof Error ? err.message : String(err)}`)
        );
      });
    }
    setPendingRelations({});
    resetBase();
  }, [pendingRelations, safeSchema.id, safeSchema.sections, state.values, resetBase]);

  // Dynamic form context (Zustand) - expose formSchema, formData, userData, and referenceData
  const setFormSchemaInContext = useDynamicFormContextStore((s) => s.setFormSchema);
  const setFormDataImmediate = useDynamicFormContextStore((s) => s.setFormData);
  const publishFormData = useDynamicFormContextStore((s) => s.publishFormData);
  const setUserDataInContext = useDynamicFormContextStore((s) => s.setUserData);
  const setReferenceDataInContext = useDynamicFormContextStore((s) => s.setReferenceData);
  const setParentFormSchemaInContext = useDynamicFormContextStore((s) => s.setParentFormSchema);
  const resetDynamicContext = useDynamicFormContextStore((s) => s.reset);
  const currentUser = useUserStore((s) => s.user);

  // Store referenceEntityData in a ref so it can be accessed in the reducer
  const referenceEntityDataRef = React.useRef<Record<string, any> | undefined>(referenceEntityData);
  React.useEffect(() => {
    referenceEntityDataRef.current = referenceEntityData;
  }, [referenceEntityData]);

  useEffect(() => {
    // Initialize dynamic form context when schema changes
    // Set immediately to ensure context is available before fields render
    setFormSchemaInContext(schema);
    setUserDataInContext(currentUser ?? null);
    setReferenceDataInContext(referenceEntityData ?? null);
    setParentFormSchemaInContext(parentFormSchema ?? null);
    // Also set initial form data immediately if available
    if (state.values && Object.keys(state.values).length > 0) {
      setFormDataImmediate(state.values);
    }
    return () => {
      resetDynamicContext();
    };
  }, [schema, currentUser, referenceEntityData, parentFormSchema, setFormSchemaInContext, setFormDataImmediate, setUserDataInContext, setReferenceDataInContext, setParentFormSchemaInContext, resetDynamicContext]);

  useEffect(() => {
    publishFormData(state.values);
  }, [state.values, publishFormData]);

  // Re-process defaultValues when referenceEntityData becomes available
  useEffect(() => {
    if (!referenceEntityData || state.dirty) return;

    // Check if any field values contain unresolved template strings
    const hasUnresolvedTemplates = safeSchema.fields.some(field => {
      const section = safeSchema.sections.find(s => s.id === field.sectionId);
      if (section?.isRepeatingSection) return false;
      const value = state.values[field.name];
      return typeof value === 'string' && value.includes('{{') && value.includes('}}');
    });

    if (hasUnresolvedTemplates) {
      // Re-process all values with ensureRepeatingItemIds which will resolve templates
      const processedValues = ensureRepeatingItemIds(
        state.values,
        schema,
        referenceEntityData,
        orderedCtIdsForFieldDefaults,
      );

      // Check if any values actually changed
      const hasChanges = safeSchema.fields.some(field => {
        const section = safeSchema.sections.find(s => s.id === field.sectionId);
        if (section?.isRepeatingSection) return false;
        return state.values[field.name] !== processedValues[field.name];
      });

      if (hasChanges) {
        // Update all changed values (template resolution) without marking form dirty
        safeSchema.fields.forEach(field => {
          const section = safeSchema.sections.find(s => s.id === field.sectionId);
          if (section?.isRepeatingSection) return;
          const oldValue = state.values[field.name];
          const newValue = processedValues[field.name];
          if (oldValue !== newValue) {
            dispatch({ type: 'SET_VALUE', fieldName: field.name, value: newValue, skipDirty: true });
          }
        });
      }
    }
  }, [referenceEntityData, schema, state.values, state.dirty, dispatch, orderedCtIdsForFieldDefaults]);

  // Scroll to error alert when 400 error occurs
  useEffect(() => {
    // Only scroll if:
    // 1. We have an error
    // 2. Status code is 400
    // 3. This is a new error (status code changed from previous value)
    if (
      error &&
      errorStatusCode === 400 &&
      errorStatusCode !== lastErrorStatusCodeRef.current
    ) {
      // Update the ref to track this error
      lastErrorStatusCodeRef.current = errorStatusCode;

      // Small delay to ensure DOM is updated, scroll within form container
      setTimeout(() => scrollFormToTop(), 100);
    } else if (!error) {
      // Reset the ref when error is cleared
      lastErrorStatusCodeRef.current = undefined;
    }
  }, [error, errorStatusCode]);

  const addRepeatingItem = useCallback((sectionId: string) => {
    const section = safeSchema.sections.find(s => s.id === sectionId);
    if (!section?.isRepeatingSection) return;

    // Check if this is a relation-based repeating section
    const isRelationBased = section.repeatingConfig?.targetSchema && section.repeatingConfig?.relationTypeId;

    if (isRelationBased && section.repeatingConfig) {
      // For relation-based sections, open FormModal for target schema
      const currentEntityId = state.values?.id;

      if (!currentEntityId) {
        // Entity must be saved first
        setAddItemErrors(prev => ({
          ...prev,
          [sectionId]: getTranslationsArray(TRANSLATION_KEYS.MESSAGE_SAVE_FIRST_BEFORE_ADDING_RELATED)
        }));
        setTimeout(() => setAddItemErrors(prev => ({ ...prev, [sectionId]: null })), 5000);
        return;
      }

      // Open modal for creating new entity in target schema
      setRelationModalState({
        isOpen: true,
        sectionId,
        targetSchema: section.repeatingConfig.targetSchema,
        relationTypeId: section.repeatingConfig.relationTypeId,
      });

      return;
    }

    // Traditional inline fields repeating section
    // Clear any previous add item error for this section
    setAddItemErrors(prev => ({ ...prev, [sectionId]: null }));

    // Validate existing items before allowing a new one
    const items = state.values[sectionId] || [];
    let hasErrors = false;
    const newErrors: FormErrors = {};
    const errorFields: string[] = [];

    // Check if there are existing items to validate
    if (items.length > 0) {
      const sectionFields = safeSchema.fields.filter(f => f.sectionId === sectionId);
      items.forEach((item: any, itemIndex: number) => {
        sectionFields.forEach(field => {
          if (field.inactive === true) {
            return;
          }
          if (contentTypeFieldUi?.[field.name]?.hidden) {
            return;
          }
          const isRequired = getEffectiveRequiredForFieldValidation(field, contentTypeFieldUi);
          const validationRules = resolveValidationRulesForField(field, { required: isRequired });
          if (!hasActiveFieldValidationRules(field, { required: isRequired, rules: validationRules })) {
            return;
          }
          const fieldValue = item[field.name];
          const result = validateSchemaFieldValue(
            field,
            fieldValue,
            item,
            validationRules,
            { formSchema: safeSchema },
          );
          if (!result.isValid) {
            const errorKey = `${sectionId}[${itemIndex}].${field.name}`;
            newErrors[errorKey] = result.error || 'Invalid value';
            hasErrors = true;
            errorFields.push(`Item ${itemIndex + 1} - ${field.label || field.name}`);

            // Mark field as touched to show the error
            dispatch({ type: 'SET_TOUCHED', fieldName: errorKey, touched: true });
          }
        });
      });

      // Update errors in state
      Object.entries(newErrors).forEach(([fieldName, error]) => {
        dispatch({ type: 'SET_ERROR', fieldName, error });
      });
    }

    // If there are validation errors, don't add a new item
    if (hasErrors) {
      const errorMessage = `Please fix validation errors in existing items before adding a new one. Fields with errors: ${errorFields.slice(0, 3).join(', ')}${errorFields.length > 3 ? ` and ${errorFields.length - 3} more...` : ''}`;

      setAddItemErrors(prev => ({ ...prev, [sectionId]: errorMessage }));

      loggingCustom(LogType.FORM_DATA, 'warn',
        `Cannot add new item to "${section.title}": Please fix validation errors in existing items first.`
      );

      scrollToFirstFormError(newErrors);

      // Clear the error after 5 seconds
      setTimeout(() => setAddItemErrors(prev => ({ ...prev, [sectionId]: null })), 5000);

      return;
    }

    // Add the new item
    const sectionFields = safeSchema.fields.filter(f => f.sectionId === sectionId);
    const addItemCtIds = resolveOrderedContentTypeIdsForFieldDefaults({
      schema: safeSchema,
      formValues: (state.values ?? {}) as Record<string, unknown>,
      rulesById: businessRulesById,
      autoSwitchContentTypeByBusinessRules: autoSwitchContentTypeByBusinessRules !== false,
      activeContentTypeId,
      businessRulesReady:
        hasExplicitActiveContentType ||
        businessRulesLoadState === 'ready' ||
        businessRulesLoadState === 'skipped',
    });
    const mergedCtForRow =
      addItemCtIds.length > 0
        ? buildMergedInitialValuesFromContentTypeFieldDefaults(safeSchema, addItemCtIds)
        : {};

    const defaultValue = sectionFields.reduce((acc, field) => {
      const rowContext = {
        formSchema: schema,
        formData: state.values,
        referenceData: referenceEntityDataRef.current ?? useDynamicFormContextStore.getState().referenceData,
      };
      if (hasDefinedFieldDefaultValue(field.defaultValue)) {
        acc[field.name] = resolveFieldDefaultValue(field, rowContext);
      } else {
        acc[field.name] = '';
      }
      const ctRaw = mergedCtForRow[field.name];
      if (!isUnsetContentTypeDefaultValue(ctRaw)) {
        acc[field.name] = resolveFieldDefaultValue(
          { component: field.component, defaultValue: ctRaw },
          rowContext,
        );
      }
      return acc;
    }, {} as any);

    loggingCustom(LogType.FORM_DATA, 'info',
      `Adding new item to repeating section "${section.title}"`
    );

    dispatch({ type: 'ADD_REPEATING_ITEM', sectionId, defaultValue });
  }, [
    schema,
    state.values,
    safeSchema,
    contentTypeFieldUi,
    dispatch,
    businessRulesById,
    businessRulesLoadState,
    hasExplicitActiveContentType,
    activeContentTypeId,
    autoSwitchContentTypeByBusinessRules,
  ]);

  const removeRepeatingItem = useCallback((sectionId: string, index: number) => {
    dispatch({ type: 'REMOVE_REPEATING_ITEM', sectionId, index });
  }, []);

  /** Validate only — does not persist or toggle submitting overlay (e.g. before opening send dialog). */
  const validateForSubmit = useCallback(async () => {
    // Always run CT-aware validation (flow activity + role merge), even when the form is
    // read-only locked — Send must gate on full required rules including sendOnly fields.
    setHasSubmitted(true);
    const validationResult = await validateForm('send');
    const { isValid, isIncomplete, errors: validationErrors } = validationResult;
    if (!isValid) {
      scrollToFirstFormError(validationErrors);
    }
    return { isValid, isIncomplete };
  }, [validateForm]);

  const submit = useCallback(async (options?: {
    validationIntent?: FormValidationIntent;
    closeOnSuccess?: boolean;
  }) => {
    if (disabled) return { isValid: false, isIncomplete: false };

    if (submitInFlightRef.current) {
      return { isValid: false, isIncomplete: false };
    }
    submitInFlightRef.current = true;

    const validationIntent = options?.validationIntent ?? 'save';
    const closeOnSuccess = options?.closeOnSuccess;

    // Mark that form has been submitted (to show incomplete message)
    setHasSubmitted(true);

    dispatch({ type: 'SET_SUBMITTING', isSubmitting: true });
    try {
      // Log form data before validation
      loggingCustom(LogType.FORM_DATA, 'info', '=== FORM SUBMISSION STARTED ===');
      loggingCustom(LogType.FORM_DATA, 'info', formatFormValuesSummary(state.values as Record<string, unknown>));

      // Validate with Save vs Send intent (sendOnly required fields only block Send)
      const validationResult = await validateForm(validationIntent);
      const { isValid, isIncomplete, errors: validationErrors } = validationResult;

      // Log validation results
      loggingCustom(LogType.FORM_DATA, isValid ? 'info' : 'warn', `Form Validation Status: ${isValid ? 'VALID' : 'INVALID'}${isIncomplete ? ' (INCOMPLETE)' : ''}`);

      // Log field validation failures from this submit (not stale state.errors).
      Object.entries(validationErrors).forEach(([fieldName, error]) => {
        if (error) {
          loggingCustom(LogType.FORM_DATA, 'warn', `Field "${fieldName}": ${error}`);
        }
      });

      // Log section-level validation
      safeSchema.sections.forEach(section => {
        let sectionValid = true;
        const sectionErrors: string[] = [];

        if (section.isRepeatingSection && section.repeatingConfig) {
          const items = state.values[section.id] || [];
          const { minItems, maxItems } = section.repeatingConfig;

          // Check if this is a relation-based repeating section
          const isRelationBased = section.repeatingConfig.targetSchema && section.repeatingConfig.relationTypeId;
          const hasEntityId = !!(state.values?.id);
          void isRelationBased;
          void hasEntityId;

          const sectionLabel = section.title || section.id;
          if (minItems !== undefined && items.length < minItems) {
            sectionValid = false;
            sectionErrors.push(`At least ${minItems} item(s) required for ${sectionLabel}, found ${items.length}`);
          }

          if (maxItems !== undefined && items.length > maxItems) {
            sectionValid = false;
            sectionErrors.push(`Maximum ${maxItems} item(s) allowed for ${sectionLabel}, found ${items.length}`);
          }

          // Check for errors within repeating items
          const sectionFields = safeSchema.fields.filter(f => f.sectionId === section.id);
          items.forEach((item: any, itemIndex: number) => {
            void item;
            sectionFields.forEach(field => {
              const errorKey = `${section.id}[${itemIndex}].${field.name}`;
              if (state.errors[errorKey]) {
                sectionValid = false;
                sectionErrors.push(`Item ${itemIndex + 1} - ${field.name}: ${state.errors[errorKey]}`);
              }
            });
          });
        } else {
          // Check errors for non-repeating section fields
          const sectionFields = safeSchema.fields.filter(f => f.sectionId === section.id);
          sectionFields.forEach(field => {
            if (state.errors[field.name]) {
              sectionValid = false;
              sectionErrors.push(`${field.name}: ${state.errors[field.name]}`);
            }
          });
        }

        loggingCustom(LogType.FORM_DATA, sectionValid ? 'info' : 'warn',
          `Section "${section.title || section.id}": ${sectionValid ? 'VALID' : 'INVALID'}${sectionErrors.length > 0 ? ` - ${sectionErrors.join(', ')}` : ''}`
        );
      });

      // Log overall validation summary
      const totalErrors = Object.values(state.errors).filter(err => err).length;
      loggingCustom(LogType.FORM_DATA, 'info', `Validation Summary: ${totalErrors} error(s) found${isIncomplete ? ', form is incomplete' : ''}`);

      // Update incomplete status
      setIsIncomplete(isIncomplete);

      // Only allow submission if form is valid (no validation errors)
      // isIncomplete is just a flag for minItems, not a validation error
      // If isValid is false, there are real validation errors and we should not save
      if (isValid && onSubmit) {
        try {
          // Merge deferred field values (e.g. list/checklist with commitOnBlur) so they are included on submit
          const submissionData: FormData = isIncomplete
            ? { ...state.values, incomplete: true }
            : { ...state.values, incomplete: false };
          deferredFieldsRef.current.forEach((getValue, fieldName) => {
            submissionData[fieldName] = getValue();
          });
          const saveResult = await onSubmit(submissionData, {
            isIncomplete,
            ...(typeof closeOnSuccess === 'boolean' ? { closeOnSuccess } : {}),
          });
          loggingCustom(LogType.FORM_DATA, 'info', `Form submitted successfully${isIncomplete ? ' (with incomplete flag)' : ' (complete)'}`);

          // Flush pending relations (deferred until form save).
          // Use saved entity id from submit result when creating a new entity (state.values.id not yet set).
          const savedEntity = saveResult && typeof saveResult === 'object' ? saveResult : undefined;
          const sourceId =
            (savedEntity && (savedEntity.id ?? (savedEntity as any).data?.id)) ??
            state.values?.id ??
            (state.values as any)?.[schema.id]?.id;
          let pendingRelationsFlushSucceeded = true;
          if (sourceId && Object.keys(pendingRelations).length > 0) {
            const flushResult = await flushPendingRelationsAfterSave({
              pendingRelations,
              sourceId: String(sourceId),
              sourceSchemaId: schema.id,
              sections: safeSchema.sections,
              callerName: 'FormLifecycleManager.flushPendingRelations',
              onLogError: (message) => loggingCustom(LogType.CLIENT_LOG, 'error', message),
              onLogWarn: (message) => loggingCustom(LogType.CLIENT_LOG, 'warn', message),
            });
            pendingRelationsFlushSucceeded = flushResult.allSucceeded;
            if (flushResult.allSucceeded) {
              setPendingRelations({});
            } else {
              setPendingRelations(flushResult.remainingPending);
              const description = buildPendingRelationsFlushErrorMessage(flushResult.failedCount);
              toast.error('Some related items were not linked', { description });
            }
            setRefreshRelationsTrigger((prev) => prev + 1);
          }

          // Update incomplete status based on validation result
          setIsIncomplete(isIncomplete);

          // If form was incomplete but is now complete, clear incomplete flag
          if (!isIncomplete) {
            // Form is now complete - clear the incomplete flag from state
            if (state.values.incomplete === true) {
              dispatch({ type: 'SET_VALUE', fieldName: 'incomplete', value: false, skipDirty: true });
            }
            setIncompleteSections([]);
          }

          // Saved values are the new baseline — keep dirty when pending relation flush failed
          if (pendingRelationsFlushSucceeded) {
            dispatch({ type: 'MARK_CLEAN' });
          }
        } catch (error) {
          loggingCustom(LogType.FORM_DATA, 'error', `Form submission error: ${error instanceof Error ? error.message : String(error)}`);
          return { isValid: false, isIncomplete: false };
        }
      } else if (!isValid) {
        // Form has validation errors - don't save
        loggingCustom(LogType.FORM_DATA, 'warn', 'Form submission blocked due to validation errors');
        scrollToFirstFormError(validationErrors);
      }

      loggingCustom(LogType.FORM_DATA, 'info', '=== FORM SUBMISSION ENDED ===');
      return { isValid, isIncomplete };
    } catch (error) {
      loggingCustom(LogType.FORM_DATA, 'error', `Unexpected submit error: ${error instanceof Error ? error.message : String(error)}`);
      return { isValid: false, isIncomplete: false };
    } finally {
      submitInFlightRef.current = false;
      dispatch({ type: 'SET_SUBMITTING', isSubmitting: false });
    }
  }, [disabled, validateForm, onSubmit, state.values, state.errors, schema, pendingRelations, safeSchema.sections]);

  const getValues = useCallback((): FormData => {
    return mergeDeferredFieldValues(state.values as FormData);
  }, [state.values, mergeDeferredFieldValues]);

  // Get action configurations dynamically
  const editMode = isEditMode(mergedInitialValues);
  const formEntityRecord = useMemo(() => {
    const raw = referenceEntityData ?? state.values ?? {};
    return raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  }, [referenceEntityData, state.values]);
  const formEntityId = formEntityRecord?.id;
  const hasFormEntityId = formEntityId != null && String(formEntityId).trim() !== '';
  const {
    onTimesheets,
    timesheetsLabel,
    timesheetsDialog,
  } = useTimesheetsForEntity(
    safeSchema,
    hasFormEntityId ? (formEntityRecord as Record<string, unknown>) : null,
  );
  const {
    currentUserId: sharedSchemaMutationCurrentUserId,
    bypassCreatorOwnership: sharedSchemaMutationBypass,
  } = useSharedSchemaRecordMutationAccess();
  const formGraphAnalysisMenuProps = useEntityGraphAnalysisMenuProps(
    safeSchema?.id,
    hasFormEntityId ? String(formEntityId) : undefined,
    entityRowMenuHandlers?.onGraphAnalysis,
  );
  const formEntityRowMenuProps = useMemo(() => {
    if (!editMode || !hasFormEntityId) return null;
    const discussionCount = getDiscussionCount(formEntityRecord?.engagementCounts);
    const canOpenAuditTrail = Boolean(safeSchema?.id && hasFormEntityId);
    return buildEntityRowMenuProps(safeSchema, formEntityRecord, {
      graphAnalysis: formGraphAnalysisMenuProps,
      currentUserId: sharedSchemaMutationCurrentUserId,
      bypassCreatorOwnership: sharedSchemaMutationBypass,
      onDelete: entityRowMenuHandlers?.onDelete,
      // Prefer in-form dialog (same pattern as discussions) so the item always appears
      // and is not buried under the FormModal when a parent-owned dialog opens.
      onAuditTrail: canOpenAuditTrail ? () => setIsAuditTrailOpen(true) : undefined,
      onWhiteboards: entityRowMenuHandlers?.onWhiteboards,
      onDiscussions: discussionConfig ? () => setIsDiscussionsOpen(true) : undefined,
      onView: undefined,
      onEdit: undefined,
      // On the edit form toolbar, keep View/Edit inside the ellipsis — schema quick actions render inline.
      outOfEllipsis: [],
      // Square trigger matches app-header icon buttons (not bare ghost ⋮).
      minimalButtons: false,
      discussionCount: discussionCount > 0 ? discussionCount : undefined,
    });
  }, [
    editMode,
    hasFormEntityId,
    safeSchema,
    formEntityRecord,
    formGraphAnalysisMenuProps,
    sharedSchemaMutationCurrentUserId,
    sharedSchemaMutationBypass,
    entityRowMenuHandlers?.onDelete,
    entityRowMenuHandlers?.onWhiteboards,
    discussionConfig,
  ]);

  const formHeaderQuickActions = useMemo(
    () =>
      getDisplayQuickActions(
        safeSchema.detailPageMetadata?.quickActions,
        (referenceEntityData ?? state.values ?? {}) as Record<string, unknown>,
        safeSchema.id,
      ),
    [
      safeSchema.detailPageMetadata?.quickActions,
      safeSchema.id,
      referenceEntityData,
      state.values,
    ],
  );

  const formEntityRowMenuPropsWithBr = useMemo(() => {
    if (!formEntityRowMenuProps) return null;
    if (!showRuntimeBusinessRuleSimulatorMenu) return formEntityRowMenuProps;
    return {
      ...formEntityRowMenuProps,
      onContentTypesBusinessRules: () => setRuntimeBrSimulatorOpen(true),
      contentTypesBusinessRulesLabel: getT(
        TRANSLATION_KEYS.FORM_MENU_CONTENT_TYPES_AND_BUSINESS_RULES,
        language,
        defaultLang,
      ),
    };
  }, [
    formEntityRowMenuProps,
    showRuntimeBusinessRuleSimulatorMenu,
    language,
    defaultLang,
  ]);
  const processFlowEligible = useIsProcessFlowEligible(safeSchema?.id, safeSchema);
  const processFlowEnabled = processFlowEligible || processFlowForceCanSend;
  const currentUserId = useUserStore((s) => s.user?.id);
  const processFlowContextUserId =
    processFlowActingAsUserId?.trim() || currentUserId;
  const {
    contextData: processFlowContextData,
    canSend: processFlowCanSend,
    reloadContext: reloadProcessFlowContext,
  } = useProcessFlowCanSend(
    processFlowEnabled && editMode && hasFormEntityId ? safeSchema.id : null,
    processFlowEnabled && editMode && hasFormEntityId ? String(formEntityId) : null,
    currentUserId,
    undefined,
    { contextUserId: processFlowContextUserId },
  );
  const formDiscussionCount = useMemo(
    () => getDiscussionCount(formEntityRecord?.engagementCounts),
    [formEntityRecord?.engagementCounts],
  );
  const actionConfigs = useMemo(() => {
    const defaultActions: Array<'submit' | 'cancel' | 'reset'> = ['submit'];
    const actions = schema.actions || defaultActions;
    const actionsArray = Array.isArray(actions) ? actions : defaultActions;
    const filteredActions = actionsArray.filter((actionType) => {
      if (actionType === 'cancel' && (!showCancel || hasWizards)) return false;
      if (actionType === 'reset' && !showReset) return false;
      return true;
    });
    return filteredActions.map((actionType) =>
      getActionConfig(actionType, editMode, t),
    );
  }, [schema.actions, editMode, t, hasWizards, showCancel, showReset]);

  const contextValue: FormContextType = {
    state,
    actions: {
      setValue,
      setError,
      setTouched,
      validateField,
      validateForm,
      reset,
      submit,
      addRepeatingItem,
      removeRepeatingItem,
      getValues,
    },
    schema,
    registerDeferredField,
    unregisterDeferredField,
    markDirty,
  };

  // Expose latest submit to parent once — submit identity changes every keystroke (state.values dep).
  const submitRef = useLatestRef(submit);
  const validateForSubmitRef = useLatestRef(validateForSubmit);
  useEffect(() => {
    if (!onMount) return;
    const submitFn = Object.assign(
      () => submitRef.current(),
      { validate: () => validateForSubmitRef.current() },
    );
    onMount(submitFn as () => Promise<{ isValid: boolean; isIncomplete: boolean }>);
  }, [onMount]);

  const onFormStateChangeRef = useLatestRef(onFormStateChange);
  const onValuesChangeRef = useLatestRef(onValuesChange);
  const hasPendingRelations = useMemo(
    () =>
      Object.values(pendingRelations).some(
        (pending) => pending.selectedIds.length > 0 || pending.addedIds.length > 0,
      ),
    [pendingRelations],
  );
  useEffect(() => {
    onFormStateChangeRef.current?.({
      dirty: state.dirty || hasPendingRelations,
      isSubmitting: state.isSubmitting,
    });
  }, [state.dirty, state.isSubmitting, hasPendingRelations]);

  useEffect(() => {
    onValuesChangeRef.current?.(state.values);
  }, [state.values]);

  const formClasses = cn(
    'w-full space-y-6',
    schema.styling?.className,
    className
  );

  // Collapse/Expand all functions
  const collapseAll = useCallback(() => {
    const collapsed: Record<string, boolean> = {};
    activeFormSections.forEach(section => {
      collapsed[section.id] = false;
    });
    setExpandedSections(collapsed);
  }, [activeFormSections]);

  const expandAll = useCallback(() => {
    const expanded: Record<string, boolean> = {};
    activeFormSections.forEach(section => {
      expanded[section.id] = true;
    });
    setExpandedSections(expanded);
  }, [activeFormSections]);

  // Toggle individual section
  const toggleSection = useCallback((sectionId: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [sectionId]: !prev[sectionId]
    }));
  }, []);

  // Check if all sections are expanded or collapsed
  const allExpanded = useMemo(() => {
    return activeFormSections.every(section => expandedSections[section.id] === true);
  }, [activeFormSections, expandedSections]);

  const allCollapsed = useMemo(() => {
    return activeFormSections.every(section => expandedSections[section.id] === false);
  }, [activeFormSections, expandedSections]);

  // If this is rendered inside a form (FormDialog), don't create another form element
  const isInsideForm = typeof window !== 'undefined' &&
    document.getElementById('form-dialog-form')?.closest('form');

  const handleWizardNext = useCallback(async () => {
    if (skipWizardStepValidation || disabled) {
      setActiveWizardIndex((prev) => Math.min(prev + 1, displayWizards.length - 1));
      return;
    }
    if (activeWizardIndex === 0) {
      const systemValidation = validateSystemSectionFields({
        schema,
        values: state.values,
        contentTypeFieldUi,
        activeContentTypeId: effectiveActiveContentTypeId,
      });
      if (!systemValidation.isValid) {
        Object.entries(systemValidation.errors).forEach(([fieldName, error]) => {
          dispatch({ type: 'SET_ERROR', fieldName, error });
          dispatch({ type: 'SET_TOUCHED', fieldName, touched: true });
        });
        scrollToFirstFormError(systemValidation.errors);
        return;
      }
    }
    const sectionIds = new Set(currentWizardSections.map(s => s.id));
    const { isValid, newErrors } = await validateSectionsSubset(sectionIds);
    if (!isValid) {
      Object.entries(newErrors).forEach(([fieldName, error]) => {
        dispatch({ type: 'SET_ERROR', fieldName, error });
        dispatch({ type: 'SET_TOUCHED', fieldName, touched: true });
      });
      scrollToFirstFormError(newErrors);
      return;
    }

    currentWizardSections.forEach((section) => {
      if (section.isRepeatingSection && section.repeatingConfig && !section.repeatingConfig.targetSchema) {
        const items = state.values[section.id] || [];
        const sectionFields = safeSchema.fields.filter((f) => f.sectionId === section.id);
        items.forEach((item: Record<string, unknown>, itemIndex: number) => {
          sectionFields.forEach((field) => {
            const errorKey = `${section.id}[${itemIndex}].${field.name}`;
            if (!newErrors[errorKey] && state.errors[errorKey]) {
              dispatch({ type: 'SET_ERROR', fieldName: errorKey, error: '' });
            }
          });
        });
        return;
      }

      safeSchema.fields
        .filter((f) => f.sectionId === section.id)
        .forEach((field) => {
          if (!newErrors[field.name] && state.errors[field.name]) {
            dispatch({ type: 'SET_ERROR', fieldName: field.name, error: '' });
          }
        });
    });

    setActiveWizardIndex(prev => Math.min(prev + 1, displayWizards.length - 1));
  }, [
    skipWizardStepValidation,
    disabled,
    activeWizardIndex,
    schema,
    state.values,
    contentTypeFieldUi,
    effectiveActiveContentTypeId,
    currentWizardSections,
    validateSectionsSubset,
    displayWizards.length,
    safeSchema,
    state.errors,
  ]);

  const handleWizardPrevious = useCallback(() => {
    setActiveWizardIndex(prev => Math.max(0, prev - 1));
  }, []);

  const handleFieldBlur = useCallback(
    (fieldName: string) => {
      setTouched(fieldName, true);
    },
    [setTouched],
  );

  const handleFieldFocus = useCallback(() => {}, []);

  const sectionHandlersKey = useMemo(
    () => activeFormSections.map((s) => `${s.id}:${s.isRepeatingSection ? 1 : 0}`).join('|'),
    [activeFormSections],
  );

  const sectionHandlersById = useMemo(() => {
    const map: Record<
      string,
      {
        onToggleExpanded: () => void;
        onAddRepeatingItem?: () => void;
        onRemoveRepeatingItem?: (index: number) => void;
      }
    > = {};
    for (const section of activeFormSections) {
      const sid = section.id;
      const entry: (typeof map)[string] = {
        onToggleExpanded: () => toggleSection(sid),
      };
      if (section.isRepeatingSection) {
        entry.onAddRepeatingItem = () => addRepeatingItem(sid);
        entry.onRemoveRepeatingItem = (index: number) => removeRepeatingItem(sid, index);
      }
      map[sid] = entry;
    }
    return map;
  }, [sectionHandlersKey, activeFormSections, toggleSection, addRepeatingItem, removeRepeatingItem]);

  const renderSections = (sectionsToRender?: typeof safeSchema.sections) => {
    const list = (sectionsToRender ?? activeFormSections).filter((section) => section.inactive !== true);
    return list.map((section) => {
      const sectionHidden = Boolean(contentTypeSectionHiddenMap?.[section.id]);
      const isRelationBased = section.isRepeatingSection && section.repeatingConfig?.targetSchema;
      const enableBulkAi =
        isRelationBased && section.repeatingConfig?.enableAddWithAi === true;
      const pending = isRelationBased ? pendingRelations[section.id] : undefined;
      const handlers = sectionHandlersById[section.id];
      return (
        <AccordionFormSection
          key={section.id}
          section={section}
          schema={safeSchema}
          values={state.values}
          errors={state.errors}
          touched={state.touched}
          onChange={setValue}
          onSyncSectionValue={isRelationBased ? syncSectionValue : undefined}
          onBlur={handleFieldBlur}
          onFocus={handleFieldFocus}
          disabled={disabled}
          isExpanded={expandedSections[section.id] ?? (section.initialState !== 'collapsed')}
          onToggleExpanded={handlers?.onToggleExpanded}
          repeatingItems={section.isRepeatingSection ? (state.values[section.id] || []) : undefined}
          onAddRepeatingItem={handlers?.onAddRepeatingItem}
          onRemoveRepeatingItem={handlers?.onRemoveRepeatingItem}
          addItemError={section.isRepeatingSection ? addItemErrors[section.id] : undefined}
          refreshRelationsTrigger={isRelationBased ? refreshRelationsTrigger : undefined}
          isAddingItem={section.isRepeatingSection && relationModalState.isOpen && relationModalState.sectionId === section.id}
          pendingSelectedIds={pending?.selectedIds}
          pendingSelectedEntities={pending?.selectedEntities}
          pendingAddedIds={pending?.addedIds}
          pendingAddedEntities={pending?.addedEntities}
          onAddPendingSelected={isRelationBased ? (sid, ids, entities) => addPendingSelected(sid, ids, entities) : undefined}
          onRemovePending={isRelationBased ? removePending : undefined}
          onBulkAiItemsCreated={enableBulkAi ? handleBulkAiItemsCreated : undefined}
          annotationMode={annotationMode}
          onElementClick={onElementClick}
          annotatedFields={annotatedFields}
          contentTypeFieldUi={contentTypeFieldUi}
          contentTypeEditorChrome={contentTypeEditorChrome}
          contentTypeSectionHidden={sectionHidden}
          contentTypeSectionHasExplicitRule={Boolean(contentTypeExplicitRuleFlags?.sectionById[section.id])}
          contentTypeSectionRulePreview={sectionContentTypeRulePreviewMap?.[section.id] ?? null}
          contentTypeExplicitFieldRule={contentTypeExplicitRuleFlags?.fieldByFieldName ?? {}}
          highlightedFieldRuleMap={highlightedFieldRuleMap}
          systemSectionFieldNames={systemSectionFieldNames}
        />
      );
    });
  };

  // Aggregated validation alert: list missing/invalid fields instead of a bare "required" message
  const validationErrorSummary = useMemo(() => {
    const requiredFieldMessage = t(
      TRANSLATION_KEYS.MESSAGE_FIELD_REQUIRED,
      'This field is required',
    );
    return buildFormValidationErrorSummary({
      errors: state.errors,
      schema: safeSchema,
      values: state.values as Record<string, unknown>,
      language,
      defaultLang,
      requiredFieldMessage,
      requiredFieldsTitle: t(
        TRANSLATION_KEYS.MESSAGE_REQUIRED_FIELDS_MISSING,
        'Required fields are missing',
      ),
      validationErrorsTitle: t(
        TRANSLATION_KEYS.MESSAGE_VALIDATION_ERRORS_SUMMARY,
        'Please fix the following fields',
      ),
      translate: t,
      itemLabelPrefix: (itemIndex) =>
        `${t(TRANSLATION_KEYS.LABEL_ITEM, 'Item')} ${itemIndex + 1}`,
    });
  }, [state.errors, state.values, safeSchema, language, defaultLang, t]);

  const firstValidationError = validationErrorSummary.message;
  const firstValidationErrorSubtitle = validationErrorSummary.subtitle;

  // Task-inbox / forced send must show even when bindings eligibility has not
  // hydrated yet (row Send already proved the user can act on this instance).
  const showProcessFlowSend =
    editMode &&
    hasFormEntityId &&
    Boolean(currentUserId) &&
    (processFlowForceCanSend || (processFlowEligible && processFlowCanSend));

  const processFlowSendButton =
    showProcessFlowSend && currentUserId ? (
      <ProcessFlowSendButton
        schemaId={safeSchema.id}
        instanceId={String(formEntityId)}
        currentUserId={currentUserId}
        actingAsUserId={processFlowActingAsUserId}
        preferredHumanTaskId={processFlowPreferredHumanTaskId}
        variant="compact"
        recordValuesOverride={(state.values ?? {}) as Record<string, unknown>}
        beforeOpen={async () => {
          const result = await validateForSubmitRef.current();
          return result.isValid && !result.isIncomplete;
        }}
        beforeSend={async () => {
          // Read-only lock: validate against merged process/role content types, but do not CRM-save.
          if (disabled) {
            const result = await validateForSubmitRef.current();
            return result.isValid && !result.isIncomplete;
          }
          const result = await submitRef.current({ validationIntent: 'send' });
          return result.isValid && !result.isIncomplete;
        }}
        onSent={() => {
          void reloadProcessFlowContext();
          onProcessFlowSent?.();
        }}
      />
    ) : null;

  const rootHiddenFormulaFields = useMemo(() => {
    const repeatingSectionIds = new Set(
      (safeSchema.sections ?? [])
        .filter((section) => section.isRepeatingSection)
        .map((section) => section.id),
    );
    return (safeSchema.fields ?? []).filter(
      (field) => !field.sectionId || !repeatingSectionIds.has(field.sectionId),
    );
  }, [safeSchema.sections, safeSchema.fields]);

  // Portal slot inside the sticky actions bar (e.g. letter-template editor toolbar).
  const [toolbarSlotEl, setToolbarSlotEl] = useState<HTMLDivElement | null>(null);
  const [toolbarSlotRequests, setToolbarSlotRequests] = useState(0);
  const requestToolbarSlot = useCallback(() => {
    setToolbarSlotRequests((n) => n + 1);
    return () => setToolbarSlotRequests((n) => Math.max(0, n - 1));
  }, []);
  const toolbarSlotContextValue = useMemo<FormToolbarSlotContextValue>(
    () => ({ slotEl: toolbarSlotEl, requestSlot: requestToolbarSlot }),
    [toolbarSlotEl, requestToolbarSlot],
  );

  const formContent = !showContentTypeSecuredForm ? (
    <FormModalSkeleton />
  ) : (
    <>
      <HiddenFormulaFields
        fields={rootHiddenFormulaFields}
        values={state.values}
        onChange={setValue}
        disabled={disabled}
      />
      {children || (
        <>
          {!hideActions ? (
            <FormStickyActionsShell
              showToolbarSlot={toolbarSlotRequests > 0}
              toolbarSlotRef={setToolbarSlotEl}
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
                {/* Fill With AI Button - Only show in create mode */}
                <TooltipProvider>
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
                    {discussionConfig && (() => {
                      const discussionCount = formDiscussionCount;
                      const discussionLabel = getT(TRANSLATION_KEYS.DISCUSSION_TITLE_DIALOG, language, defaultLang);
                      const showCount = discussionCount > 0;
                      const countLabel = discussionCount > 99 ? '99+' : String(discussionCount);
                      return (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="relative inline-flex shrink-0">
                              <Button
                                type="button"
                                variant="squareSky"
                                size="icon"
                                onClick={() => setIsDiscussionsOpen(true)}
                                aria-label={
                                  showCount
                                    ? `${discussionLabel} (${discussionCount})`
                                    : discussionLabel
                                }
                              >
                                <MessageCircle className="h-5 w-5" />
                              </Button>
                              {showCount ? (
                                <span className="pointer-events-none absolute -end-1 -top-1 z-10 flex h-4 min-w-4 items-center justify-center rounded-full bg-sky-100 px-1 text-[9px] font-semibold leading-none tabular-nums text-sky-800 shadow-sm ring-2 ring-white dark:bg-sky-500/30 dark:text-sky-100 dark:ring-slate-900">
                                  {countLabel}
                                </span>
                              ) : null}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="bottom">
                            <span>{discussionLabel}</span>
                          </TooltipContent>
                        </Tooltip>
                      );
                    })()}
                    {onTimesheets ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="relative inline-flex shrink-0">
                            <Button
                              type="button"
                              variant="squareSky"
                              size="icon"
                              onClick={onTimesheets}
                              aria-label={timesheetsLabel}
                            >
                              <Clock className="h-5 w-5" />
                            </Button>
                          </span>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">
                          <span>{timesheetsLabel}</span>
                        </TooltipContent>
                      </Tooltip>
                    ) : null}
                    {processFlowEnabled && editMode && hasFormEntityId ? (
                      <ProcessFlowTaskTypeActions
                        schemaId={safeSchema.id}
                        instanceId={String(formEntityId)}
                        currentUserId={currentUserId}
                        contextData={processFlowContextData}
                        canSend={processFlowCanSend || processFlowForceCanSend}
                        onRefresh={() => reloadProcessFlowContext()}
                        variant="compact"
                        showLists={false}
                        actingAsUserId={processFlowActingAsUserId}
                      />
                    ) : null}
                    {!editMode && safeSchema.allowFillWithAi === true && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="inline-flex">
                            <Button
                              type="button"
                              variant="square"
                              size="icon"
                              onClick={() => setIsFormFillerOpen(true)}
                              disabled={disabled}
                              className="md:hidden"
                            >
                              <Sparkles className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="link"
                              onClick={() => setIsFormFillerOpen(true)}
                              disabled={disabled}
                              className="hidden md:inline-flex gap-2 text-xs"
                            >
                              <Sparkles className="h-4 w-4" />
                              <span>{getT(TRANSLATION_KEYS.BUTTON_FILL_WITH_AI, language, defaultLang)}</span>
                            </Button>
                          </span>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">
                          <span>{getT(TRANSLATION_KEYS.BUTTON_FILL_WITH_AI, language, defaultLang)}</span>
                        </TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                </TooltipProvider>

                <TooltipProvider>
                  <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 sm:gap-2 ms-auto">
                    {hasWizards ? (
                      <WizardViewSwitcher
                        value={wizardViewMode}
                        onChange={setWizardViewMode}
                        wizardLabel={getT(TRANSLATION_KEYS.WIZARD_VIEW_WIZARD, language, defaultLang)}
                        allInOneLabel={getT(TRANSLATION_KEYS.WIZARD_VIEW_ALL_IN_ONE, language, defaultLang)}
                        className="me-0.5 sm:me-1"
                      />
                    ) : null}
                    {actionConfigs.length > 0 && actionConfigs.map((config) => {
                      if (config.type === 'submit') {
                        const submitLabel = resolveDisplayLabel(config.label, language, defaultLang);
                        const submitAndCloseLabel = editMode
                          ? getT(TRANSLATION_KEYS.BUTTON_UPDATE_AND_CLOSE, language, defaultLang)
                          : getT(TRANSLATION_KEYS.BUTTON_SAVE_AND_CLOSE, language, defaultLang);
                        const formHasChanges = editFormHasChanges({
                          dirty: state.dirty,
                          hasPendingRelations,
                        });
                        const submitDisabled =
                          disabled ||
                          state.isSubmitting ||
                          (editMode && !formHasChanges);
                        const runSubmit = (closeAfter: boolean) => {
                          // Main Save/Update always keeps the form open; only menu "and close" closes.
                          void submit({ closeOnSuccess: closeAfter });
                        };
                        return (
                          <span
                            key={config.type}
                            className="inline-flex"
                            title={
                              disabled && submitDisabledReason
                                ? submitDisabledReason
                                : undefined
                            }
                          >
                            <SplitButton
                              options={[
                                {
                                  label: submitLabel,
                                  icon: <Save className="h-4 w-4" strokeWidth={2.25} />,
                                },
                                {
                                  label: submitAndCloseLabel,
                                  icon: <FileCheck className="h-4 w-4" strokeWidth={2.25} />,
                                },
                              ]}
                              defaultIndex={0}
                              selectionMode="sticky"
                              size="md"
                              variant="solid"
                              align="end"
                              side="bottom"
                              radius={999}
                              menuRadius={18}
                              loading={state.isSubmitting}
                              disabled={submitDisabled && !state.isSubmitting}
                              className="shrink-0"
                              onAction={() => {
                                runSubmit(false);
                              }}
                              onSelect={(_option, index) => {
                                runSubmit(index === 1);
                              }}
                            />
                          </span>
                        );
                      } else if (config.type === 'cancel') {
                        const cancelLabel = resolveDisplayLabel(config.label, language, defaultLang);
                        return (
                          <Tooltip key={config.type}>
                            <TooltipTrigger asChild>
                              <span className="inline-flex">
                                <Button
                                  type="button"
                                  variant="square"
                                  size="icon"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    handleCancel();
                                  }}
                                  className="md:hidden"
                                >
                                  {config.icon}
                                </Button>
                                <Button
                                  type="button"
                                  variant={config.variant}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    handleCancel();
                                  }}
                                  className="hidden md:inline-flex gap-2 text-xs"
                                >
                                  {config.icon}
                                  <span>{cancelLabel}</span>
                                </Button>
                              </span>
                            </TooltipTrigger>
                            <TooltipContent side="bottom">
                              <span>{cancelLabel}</span>
                            </TooltipContent>
                          </Tooltip>
                        );
                      } else if (config.type === 'reset') {
                        const resetLabel = resolveDisplayLabel(config.label, language, defaultLang);
                        return (
                          <Tooltip key={config.type}>
                            <TooltipTrigger asChild>
                              <span className="inline-flex">
                                <Button
                                  type="button"
                                  variant="square"
                                  size="icon"
                                  onClick={reset}
                                  disabled={disabled}
                                  className="md:hidden"
                                >
                                  {config.icon}
                                </Button>
                                <Button
                                  type="button"
                                  variant={config.variant}
                                  onClick={reset}
                                  disabled={disabled}
                                  className="hidden md:inline-flex gap-2 text-xs"
                                >
                                  {config.icon}
                                  <span>{resetLabel}</span>
                                </Button>
                              </span>
                            </TooltipTrigger>
                            <TooltipContent side="bottom">
                              <span>{resetLabel}</span>
                            </TooltipContent>
                          </Tooltip>
                        );
                      }
                      return null;
                    })}

                    {processFlowSendButton}

                  {formEntityRowMenuPropsWithBr ? (
                    <EntityRowActionsCell
                      schema={safeSchema}
                      data={formEntityRecord}
                      inlineActionIconDensity="compact"
                      className="gap-1.5 sm:gap-2"
                      menuProps={formEntityRowMenuPropsWithBr}
                    />
                  ) : null}

                  {/* Create mode only: quick actions + business-rule viewer (edit mode folds BR into EntityRowActionsCell). */}
                  {!formEntityRowMenuPropsWithBr &&
                  (showRuntimeBusinessRuleSimulatorMenu || formHeaderQuickActions.length > 0) ? (
                    <Popover open={runtimeBrMenuPopoverOpen} onOpenChange={setRuntimeBrMenuPopoverOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          type="button"
                          variant="square"
                          size="icon"
                          className={HEADER_SQUARE_SURFACE_CLASS}
                          aria-label={getT(TRANSLATION_KEYS.ACTION_MORE_ACTIONS, language, defaultLang)}
                        >
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        align="end"
                        className={cn(
                          'mt-2 me-2 w-80 overflow-hidden rounded-xl border border-slate-200/80 p-2',
                          'bg-white/95 shadow-[0_1px_2px_rgba(15,23,42,0.05),0_18px_40px_-18px_rgba(15,23,42,0.35)] backdrop-blur-sm',
                          'dark:border-white/[0.1] dark:bg-[#14101c]/96 dark:shadow-none',
                        )}
                      >
                        <div className="flex flex-col gap-1.5">
                          {formHeaderQuickActions.length > 0 ? (
                            <DynamicQuickActions
                              actions={formHeaderQuickActions}
                              schema={safeSchema}
                              data={referenceEntityData ?? state.values ?? {}}
                              disableAnimation
                              className="space-y-0"
                              hideContainerCard
                              onActionClick={() => {
                                setRuntimeBrMenuPopoverOpen(false);
                              }}
                            />
                          ) : null}
                          {formHeaderQuickActions.length > 0 &&
                          showRuntimeBusinessRuleSimulatorMenu ? (
                            <div
                              className="mx-1 my-0.5 h-px shrink-0 bg-gradient-to-r from-transparent via-slate-200 to-transparent dark:via-white/10"
                              role="separator"
                            />
                          ) : null}
                          {showRuntimeBusinessRuleSimulatorMenu ? (
                            <Button
                              type="button"
                              variant="ghost"
                              className={cn(
                                'group h-auto min-h-10 w-full justify-start gap-2.5 rounded-lg border border-transparent px-3 py-2.5 text-start',
                                'hover:border-slate-200/80 hover:bg-gradient-to-br hover:from-violet-50/70 hover:to-orange-50/35',
                                'dark:hover:border-white/10 dark:hover:from-violet-500/15 dark:hover:to-orange-400/10',
                              )}
                              onClick={() => {
                                setRuntimeBrMenuPopoverOpen(false);
                                setRuntimeBrSimulatorOpen(true);
                              }}
                            >
                              <span
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-violet-100 via-fuchsia-50 to-orange-50 text-violet-700 ring-1 ring-violet-200/70 dark:from-violet-500/25 dark:via-violet-500/10 dark:to-orange-400/15 dark:text-violet-100 dark:ring-white/12"
                                aria-hidden
                              >
                                <FlaskConical className="h-3.5 w-3.5" />
                              </span>
                              <span className="min-w-0 flex-1 text-xs font-semibold leading-snug tracking-tight text-slate-800 dark:text-slate-100">
                                {getT(TRANSLATION_KEYS.FORM_MENU_CONTENT_TYPES_AND_BUSINESS_RULES, language, defaultLang)}
                              </span>
                            </Button>
                          ) : null}
                        </div>
                      </PopoverContent>
                    </Popover>
                  ) : null}
                  </div>
                </TooltipProvider>

              </div>
            </FormStickyActionsShell>
          ) : showProcessFlowSend ? (
            <FormStickyActionsShell compact>
              {processFlowSendButton}
            </FormStickyActionsShell>
          ) : null}

          {formLeadingToolbar}

          {/* Incomplete Badge - shown when form is saved but incomplete, only after submit */}
          {isIncomplete && hasSubmitted && (
            <div className="mb-2">
              <FormAlert
                type="warning"
                message="Form saved but incomplete"
                subtitle={
                  incompleteSections.length > 0
                    ? `Please add at least one item to the following section${incompleteSections.length > 1 ? 's' : ''}: ${incompleteSections.join(', ')}. The form will remain open until all requirements are met.`
                    : "Please complete all required sections to finish. The form will remain open until all requirements are met."
                }
                onDismiss={undefined}
                dismissible={false}
              />
            </div>
          )}

          {/* Message Alert - shown only when there's a message and no blocking errors */}
          {message && !(error || firstValidationError) && !isIncomplete && (
            <div className="mb-2">
              <FormAlert
                type="info"
                message={message}
                onDismiss={onErrorDismiss}
                dismissible={!!onErrorDismiss}
              />
            </div>
          )}

          {/* Error Alert - shown when there's an error or validation issue */}
          {(error || firstValidationError) && (
            <div ref={errorAlertRef} className="mb-2">
              <FormAlert
                type="error"
                message={error || firstValidationError}
                subtitle={
                  error
                    ? message || undefined
                    : firstValidationErrorSubtitle
                }
                onDismiss={error ? onErrorDismiss : undefined}
                dismissible={!!error}
                statusCode={error ? errorStatusCode : undefined}
                action={
                  (() => {
                    const errorMessage = (error || firstValidationError || '').toLowerCase();
                    return errorMessage.includes('company id is required') ||
                      errorMessage.includes('cannot create records when') ||
                      errorMessage.includes('please select a company') ||
                      errorMessage.includes('please select a specific company');
                  })() ? (
                    <div className="flex flex-col gap-2">
                      <p className="text-xs font-medium opacity-80">Select a company:</p>
                      <CompanySelector />
                    </div>
                  ) : undefined
                }
              />
            </div>
          )}

          {discussionConfig && isDiscussionsOpen && (
            <DiscussionsDialog
              isOpen={isDiscussionsOpen}
              onOpenChange={setIsDiscussionsOpen}
              config={discussionConfig}
            />
          )}

          {safeSchema?.id && hasFormEntityId && isAuditTrailOpen ? (
            <AuditTrailDialog
              isOpen={isAuditTrailOpen}
              onOpenChange={setIsAuditTrailOpen}
              schemaId={safeSchema.id}
              instanceId={String(formEntityId)}
              schema={safeSchema}
            />
          ) : null}

          {timesheetsDialog}

          {/* Wizard block: stepper + slide content; panels stay mounted after first visit */}
          {hasWizards ? (
            <div className="flex w-full min-w-0 flex-col items-stretch pt-1 pb-6">
              {(hasWizardPanelMounted || wizardViewMode === 'wizard') ? (
                <div
                  className={cn(
                    FORM_WIZARD_SHELL,
                    wizardViewMode !== 'wizard' && 'hidden',
                  )}
                  aria-hidden={wizardViewMode !== 'wizard'}
                >
                  <div className="mb-2 w-full min-w-0">
                    <WizardStepper
                      wizards={displayWizards}
                      activeIndex={activeWizardIndex}
                      onSelect={setActiveWizardIndex}
                      wizardHasError={wizardHasError}
                      language={language}
                      defaultLang={defaultLang}
                      contentTypeEditorChrome={contentTypeEditorChrome}
                      wizardContentTypeHints={wizardContentTypeHints}
                    />
                  </div>

                  {(safeSchema.sections.length > 0) && schema?.isCollapsibleSections !== false && !hideCollapseExpandButtons && (
                    <TooltipProvider>
                      <div className="flex justify-end mb-4 w-full">
                        <ExpandCollapseControls
                          onExpandAll={expandAll}
                          onCollapseAll={collapseAll}
                          expandDisabled={allExpanded || disabled}
                          collapseDisabled={allCollapsed || disabled}
                          variant="outline"
                          size="sm"
                          showLabels={true}
                        />
                      </div>
                    </TooltipProvider>
                  )}

                  <div className="space-y-4 w-full min-w-0">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={activeWizardIndex}
                        initial={{ opacity: 0, x: 24 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -24 }}
                        transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
                        className="space-y-4"
                      >
                        {activeWizardIndex === 0 && formBeforeSections ? (
                          <div className="mb-4 w-full min-w-0">{formBeforeSections}</div>
                        ) : null}
                        {activeWizardIndex === 0 && (
                          <FormSystemSection
                            schema={schema}
                            values={state.values}
                            errors={state.errors}
                            touched={state.touched}
                            onChange={setValue}
                            onBlur={(fieldName: string) => setTouched(fieldName, true)}
                            disabled={disabled}
                            highlightedFieldNames={highlightedFieldNames}
                            activeContentTypeId={effectiveActiveContentTypeId}
                            processFlowInitiatorUserId={
                              processFlowContextData?.initiatorUserId ??
                              processFlowContextData?.sidecar?.initiatorUserId ??
                              null
                            }
                            processFlowActingUserId={processFlowContextUserId}
                            contentTypeEditorChrome={contentTypeEditorChrome}
                            contentTypeExplicitFieldRule={contentTypeExplicitRuleFlags?.fieldByFieldName}
                            contentTypeSectionHasExplicitRule={Boolean(contentTypeExplicitRuleFlags?.sectionById['system-section'])}
                          />
                        )}
                        {renderSections(currentWizardSections)}
                      </motion.div>
                    </AnimatePresence>
                    <div className="flex items-center justify-between gap-3 border-t border-slate-300/60 pt-4 dark:border-slate-700/80">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={handleWizardPrevious}
                        disabled={activeWizardIndex === 0}
                        className="flex h-9 w-auto min-w-20 shrink-0 items-center justify-center rounded-full px-3 text-slate-700 shadow-none hover:bg-white/80 hover:shadow-none focus:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 dark:text-slate-200 dark:hover:bg-slate-900/60"
                      >
                        <span className="flex max-w-full items-center gap-1 truncate text-xs font-medium">
                          <ChevronRight className="h-3 w-3 rotate-180 transition-transform rtl:rotate-0" />
                          {getT(TRANSLATION_KEYS.WIZARD_PREVIOUS, language, defaultLang)}
                        </span>
                      </Button>
                      <Button
                        type="button"
                        variant="default"
                        onClick={handleWizardNext}
                        disabled={activeWizardIndex >= displayWizards.length - 1}
                        className="flex h-9 w-auto min-w-20 shrink-0 items-center justify-center rounded-full bg-slate-800 px-3 text-white shadow-none hover:bg-slate-700 hover:shadow-none focus:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
                      >
                        <span className="flex max-w-full items-center gap-1 truncate text-xs font-medium">
                          {getT(TRANSLATION_KEYS.WIZARD_NEXT, language, defaultLang)}
                          <ChevronRight className="h-3 w-3 rotate-0 transition-transform rtl:rotate-180" />
                        </span>
                      </Button>
                    </div>
                  </div>
                </div>
              ) : null}

              {(hasAllInOnePanelMounted || wizardViewMode === 'all') ? (
                <div
                  className={cn('w-full', wizardViewMode !== 'all' && 'hidden')}
                  aria-hidden={wizardViewMode !== 'all'}
                >
                  {(safeSchema.sections.length > 0) && schema?.isCollapsibleSections !== false && !hideCollapseExpandButtons && (
                    <TooltipProvider>
                      <div className="flex justify-end mb-4">
                        <ExpandCollapseControls
                          onExpandAll={expandAll}
                          onCollapseAll={collapseAll}
                          expandDisabled={allExpanded || disabled}
                          collapseDisabled={allCollapsed || disabled}
                          variant="outline"
                          size="sm"
                          showLabels={true}
                        />
                      </div>
                    </TooltipProvider>
                  )}

                  <div className="space-y-4">
                    <FormSystemSection
                      schema={schema}
                      values={state.values}
                      errors={state.errors}
                      touched={state.touched}
                      onChange={setValue}
                      onBlur={(fieldName: string) => setTouched(fieldName, true)}
                      disabled={disabled}
                      highlightedFieldNames={highlightedFieldNames}
                      activeContentTypeId={effectiveActiveContentTypeId}
                      processFlowInitiatorUserId={
                        processFlowContextData?.initiatorUserId ??
                        processFlowContextData?.sidecar?.initiatorUserId ??
                        null
                      }
                      processFlowActingUserId={processFlowContextUserId}
                      contentTypeEditorChrome={contentTypeEditorChrome}
                      contentTypeExplicitFieldRule={contentTypeExplicitRuleFlags?.fieldByFieldName}
                      contentTypeSectionHasExplicitRule={Boolean(contentTypeExplicitRuleFlags?.sectionById['system-section'])}
                    />

                    {displayWizards.map((wizard) => {
                      const wizardLabel =
                        resolveFromTranslationsArray(wizard.title, language, defaultLang) || wizard.id;
                      const wizardSections = sectionsByWizardId.get(wizard.id) ?? [];
                      return (
                        <div key={wizard.id} className="space-y-4">
                          <EndLine
                            label={wizardLabel}
                            setUppercase={false}
                            iconName={wizard.icon ?? 'Circle'}
                          />
                          {renderSections(wizardSections)}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
          <>
          {/* Collapse/Expand All Buttons (no wizards) */}
          {(safeSchema.sections.length > 0) && schema?.isCollapsibleSections !== false && !hideCollapseExpandButtons && (
            <TooltipProvider>
              <div className="flex justify-end mb-4">
                <ExpandCollapseControls
                  onExpandAll={expandAll}
                  onCollapseAll={collapseAll}
                  expandDisabled={allExpanded || disabled}
                  collapseDisabled={allCollapsed || disabled}
                  variant="outline"
                  size="sm"
                  showLabels={true}
                />
              </div>
            </TooltipProvider>
          )}

          <div className="space-y-4">
            {formBeforeSections ? (
              <div className="w-full min-w-0">{formBeforeSections}</div>
            ) : null}
            <FormSystemSection
              schema={schema}
              values={state.values}
              errors={state.errors}
              touched={state.touched}
              onChange={setValue}
              onBlur={(fieldName: string) => setTouched(fieldName, true)}
              disabled={disabled}
              highlightedFieldNames={highlightedFieldNames}
              activeContentTypeId={effectiveActiveContentTypeId}
              processFlowInitiatorUserId={
                processFlowContextData?.initiatorUserId ??
                processFlowContextData?.sidecar?.initiatorUserId ??
                null
              }
              processFlowActingUserId={processFlowContextUserId}
              contentTypeEditorChrome={contentTypeEditorChrome}
              contentTypeExplicitFieldRule={contentTypeExplicitRuleFlags?.fieldByFieldName}
              contentTypeSectionHasExplicitRule={Boolean(contentTypeExplicitRuleFlags?.sectionById['system-section'])}
            />
            {/* When no wizards are defined, render all sections directly below the system section */}
            {renderSections()}
          </div>
          </>
          )}
        </>
      )}

      {/* FormModal for relation-based repeating sections */}
      {relationModalState.isOpen && relationModalState.targetSchema && (
        <FormModal
          schemaId={relationModalState.targetSchema}
          mode="create"
          crudSourceParentSchemaId={safeSchema.id}
          crudSourceParentInstanceId={
            state.values?.id != null ? String(state.values.id) : undefined
          }
          stampCrudSourceOnCreate={
            (safeSchema.sections?.find((s) => s.id === relationModalState.sectionId)
              ?.repeatingConfig?.addType || 'addOnly') === 'addOnly'
          }
          enrichData={(formData) => {
            // Inherit companyId from parent entity for better UX & data integrity
            const parentCompanyId = state.values?.companyId;
            if (parentCompanyId && !formData.companyId) {
              return { ...formData, companyId: String(parentCompanyId) };
            }
            return formData;
          }}
          onSuccess={async (createdEntity) => {
            await linkCreatedRelationChild(createdEntity, { closeModal: true });
          }}
          onIncompleteSave={async (createdEntity) => {
            // Keep modal open for incomplete saves; still create the parent edge now.
            await linkCreatedRelationChild(createdEntity, { closeModal: false });
          }}
          onClose={() => {
            setRelationModalState({ isOpen: false, sectionId: '' });
          }}
        />
      )}
    </>
  );

  const graphDesignerFormValue = useMemo(
    () => ({
      referenceSchemaId: safeSchema.id,
      referenceInstanceId:
        state.values?.id != null && String(state.values.id).trim() !== ''
          ? String(state.values.id)
          : null,
    }),
    [safeSchema.id, state.values?.id],
  );

  return (
    <>
      <FormContext.Provider value={contextValue}>
        <GraphDesignerFormProvider value={graphDesignerFormValue}>
          <WhiteboardDesignerFormProvider value={graphDesignerFormValue}>
          <FormToolbarSlotProvider value={toolbarSlotContextValue}>
          {typeof window !== 'undefined' && document.getElementById('form-dialog-form') ? (
            <div
              className={formClasses}
              {...props}
            >
              {formContent}
            </div>
          ) : (
            <form
              className={formClasses}
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
              {...props}
            >
              {formContent}
            </form>
          )}
          </FormToolbarSlotProvider>
          </WhiteboardDesignerFormProvider>
        </GraphDesignerFormProvider>
      </FormContext.Provider>

      <Modal
        isOpen={runtimeBrSimulatorOpen}
        onClose={() => setRuntimeBrSimulatorOpen(false)}
        title={getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_SIMULATE_TITLE, language, defaultLang)}
        description={getT(TRANSLATION_KEYS.FORM_RUNTIME_CONTENT_TYPE_RULES_MODAL_DESC, language, defaultLang)}
        size="xl"
        showCloseButton={false}
        enableMaximize
      >
        {runtimeBrSimulatorOpen ? (
          <React.Suspense
            fallback={
              <div className="flex justify-center py-12 text-sm text-slate-500 dark:text-slate-400">Loading…</div>
            }
          >
            <LazyBusinessRuleContentTypeSimulator
              readonly
              schema={safeSchema}
              formSnapshot={(state.values ?? {}) as FormData}
              rulesById={runtimeSimulatorRulesById}
              rulesListIds={runtimeSimulatorRulesListIds}
              ruleLabels={runtimeSimulatorRuleLabels}
              rulesLoadState={runtimeSimulatorRulesLoadState}
              mergedActiveContentTypeIds={runtimeSimulatorMergedActiveIds}
            />
          </React.Suspense>
        ) : null}
      </Modal>

      {/* AI Form Filler Dialog */}
      {safeSchema.allowFillWithAi === true ? (
        <AiFormFillerDialog
          isOpen={isFormFillerOpen}
          onClose={() => setIsFormFillerOpen(false)}
          schema={schema}
          formData={state.values}
          setValue={setValue}
          onFillComplete={(data) => {
            // Form fields are already populated by the dialog
            setIsFormFillerOpen(false);
          }}
        />
      ) : null}

      {/* Go to Top Button */}
      {!hideGoToTopButton && (
        <GoToTopForm
          threshold={100}
          scrollContainerSelector='[data-scroll-container="form-modal-body"], [data-scroll-container="form-dialog-scroll"]'
        />
      )}
    </>
  );
};

SchemaFormWrapper.displayName = 'SchemaFormWrapper';

const LazyBusinessRuleContentTypeSimulator = React.lazy(async () => {
  const mod = await import(
    '@/gradian-ui/form-builder/form-elements/content-type-editor/BusinessRuleContentTypeSimulator'
  );
  return { default: mod.BusinessRuleContentTypeSimulator };
});
