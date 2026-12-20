'use client';

import React from 'react';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { SchemaFormWrapper } from './FormLifecycleManager';
import { useFormModal, UseFormModalOptions, FormModalMode } from '../hooks/use-form-modal';
import { FormAlert } from '@/components/ui/form-alert';
import { FormModalSkeleton } from './FormModalSkeleton';
import { FormSubmitOverlay } from './FormSubmitOverlay';
import { cn } from '@/lib/utils';
import { useIsProcessFlowEligible } from '@/domains/process-flow/hooks/useProcessFlowEligibility';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { ProcessFlowInstanceContext } from '@/gradian-ui/process-flow-admin/components/ProcessFlowInstanceContext';
import { ProcessFlowChildTasksAccordion } from '@/gradian-ui/process-flow-admin/components/ProcessFlowTaskTypeActions';
import { useProcessFlowCanSend } from '@/gradian-ui/process-flow-admin/hooks/use-process-flow-can-send';
import { useProcessFlowRecordEditAccess } from '@/gradian-ui/process-flow-admin/hooks/use-process-flow-record-edit-access';
import { useProcessFlowStepDetailDrawer } from '@/gradian-ui/process-flow-admin/hooks/use-process-flow-step-detail-drawer';
import { useUserStore } from '@/stores/user.store';
import { getValueByRole } from '@/gradian-ui/data-display/utils';
import { getPrimaryDisplayString, hasDisplayValue } from '@/gradian-ui/data-display/utils/value-display';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { replaceDynamicContext, replaceDynamicContextInObject } from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import { buildRatingMetricsPayload } from '@/gradian-ui/shared/domain/utils/build-rating-metrics-payload.util';
import {
  fetchRatingParameterDefinitions,
  getLastRatingDefinitionsCache,
  resolveRatingParameterGroupIdFromParentSchema,
} from '@/gradian-ui/form-builder/form-elements/utils/fetch-rating-parameter-definitions';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { FormDialogErrorBoundary } from './FormDialogErrorBoundary';
import {
  FormStickyPanelPortalHost,
  FormStickyPanelProvider,
  useFormStickyPanel,
} from '@/gradian-ui/process-flow-admin/utils/form-sticky-panel.context';
import {
  FormModalDismissLockProvider,
  useFormModalDismissLock,
} from '@/gradian-ui/form-builder/utils/form-modal-dismiss-lock.context';
import { Button } from '@/components/ui/button';
import { useProcessFlowT } from '@/gradian-ui/process-flow-admin/hooks/use-process-flow-t';
import { processFlowTranslationKeys } from '@/gradian-ui/shared/translations/process-flow';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getSchemaTranslatedSingularName } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { ConfirmationMessage } from '../form-elements/components/ConfirmationMessage';
import { CopyContent } from '../form-elements/components/CopyContent';
import { resolveEntityCodeDisplayValue } from '@/gradian-ui/data-display/utils/entity-code-display.util';
import { resolveRecordDueDateValue } from '@/gradian-ui/data-display/utils/due-date-visibility.util';
import { formModalDevLog, formModalRenderWarn } from '@/gradian-ui/form-builder/utils/form-modal-dev-log';
import {
  CrudSourceParentSection,
  type CrudSourceParentAccess,
} from '@/gradian-ui/data-display/components/CrudSourceParentSection';
import {
  isCrudSourceChildSchema,
  parseCrudSourceInstanceStamp,
} from '@/gradian-ui/schema-manager/utils/crud-source-schema.util';
import dynamic from 'next/dynamic';

const NestedParentFormModal = dynamic(
  () =>
    import('./FormModal').then((m) => ({
      default: m.FormModal,
    })),
  { ssr: false },
);
import {
  commitStableFormModalInitialValues,
  createStableInitialValuesCache,
  readEntityContentRevision,
  resolveFormModalInitialValuesInput,
  shouldReuseStableFormModalInitialValues,
} from '@/gradian-ui/form-builder/utils/form-modal-initial-values-stable.util';
import { resolveActionFormCallApiQuickAction } from '@/gradian-ui/form-builder/utils/action-form-call-api-defaults';
import { isNextPublicDebugFormModalEnabled } from '@/gradian-ui/shared/utils/next-public-env-flags';
import {
  FORM_MODAL_BODY,
  FORM_MODAL_HEADER_ICON_WELL,
} from '@/gradian-ui/form-builder/utils/form-chrome-styles';

const EXCLUDED_TITLE_ROLES = new Set(['code', 'subtitle', 'description']);

const getEntityDisplayTitle = (
  schema?: FormSchema,
  data?: Record<string, any>
): string | null => {
  if (!schema || !data) {
    return null;
  }

  if (schema.fields?.some((field) => field.role === 'title')) {
    const titleByRole = getValueByRole(schema, data, 'title');
    if (typeof titleByRole === 'string' && titleByRole.trim() !== '') {
      return titleByRole;
    }
  }

  const filtered = schema.fields?.filter(
    (field) =>
      field.component === 'text' &&
      (!field.role || !EXCLUDED_TITLE_ROLES.has(field.role)) &&
      hasDisplayValue(data[field.name])
  ) ?? [];
  const textFields = [...filtered].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

  if (textFields.length > 0) {
    const firstField = textFields[0];
    const value = data[firstField.name];
    const primary = getPrimaryDisplayString(value);
    if (primary) {
      return primary;
    }
    if (value !== null && value !== undefined) {
      const stringValue = String(value).trim();
      if (stringValue !== '') {
        return stringValue;
      }
    }
  }

  const fallback =
    data.name ??
    data.title ??
    data.id ??
    null;

  return fallback ? String(fallback) : null;
};

export interface FormModalProps extends UseFormModalOptions {
  /**
   * Schema ID for the form
   */
  schemaId?: string;
  
  /**
   * Entity ID (required for edit mode)
   */
  entityId?: string;
  
  /**
   * Form mode: 'create' or 'edit'
   * @default 'create'
   */
  mode?: FormModalMode;
  
  /**
   * Modal title override
   */
  title?: string;
  
  /**
   * Modal description override
   */
  description?: string;
  
  /**
   * Modal size
   */
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  
  /**
   * Show loading spinner while schema/entity loads
   */
  showLoadingSpinner?: boolean;

  /**
   * Optional preloaded entity data for edit mode to skip refetching.
   */
  getInitialEntityData?: UseFormModalOptions['getInitialEntityData'];

  /**
   * Optional initial values for create mode (e.g. pre-filled parent in hierarchy view)
   */
  initialValues?: Record<string, any>;

  /**
   * Hide the dialog header (title/description) when true
   * Useful when embedding in a modal to avoid duplicate headers
   */
  hideDialogHeader?: boolean;

  /**
   * Hide the X close button in the top right when true
   * Useful when embedding in a modal to avoid duplicate close buttons
   */
  hideCloseButton?: boolean;

  /**
   * When true, the form is display-only (fields disabled, no submit). Uses edit mode data loading when `entityId` is set.
   */
  readOnly?: boolean;

  /**
   * When not `false`, schemas with embedded content types show “Content types & business rules” in the ⋯ menu
   * (read-only viewer). Ignored for action-forms and when `readOnly` hides the action bar.
   * @default true
   */
  enableRuntimeBusinessRuleSimulator?: boolean;

  /** Optional header actions (e.g. process-flow triggers) rendered beside maximize/close. */
  headerActions?: React.ReactNode;

  /**
   * Rendered at the top of the form body (before alerts and wizard steps).
   * Process-flow instance context is injected automatically in edit mode when enabled on the schema.
   */
  formLeadingToolbar?: React.ReactNode;

  /** When set, overrides flow-driven content type selection (e.g. task submitter/responsible views). */
  forcedContentTypeId?: string | null;

  /**
   * Edit-mode row menu handlers for the form action bar.
   * Audit trail is owned by SchemaFormWrapper (always available in edit ellipsis);
   * `onAuditTrail` is kept for API compatibility but is unused.
   */
  entityRowMenuHandlers?: {
    onDelete?: () => void;
    onAuditTrail?: () => void;
    onGraphAnalysis?: () => void;
    onWhiteboards?: () => void;
  };

  /**
   * When true, successful save closes the modal unless the split action chooses "and close".
   * Default Save / Update keeps the form open so process-flow context can load after create.
   * @default false
   */
  closeOnSuccess?: boolean;

  /** Receives the form submit function once mounted (for save-before-send flows). */
  submitFormGetterRef?: React.MutableRefObject<
    (() => Promise<{ isValid: boolean; isIncomplete: boolean }>) | null
  >;

  /** View-as / change-user target for process-flow sticky create and canSend. */
  processFlowActingAsUserId?: string;

  /**
   * Inbox row human_task id so Send completes that collaborative subtask
   * (not another open sibling on the same instance).
   */
  processFlowPreferredHumanTaskId?: string;

  /**
   * Show process-flow Send without waiting on context userHasTask
   * (task inbox already validated the open task for this user).
   */
  processFlowForceCanSend?: boolean;

  /**
   * Process-flow admin: ignore assignee edit lock in the form UI.
   * Server still requires BUILDER for mutations.
   */
  processFlowAdminBypassEdit?: boolean;

  /** Called after a successful process-flow Send from the form toolbar. */
  onProcessFlowSent?: () => void;

  /**
   * Overlays rendered inside the dialog content (e.g. sticky list/float) so they remain
   * interactive under the modal layer.
   */
  dialogExtras?: React.ReactNode;
}

/**
 * Unified FormModal component that handles both create and edit modes
 * 
 * @example
 * ```tsx
 * // Create mode
 * <FormModal
 *   schemaId={schemaId}
 *   mode="create"
 *   enrichData={(data) => ({ ...data, referenceId: currentItem.id })}
 *   onSuccess={() => console.log('Created!')}
 * />
 * 
 * // Edit mode
 * <FormModal
 *   schemaId={schemaId}
 *   entityId={entity.id}
 *   mode="edit"
 *   enrichData={(data, id) => ({ ...data, updatedAt: new Date() })}
 *   onSuccess={() => console.log('Updated!')}
 * />
 * ```
 */
export const FormModal: React.FC<FormModalProps> = (props) => (
  <FormStickyPanelProvider>
    <FormModalDismissLockProvider>
      <FormModalInner {...props} />
    </FormModalDismissLockProvider>
  </FormStickyPanelProvider>
);

const FormModalInner: React.FC<FormModalProps> = ({
  schemaId,
  entityId,
  mode = 'create',
  title,
  description,
  size = 'xl',
  showLoadingSpinner = true,
  enrichData,
  onSuccess,
  onIncompleteSave,
  onClose,
  getInitialSchema,
  getInitialEntityData,
  crudSourceParentSchemaId,
  crudSourceParentInstanceId,
  stampCrudSourceOnCreate,
  initialValues,
  hideDialogHeader = false,
  hideCloseButton = false,
  referenceEntityData,
  parentFormSchema,
  readOnly = false,
  enableRuntimeBusinessRuleSimulator,
  headerActions,
  formLeadingToolbar,
  forcedContentTypeId,
  entityRowMenuHandlers,
  closeOnSuccess,
  submitFormGetterRef,
  processFlowActingAsUserId,
  processFlowPreferredHumanTaskId,
  processFlowForceCanSend = false,
  processFlowAdminBypassEdit = false,
  onProcessFlowSent,
  dialogExtras,
  customActionSubmit: customActionSubmitFromProps,
  suppressCustomActionToast = false,
}) => {
  const reloadProcessFlowContextRef = React.useRef<(() => void | Promise<void>) | undefined>(undefined);

  const handleFormSuccess = React.useCallback(
    (data: unknown) => {
      void Promise.resolve(onSuccess?.(data)).then(() =>
        Promise.resolve(reloadProcessFlowContextRef.current?.()),
      );
    },
    [onSuccess],
  );

  // Create customActionSubmit handler using useCallback to maintain hook order consistency
  const actionFormCustomSubmit = React.useCallback(async (formData: Record<string, any>, schema: any) => {
    // Only intercept action-forms that have a callApi quick action
    if (schema.schemaType !== 'action-form') {
      throw new Error('skip-default-submit');
    }
    const rawQa = schema.detailPageMetadata?.quickActions?.find((q: any) => q.action === 'callApi');
    const qa = resolveActionFormCallApiQuickAction(schema?.id, rawQa);
    if (!rawQa) {
      // Action forms that only have other action types (e.g. openMetadataEditor) can close without submit.
      return;
    }
    if (!qa?.submitRoute) {
      throw new Error(
        `Action form "${String(schema?.id ?? 'unknown')}" callApi quick action is missing submitRoute.`,
      );
    }

    const contextPayload = {
      formSchema: schema,
      parentFormSchema: parentFormSchema ?? useDynamicFormContextStore.getState().parentFormSchema,
      formData,
      referenceData: referenceEntityData,
    } as any;

    let payload: Record<string, unknown>;

    if (qa.saveAsRatingMetrics) {
      const lang = useLanguageStore.getState().language ?? getDefaultLanguage();
      const defaultLang = getDefaultLanguage();
      const parentSchema = contextPayload.parentFormSchema;
      const parameterGroupId = resolveRatingParameterGroupIdFromParentSchema(parentSchema);
      let definitions = getLastRatingDefinitionsCache()?.definitions ?? [];
      let maxValue = getLastRatingDefinitionsCache()?.maxValue ?? 5;
      if (parameterGroupId && definitions.length === 0) {
        const fetched = await fetchRatingParameterDefinitions({
          parameterGroupId,
          language: lang,
          defaultLang,
          existingRatingMetrics: referenceEntityData?.ratingMetrics,
        });
        definitions = fetched.definitions;
        maxValue = fetched.maxValue;
      }
      payload = {
        ratingMetrics: buildRatingMetricsPayload({
          ratings: formData.ratings,
          definitions,
          language: lang,
          defaultLang,
          maxValue,
        }),
        ratingDescription:
          typeof formData.ratingDescription === 'string' ? formData.ratingDescription.trim() : '',
      };
    } else if (qa.payloadTemplate) {
      payload = replaceDynamicContextInObject(qa.payloadTemplate, contextPayload) as Record<string, unknown>;
    } else {
      payload = formData;
    }
    
    // If a payloadTemplate is provided, apply dynamic context replacement; otherwise use raw formData
    // (legacy path handled above for saveAsRatingMetrics)
    
    // Add encrypted skip_key to body for POST/PUT/PATCH requests if passSkipKey is true
    if (qa.passSkipKey) {
      try {
        const { getEncryptedSkipKey } = await import('@/gradian-ui/shared/utils/skip-key-storage');
        const method = qa.submitMethod || 'POST';
        const isBodyMethod = method === 'POST' || method === 'PUT' || method === 'PATCH';
        
        if (isBodyMethod) {
          const encryptedSkipKey = getEncryptedSkipKey(false); // Get as object for body (not URL-encoded)
          if (encryptedSkipKey) {
            // Ensure payload is an object before adding skip_key
            const basePayload = typeof payload === 'object' && payload !== null ? payload : {};
            payload = {
              ...basePayload,
              skip_key: encryptedSkipKey, // This will be an object {ciphertext, iv} that gets properly stringified
            };
            loggingCustom(LogType.CLIENT_LOG, 'log', `[FormModal] Added encrypted skip_key to action form payload: ${JSON.stringify({
              endpoint: qa.submitRoute,
              method,
              hasSkipKey: !!payload.skip_key,
              skipKeyType: typeof payload.skip_key,
              skipKeyStructure: payload.skip_key && typeof payload.skip_key === 'object' ? Object.keys(payload.skip_key) : 'N/A',
            })}`);
          } else {
            loggingCustom(LogType.CLIENT_LOG, 'warn', '[FormModal] passSkipKey is true but encrypted skip key is not available. Make sure NEXT_PUBLIC_SKIP_KEY is set and initializeSkipKeyStorage() has been called.');
          }
        } else {
          // For GET/DELETE requests, add skip_key to query parameters
          const encryptedSkipKey = getEncryptedSkipKey(true); // Get as URL-encoded string for query params
          if (encryptedSkipKey) {
            const url = new URL(qa.submitRoute, window.location.origin);
            url.searchParams.set('skip_key', encryptedSkipKey as string);
            // Note: endpoint will be replaced below, but we need to handle this differently
            loggingCustom(LogType.CLIENT_LOG, 'warn', '[FormModal] passSkipKey for GET/DELETE requests should be handled via DynamicQuickActions, not FormModal.');
          }
        }
      } catch (error) {
        loggingCustom(LogType.CLIENT_LOG, 'error', `[FormModal] Error adding skip_key: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    
    const endpoint = replaceDynamicContext(
      qa.submitRoute,
      contextPayload
    );
    const method = qa.submitMethod || 'POST';
    
    // Log the final payload before sending (especially to verify skip_key)
    if (qa.passSkipKey) {
      loggingCustom(LogType.CLIENT_LOG, 'log', `[FormModal] Sending request with payload: ${JSON.stringify({
        endpoint,
        method,
        hasSkipKey: !!(payload && typeof payload === 'object' && 'skip_key' in payload),
        payloadKeys: payload && typeof payload === 'object' ? Object.keys(payload) : [],
        skipKeyPresent: !!(payload && typeof payload === 'object' && payload.skip_key),
      })}`);
    }
    
    const response = await apiRequest(endpoint, {
      method,
      body: payload,
      callerName: 'FormModal.customActionSubmit',
    });
    
    // Check if the request was successful
    if (!response.success) {
      const errorMessage = response.error || 'Request failed';
      loggingCustom(LogType.CLIENT_LOG, 'error', `[FormModal] API request failed: ${JSON.stringify({
        endpoint,
        method,
        error: errorMessage,
        statusCode: response.statusCode,
        hasSkipKey: !!(payload && typeof payload === 'object' && 'skip_key' in payload),
      })}`);
      throw new Error(errorMessage);
    }
    
    return response;
  }, [referenceEntityData, parentFormSchema]);

  const customActionSubmit = React.useCallback(
    async (formData: Record<string, any>, schema: any) => {
      if (customActionSubmitFromProps) {
        return customActionSubmitFromProps(formData, schema);
      }
      return actionFormCustomSubmit(formData, schema);
    },
    [actionFormCustomSubmit, customActionSubmitFromProps],
  );

  const enrichDataWithActingAs = React.useCallback(
    (formData: Record<string, any>, id?: string) => {
      const base = enrichData ? enrichData(formData, id) : formData;
      const next = { ...base };
      const actingAs = processFlowActingAsUserId?.trim();
      if (actingAs) next.actingAsUserId = actingAs;
      if (processFlowAdminBypassEdit) next.processFlowAdminBypass = true;
      return next;
    },
    [enrichData, processFlowActingAsUserId, processFlowAdminBypassEdit],
  );

  const [parentAccess, setParentAccess] = React.useState<CrudSourceParentAccess | null>(null);
  const [parentEditSchemaId, setParentEditSchemaId] = React.useState<string | null>(null);
  const [parentEditEntityId, setParentEditEntityId] = React.useState<string | null>(null);

  const handleParentAccessChange = React.useCallback((access: CrudSourceParentAccess | null) => {
    setParentAccess(access);
  }, []);

  const handleOpenParentEdit = React.useCallback((parentSchemaId: string, parentId: string) => {
    setParentEditSchemaId(parentSchemaId);
    setParentEditEntityId(parentId);
  }, []);

  const handleParentEditClose = React.useCallback(() => {
    setParentEditSchemaId(null);
    setParentEditEntityId(null);
  }, []);

  const effectiveCrudSourceParentSchemaId =
    crudSourceParentSchemaId?.trim() || parentAccess?.parentSchemaId || undefined;
  const effectiveCrudSourceParentInstanceId =
    crudSourceParentInstanceId?.trim() || parentAccess?.parentInstanceId || undefined;

  const {
    targetSchema,
    entityData,
    entityId: modalEntityId,
    mode: currentMode,
    isOpen,
    isSubmitting,
    formError,
    formErrorStatusCode,
    formMessage,
    loadError,
    isLoading,
    openFormModal,
    closeFormModal,
    handleSubmit,
    clearFormError,
    clearLoadError,
  } = useFormModal({
    enrichData: enrichDataWithActingAs,
    onSuccess: handleFormSuccess,
    onIncompleteSave,
    onClose,
    closeOnSuccess,
    getInitialSchema,
    getInitialEntityData,
    crudSourceParentSchemaId: effectiveCrudSourceParentSchemaId,
    crudSourceParentInstanceId: effectiveCrudSourceParentInstanceId,
    stampCrudSourceOnCreate,
    customActionSubmit,
    suppressCustomActionToast,
    referenceEntityData,
    parentFormSchema,
  });

  /** Prefer hook id after create-without-close so process-flow chrome can bind immediately. */
  const resolvedEntityId =
    (modalEntityId != null && String(modalEntityId).trim() !== ''
      ? String(modalEntityId)
      : null) ??
    (entityId != null && String(entityId).trim() !== '' ? String(entityId) : null) ??
    (entityData?.id != null && String(entityData.id).trim() !== ''
      ? String(entityData.id)
      : null);

  /** Latest submit from SchemaFormWrapper — ref avoids FormModal re-render on every keystroke. */
  const submitFormRef = React.useRef<(() => Promise<{ isValid: boolean; isIncomplete: boolean }>) | null>(null);
  const [formDirty, setFormDirty] = React.useState(false);
  const formDirtyRef = React.useRef(false);
  const [showUnsavedConfirm, setShowUnsavedConfirm] = React.useState(false);
  /** Sync ref so nested-dialog dismiss races see confirm state before React re-renders. */
  const showUnsavedConfirmRef = React.useRef(false);
  const dismissLock = useFormModalDismissLock();
  const setLifecycleSubmitting = dismissLock?.setLifecycleSubmitting;
  const [lifecycleSubmitting, setLifecycleSubmittingLocal] = React.useState(false);
  const closeLocked = Boolean(isSubmitting || dismissLock?.dismissLocked);

  const handleFormMount = React.useCallback(
    (submitFn: () => Promise<{ isValid: boolean; isIncomplete: boolean }>) => {
      submitFormRef.current = submitFn;
      if (submitFormGetterRef) {
        submitFormGetterRef.current = submitFn;
      }
    },
    [submitFormGetterRef],
  );

  const handleFormStateChange = React.useCallback(
    (s: { dirty: boolean; isSubmitting: boolean }) => {
      if (formDirtyRef.current !== s.dirty) {
        formDirtyRef.current = s.dirty;
        setFormDirty(s.dirty);
      }
      setLifecycleSubmittingLocal(s.isSubmitting);
      setLifecycleSubmitting?.(s.isSubmitting);
    },
    [setLifecycleSubmitting],
  );

  const handleFormReset = React.useCallback(() => {}, []);

  const handleClose = React.useCallback(() => {
    if (closeLocked) {
      return;
    }
    if (showUnsavedConfirmRef.current) {
      return;
    }
    if (formDirtyRef.current) {
      showUnsavedConfirmRef.current = true;
      setShowUnsavedConfirm(true);
      return;
    }
    closeFormModal();
  }, [closeFormModal, closeLocked]);

  const dismissUnsavedConfirm = React.useCallback(() => {
    showUnsavedConfirmRef.current = false;
    setShowUnsavedConfirm(false);
  }, []);

  const handleConfirmDiscard = React.useCallback(() => {
    showUnsavedConfirmRef.current = false;
    setShowUnsavedConfirm(false);
    formDirtyRef.current = false;
    setFormDirty(false);
    closeFormModal();
  }, [closeFormModal]);

  const formStickyPanel = useFormStickyPanel();
  /** Per-instance initial-values cache (concurrent create modals must not share module-level state). */
  const [stableInitialValuesCache, setStableInitialValuesCache] = React.useState(
    createStableInitialValuesCache,
  );

  // Reset dirty when modal closes so next open doesn't show stale state
  React.useEffect(() => {
    if (isOpen) return;
    setStableInitialValuesCache(createStableInitialValuesCache());
    formDirtyRef.current = false;
    setFormDirty(false);
    setLifecycleSubmittingLocal(false);
    setLifecycleSubmitting?.(false);
    submitFormRef.current = null;
    if (submitFormGetterRef) {
      submitFormGetterRef.current = null;
    }
    showUnsavedConfirmRef.current = false;
    setShowUnsavedConfirm(false);
    formStickyPanel?.setPanelOpen(false);
    // formStickyPanel identity changes with panelOpen — only react to isOpen.
     
  }, [isOpen, submitFormGetterRef, setLifecycleSubmitting]);

  // Register dialog for back button handling on mobile (uses handleClose so unsaved warning can show)
  // Warn before refresh or closing tab when form has unsaved changes
  React.useEffect(() => {
    if (!isOpen || !formDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isOpen, formDirty]);

  // Track the last opened combination to prevent duplicate opens
  const lastOpenedRef = React.useRef<{ schemaId?: string; entityId?: string; mode?: FormModalMode; attempted?: boolean; hasError?: boolean }>({});
  const isOpeningRef = React.useRef(false);
  const renderCountRef = React.useRef(0);
  /** Only warn on a burst of renders in a short window (parent list refresh), not total lifetime count. */
  const renderBurstRef = React.useRef<{ windowStart: number; count: number; warned: boolean; key: string }>({
    windowStart: 0,
    count: 0,
    warned: false,
    key: '',
  });
  React.useEffect(() => {
    renderCountRef.current += 1;
    if (process.env.NODE_ENV !== 'development' || !isNextPublicDebugFormModalEnabled()) return;
    const burstKey = `${schemaId ?? ''}-${entityId ?? ''}-${mode ?? ''}`;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const b = renderBurstRef.current;
    if (burstKey !== b.key) {
      b.key = burstKey;
      b.windowStart = now;
      b.count = 1;
      b.warned = false;
    } else if (now - b.windowStart > 2500) {
      b.windowStart = now;
      b.count = 1;
      b.warned = false;
    } else {
      b.count += 1;
    }
    if (!b.warned && b.count > 50) {
      b.warned = true;
      formModalRenderWarn(
        `>50 renders in ~2.5s for this modal — possible loop or very chatty parent (schemaId=${schemaId}).`
      );
    }
  });

  // Auto-open when parent mounts FormModal with a schemaId (create/edit).
  // Do NOT clear lastOpened while schemaId remains — that re-triggers open in a loop
  // when internal isOpen briefly clears while the parent still keeps this instance mounted.
  React.useEffect(() => {
    if (!schemaId) {
      lastOpenedRef.current = {};
      isOpeningRef.current = false;
      return;
    }

    if (isOpeningRef.current) {
      return;
    }

    const combinationKey = `${schemaId}-${entityId ?? ''}-${mode}`;
    const last = lastOpenedRef.current;
    const lastCombinationKey = `${last.schemaId ?? ''}-${last.entityId ?? ''}-${last.mode ?? ''}`;
    const isNewCombination = combinationKey !== lastCombinationKey;
    const hasAttempted = Boolean(last.attempted) && !isNewCombination;
    const hasError = Boolean(last.hasError) && !isNewCombination;

    const shouldOpen =
      !isOpen &&
      !targetSchema &&
      !isLoading &&
      !loadError &&
      (isNewCombination || !hasAttempted) &&
      !hasError;

    if (shouldOpen) {
      isOpeningRef.current = true;
      lastOpenedRef.current = {
        schemaId,
        entityId,
        mode,
        attempted: true,
        hasError: false,
      };

      const openPromise =
        mode === 'edit' && entityId
          ? openFormModal(schemaId, 'edit', entityId)
          : openFormModal(schemaId, 'create');

      openPromise
        .catch(() => {
          if (
            lastOpenedRef.current.schemaId === schemaId &&
            lastOpenedRef.current.entityId === entityId &&
            lastOpenedRef.current.mode === mode
          ) {
            lastOpenedRef.current.hasError = true;
          }
        })
        .finally(() => {
          isOpeningRef.current = false;
        });
    }

    if (loadError && !isNewCombination) {
      lastOpenedRef.current.hasError = true;
    }
  }, [schemaId, entityId, mode, isOpen, targetSchema, isLoading, loadError, openFormModal]);

  const handleDismissLoadError = React.useCallback(() => {
    clearLoadError();
    lastOpenedRef.current = {
      ...lastOpenedRef.current,
      hasError: false,
      attempted: false,
    };
  }, [clearLoadError]);

  React.useEffect(() => {
    formModalDevLog('FormModal:state', {
      schemaId,
      entityId,
      mode,
      isOpen,
      isLoading,
      hasSchema: !!targetSchema,
      loadError: loadError ?? null,
      renderCount: renderCountRef.current,
    });
  }, [schemaId, entityId, mode, isOpen, isLoading, targetSchema, loadError]);

  // Runs after DOM commit; if you see "Rendering..." forever but never this line, the hang is likely Turbopack compile or a crash before commit.
  React.useLayoutEffect(() => {
    formModalDevLog('FormModal:layout-commit', {
      schemaId,
      entityId,
      mode,
      isOpen,
      isLoading,
      hasSchema: !!targetSchema,
    });
  }, [schemaId, entityId, mode, isOpen, isLoading, targetSchema]);

  const entityDisplayTitle = React.useMemo(
    () => getEntityDisplayTitle(targetSchema ?? undefined, entityData ?? undefined),
    [targetSchema, entityData]
  );

  const shouldRender = isOpen || Boolean(targetSchema);

  const modalMode = currentMode || mode;
  const isEdit = modalMode === 'edit';
  const currentUserId = useUserStore((s) => s.user?.id);
  /** Logged-in user, or view-as / delegated subject when the form acts on their behalf. */
  const processFlowEffectiveUserId =
    processFlowActingAsUserId?.trim() || currentUserId?.trim() || null;
  const processFlowEligible = useIsProcessFlowEligible(
    isEdit ? schemaId : null,
    targetSchema ?? undefined,
  );
  const processFlowEnabled = React.useMemo(() => {
    if (!isEdit || !schemaId || !resolvedEntityId || !targetSchema) return false;
    // Force-send (task-inbox) must enable process-flow chrome even before bindings hydrate.
    return processFlowEligible || processFlowForceCanSend;
  }, [
    isEdit,
    schemaId,
    resolvedEntityId,
    targetSchema,
    processFlowEligible,
    processFlowForceCanSend,
  ]);

  const {
    contextData: processFlowContextData,
    contextLoading: processFlowContextLoading,
    contextError: processFlowContextError,
    reloadContext: reloadProcessFlowContext,
    readOnly: flowReadOnly,
    activeContentTypeId: flowActiveContentTypeId,
    flowDrivenContentType,
  } = useProcessFlowRecordEditAccess(
    targetSchema ?? undefined,
    processFlowEnabled && isOpen ? schemaId : null,
    processFlowEnabled && isOpen ? resolvedEntityId : null,
    currentUserId,
    {
      enabled: processFlowEnabled && isOpen,
      contextUserId: processFlowEffectiveUserId,
    },
  );

  const rowCrudSourceStamp = React.useMemo(
    () => parseCrudSourceInstanceStamp(entityData as Record<string, unknown> | null),
    [entityData],
  );
  const resolvedCrudSourceParentSchemaId =
    crudSourceParentSchemaId?.trim() ||
    rowCrudSourceStamp?.sourceSchema ||
    targetSchema?.sourceSchemaForCrud?.trim() ||
    '';
  const resolvedCrudSourceParentInstanceId =
    crudSourceParentInstanceId?.trim() ||
    rowCrudSourceStamp?.sourceInstanceId ||
    parentAccess?.parentInstanceId ||
    '';
  const showCrudSourceParentSection =
    isEdit &&
    Boolean(resolvedEntityId) &&
    Boolean(resolvedCrudSourceParentSchemaId) &&
    (Boolean(rowCrudSourceStamp) ||
      isCrudSourceChildSchema(targetSchema) ||
      Boolean(crudSourceParentSchemaId?.trim()) ||
      Boolean(parentAccess?.parentSchemaId));

  const parentLocksChild =
    showCrudSourceParentSection && parentAccess != null && !parentAccess.canEdit;

  const language = useLanguageStore((s) => s.language) ?? 'en';
  const defaultLang = getDefaultLanguage();

  const effectiveReadOnly =
    readOnly ||
    parentLocksChild ||
    (processFlowEnabled && flowReadOnly && !processFlowAdminBypassEdit);
  const processFlowT = useProcessFlowT();
  const parentReadOnlyTooltip = getT(
    TRANSLATION_KEYS.HINT_PARENT_READ_ONLY_CHILD,
    language,
    defaultLang,
  );
  const flowLockTooltip = parentLocksChild
    ? parentReadOnlyTooltip
    : processFlowContextData?.editLockReason
      ? processFlowT(processFlowContextData.editLockReason)
      : processFlowT(processFlowTranslationKeys.PROCESS_FLOW_EDIT_LOCK_GENERIC);

  const effectiveActiveContentTypeId = processFlowAdminBypassEdit
    ? null
    : (forcedContentTypeId ?? flowActiveContentTypeId);
  const suppressContentTypeRules = processFlowAdminBypassEdit;

  const { openStepDetailForActivity, stepDetailDrawer } = useProcessFlowStepDetailDrawer(
    processFlowEnabled && isOpen ? schemaId : null,
    processFlowEnabled && isOpen && resolvedEntityId ? resolvedEntityId : null,
    {
      enabled: processFlowEnabled && isOpen,
      // FormModal uses elevatedStack=2 via stackAboveElevatedDrawer; step drawer must sit above it.
      elevatedStack: 4,
    },
  );

  React.useEffect(() => {
    reloadProcessFlowContextRef.current = processFlowEnabled
      ? reloadProcessFlowContext
      : undefined;
  }, [processFlowEnabled, reloadProcessFlowContext]);

  React.useEffect(() => {
    if (!showCrudSourceParentSection) {
      setParentAccess(null);
    }
  }, [showCrudSourceParentSection]);

  const processFlowRecordDueAt = React.useMemo(() => {
    if (!targetSchema || !entityData) return null;
    return resolveRecordDueDateValue(
      entityData as Record<string, unknown>,
      targetSchema,
    );
  }, [targetSchema, entityData]);

  const processFlowFormTop = React.useMemo(() => {
    if (!processFlowEnabled || !schemaId || !resolvedEntityId || !targetSchema) return null;
    const schemaLabel = getSchemaTranslatedSingularName(
      targetSchema,
      language,
      targetSchema.singular_name || targetSchema.name || targetSchema.id,
    );
    return (
      <div className="mb-3 w-full">
        <ProcessFlowInstanceContext
          schemaId={schemaId}
          instanceId={resolvedEntityId}
          variant="header"
          className="w-full"
          contextData={processFlowContextData}
          contextLoading={processFlowContextLoading}
          contextError={processFlowContextError}
          onCurrentActivityPress={openStepDetailForActivity}
          schemaLabel={schemaLabel}
          schemaIcon={targetSchema.icon}
          showTimelineTrigger
          recordDueAt={processFlowRecordDueAt}
        />
      </div>
    );
  }, [
    processFlowEnabled,
    schemaId,
    resolvedEntityId,
    targetSchema,
    language,
    processFlowContextData,
    processFlowContextLoading,
    processFlowContextError,
    openStepDetailForActivity,
    processFlowRecordDueAt,
  ]);

  const mergedFormLeadingToolbar = React.useMemo(() => {
    if (!processFlowFormTop && !formLeadingToolbar) return undefined;
    return (
      <>
        {processFlowFormTop}
        {formLeadingToolbar}
      </>
    );
  }, [processFlowFormTop, formLeadingToolbar]);

  const crudSourceParentSection = React.useMemo(() => {
    if (
      !showCrudSourceParentSection ||
      !schemaId ||
      !resolvedEntityId ||
      !resolvedCrudSourceParentSchemaId
    ) {
      return null;
    }
    return (
      <CrudSourceParentSection
        compact
        className="mb-3"
        childSchemaId={schemaId}
        childEntityId={resolvedEntityId}
        parentSchemaId={resolvedCrudSourceParentSchemaId}
        parentInstanceId={resolvedCrudSourceParentInstanceId || undefined}
        onOpenParentEdit={handleOpenParentEdit}
        onParentAccessChange={handleParentAccessChange}
      />
    );
  }, [
    showCrudSourceParentSection,
    schemaId,
    resolvedEntityId,
    resolvedCrudSourceParentSchemaId,
    resolvedCrudSourceParentInstanceId,
    handleOpenParentEdit,
    handleParentAccessChange,
  ]);

  const formBeforeSections = React.useMemo(() => {
    const childTasks =
      processFlowEnabled && isEdit && schemaId && resolvedEntityId ? (
        <ProcessFlowChildTasksAccordion
          schemaId={schemaId}
          instanceId={resolvedEntityId}
          actingAsUserId={processFlowActingAsUserId}
        />
      ) : null;
    if (!crudSourceParentSection && !childTasks) return undefined;
    return (
      <>
        {crudSourceParentSection}
        {childTasks}
      </>
    );
  }, [
    crudSourceParentSection,
    processFlowEnabled,
    isEdit,
    schemaId,
    resolvedEntityId,
    processFlowActingAsUserId,
  ]);

  const isActionForm = targetSchema?.schemaType === 'action-form';
  const actionFormQuickAction = resolveActionFormCallApiQuickAction(
    targetSchema?.id,
    targetSchema?.detailPageMetadata?.quickActions?.find((qa) => qa.action === 'callApi'),
  );

  const allowRuntimeBusinessRuleSimulator =
    enableRuntimeBusinessRuleSimulator !== false &&
    !isActionForm &&
    !effectiveReadOnly &&
    Boolean(targetSchema?.contentTypes?.length);

  const translatedSingular = targetSchema
    ? getSchemaTranslatedSingularName(targetSchema, language, targetSchema.singular_name || targetSchema.name || getT(TRANSLATION_KEYS.LABEL_ITEM, language, defaultLang))
    : getT(TRANSLATION_KEYS.LABEL_ITEM, language, defaultLang);
  const schemaDisplayName = targetSchema?.singular_name || targetSchema?.name || 'Item';
  const defaultTitle = isEdit
    ? (entityDisplayTitle
        ? `${getT(TRANSLATION_KEYS.TITLE_EDIT, language, defaultLang)} ${translatedSingular}: ${entityDisplayTitle}`
        : `${getT(TRANSLATION_KEYS.TITLE_EDIT, language, defaultLang)} ${translatedSingular}`)
    : `${getT(TRANSLATION_KEYS.TITLE_CREATE_NEW, language, defaultLang)} ${translatedSingular}`;

  const schemaIconName = targetSchema?.icon;

  const recordIdStr = React.useMemo(() => {
    const raw = entityData?.id ?? resolvedEntityId;
    if (raw == null) return null;
    const s = String(raw).trim();
    return s !== '' ? s : null;
  }, [entityData?.id, resolvedEntityId]);

  const entityCodeDisplay = React.useMemo(
    () => resolveEntityCodeDisplayValue(targetSchema ?? undefined, entityData ?? undefined),
    [targetSchema, entityData],
  );

  const modalHeaderIcon = React.useMemo(() => {
    if (title || !schemaIconName) return undefined;
    return (
      <span className={FORM_MODAL_HEADER_ICON_WELL} aria-hidden>
        <IconRenderer iconName={schemaIconName} className="h-4 w-4 shrink-0" />
      </span>
    );
  }, [title, schemaIconName]);

  const modalTitle = React.useMemo(() => {
    const titleContent: React.ReactNode = title ?? (
      <span className="block w-full min-w-0 wrap-break-word line-clamp-4 sm:line-clamp-3">
        {defaultTitle}
      </span>
    );

    const code = entityCodeDisplay.trim();
    const hasCode = code !== '';
    const hasRecordId = Boolean(recordIdStr);
    const showStackedRecordMeta = isEdit && (hasCode || hasRecordId) && !title;

    if (!showStackedRecordMeta) {
      if (!hasRecordId && !hasCode) {
        return <div className="w-full min-w-0">{titleContent}</div>;
      }

      return (
        <div className="flex w-full min-w-0 flex-col items-stretch gap-1 text-start sm:flex-row sm:flex-wrap sm:items-start sm:gap-2">
          <div className="min-w-0 w-full flex-1">{titleContent}</div>
          <span className="inline-flex min-w-0 max-w-full flex-row flex-wrap items-center justify-start gap-2">
            {hasCode ? (
              <span
                dir="ltr"
                className="min-w-0 break-all font-mono text-xs font-semibold text-cyan-700 [unicode-bidi:isolate] dark:text-cyan-300"
              >
                {code}
              </span>
            ) : null}
            {hasRecordId ? (
              <>
                <span
                  dir="ltr"
                  className="min-w-0 break-all font-mono text-xs font-normal text-slate-500 [unicode-bidi:isolate] sm:text-sm dark:text-slate-400"
                >
                  ({recordIdStr})
                </span>
                <CopyContent content={recordIdStr!} />
              </>
            ) : null}
          </span>
        </div>
      );
    }

    return (
      <div className="flex w-full min-w-0 flex-col items-start gap-1 text-start">
        <div className="min-w-0 w-full">{titleContent}</div>
        {(hasRecordId || hasCode) ? (
          <div className="flex max-w-full min-w-0 flex-row flex-wrap items-center justify-start gap-x-2 gap-y-1">
            {hasCode ? (
              <span className="inline-flex min-w-0 max-w-full flex-row items-center gap-1.5">
                <span
                  dir="ltr"
                  className="min-w-0 break-all font-mono text-sm font-bold tracking-tight text-cyan-700 [unicode-bidi:isolate] sm:text-base dark:text-cyan-300"
                >
                  {code}
                </span>
                <CopyContent content={code} className="h-7 w-7 min-h-7 min-w-7 shrink-0" />
              </span>
            ) : null}
            {hasRecordId ? (
              <span className="inline-flex min-w-0 max-w-full flex-row items-center gap-1.5">
                <span
                  dir="ltr"
                  className="min-w-0 break-all font-mono text-[11px] text-slate-500 [unicode-bidi:isolate] sm:text-xs dark:text-slate-400"
                >
                  {recordIdStr}
                </span>
                <CopyContent content={recordIdStr!} className="h-6 w-6 min-h-6 min-w-6 shrink-0" />
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  }, [title, isEdit, defaultTitle, recordIdStr, entityCodeDisplay]);
  
  // Stabilize initialValues without serializing the full entity — parents often pass a new
  // object reference each list refresh; reuse prior values when id + revision stay the same.
  // schemaFormKey below still controls SchemaFormWrapper remounts when the record id changes.
  const entityContentRevision = readEntityContentRevision(
    isEdit ? entityData : entityData?.id != null ? entityData : null,
  );
  const memoizedInitialValues = React.useMemo(() => {
    const cache = stableInitialValuesCache;
    const nextInitialValues = resolveFormModalInitialValuesInput(
      isEdit,
      entityData,
      initialValues,
    );
    const entityIdForCache = resolvedEntityId ?? undefined;
    if (
      shouldReuseStableFormModalInitialValues(
        cache,
        entityIdForCache,
        isEdit,
        entityData,
        initialValues,
      )
    ) {
      return cache.values as Record<string, any>;
    }
    return commitStableFormModalInitialValues(
      cache,
      nextInitialValues,
      entityIdForCache,
      isEdit,
      entityData,
      initialValues,
    ) as Record<string, any>;
  }, [
    stableInitialValuesCache,
    isEdit,
    entityData,
    initialValues,
    resolvedEntityId,
    entityContentRevision,
  ]);

  const discussionConfig = React.useMemo(
    () =>
      resolvedEntityId && targetSchema?.id
        ? {
            schemaId: targetSchema.id,
            instanceId: resolvedEntityId,
            currentUserId: undefined,
          }
        : undefined,
    [resolvedEntityId, targetSchema?.id],
  );

  const schemaFormKey = resolvedEntityId
    ? `edit-${resolvedEntityId}-${targetSchema?.id}-${suppressContentTypeRules ? 'admin' : 'ct'}`
    : `create-${targetSchema?.id}`;
    
  const showStackedRecordMeta =
    isEdit &&
    !title &&
    (entityCodeDisplay.trim() !== '' || Boolean(recordIdStr));

  const modalDescription =
    showStackedRecordMeta && processFlowEnabled
      ? undefined
      : description ||
        (isEdit
          ? getT(TRANSLATION_KEYS.DESC_UPDATE_ENTITY_INFORMATION, language, defaultLang).replace(
              '{name}',
              translatedSingular,
            )
          : getT(TRANSLATION_KEYS.DESC_ADD_NEW_ENTITY_TO_SYSTEM, language, defaultLang).replace(
              '{name}',
              translatedSingular,
            ));

  if (!shouldRender) {
    return null;
  }

  const modalContentResetKey = `${schemaId ?? ''}-${entityId ?? ''}-${mode}`;

  const actionFormSaveLabel =
    resolveDisplayLabel(actionFormQuickAction?.label, language, defaultLang) || title || 'Submit';
  const actionFormSaveIcon = actionFormQuickAction?.icon?.trim() || 'Save';
  const actionFormHeaderSave =
    isActionForm && !isLoading && !readOnly ? (
      <Button
        type="button"
        variant={(actionFormQuickAction?.variant as 'default' | 'outline' | 'secondary' | 'ghost' | 'destructive' | 'gradient' | undefined) ?? 'default'}
        className="h-9 gap-1.5 px-2.5 sm:h-10 sm:px-3"
        onClick={() => void submitFormRef.current?.()}
        disabled={isSubmitting}
        aria-label={actionFormSaveLabel}
      >
        <IconRenderer iconName={actionFormSaveIcon} className="h-4 w-4 shrink-0" />
        <span className="max-w-[9rem] truncate sm:max-w-none">{actionFormSaveLabel}</span>
      </Button>
    ) : null;

  const mergedHeaderActions =
    headerActions || actionFormHeaderSave ? (
      <>
        {headerActions}
        {actionFormHeaderSave}
      </>
    ) : undefined;

  return (
    <>
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={modalTitle}
      description={modalDescription}
      headerIcon={modalHeaderIcon}
      size={size}
      showCloseButton={false}
      hideDialogHeader={hideDialogHeader}
      hideCloseButton={hideCloseButton}
      closeDisabled={closeLocked}
      enableMaximize={!hideDialogHeader}
      stackAboveElevatedDrawer
      headerActions={mergedHeaderActions}
      // Skeleton must not open a scrollport — empty/loading chrome was showing a stray scrollbar.
      bodyClassName={
        isLoading && showLoadingSpinner ? '!overflow-x-hidden !overflow-y-hidden' : undefined
      }
      dialogExtras={
        <>
          <FormStickyPanelPortalHost />
          {dialogExtras}
        </>
      }
    >
      <FormDialogErrorBoundary onClose={handleClose} resetKey={modalContentResetKey}>
        {/* Quick actions popover is now rendered inline with action buttons in FormLifecycleManager */}

        {/* Layout-faithful skeleton while schema/entity load */}
        {isLoading && showLoadingSpinner && (
          <div className={cn(FORM_MODAL_BODY, 'overflow-hidden pb-3 md:pb-4')}>
            <FormModalSkeleton />
          </div>
        )}

        {/* Brand-forward submit state (theme-aware liquid-glass logo) */}
        {(isSubmitting || lifecycleSubmitting) && <FormSubmitOverlay isEdit={isEdit} />}

        {/* Load error */}
        {loadError && (
          <FormAlert
            type="error"
            message={loadError}
            className="mb-2"
            dismissible
            onDismiss={handleDismissLoadError}
          />
        )}

        {/* Form */}
        {targetSchema && !isLoading && (
          <div className={FORM_MODAL_BODY}>
            <SchemaFormWrapper
              key={schemaFormKey}
              schema={targetSchema}
              discussionConfig={discussionConfig}
              onSubmit={handleSubmit}
              onReset={handleFormReset}
              onCancel={handleClose}
              initialValues={memoizedInitialValues}
              referenceEntityData={referenceEntityData}
              parentFormSchema={parentFormSchema}
              error={formError || undefined}
              message={formMessage}
              errorStatusCode={formErrorStatusCode}
              onErrorDismiss={clearFormError}
              disabled={effectiveReadOnly || isSubmitting || lifecycleSubmitting}
              hideCollapseExpandButtons={true}
              forceExpandedSections={true}
              hideActions={isActionForm}
              submitDisabledReason={
                effectiveReadOnly && isEdit
                  ? parentLocksChild
                    ? parentReadOnlyTooltip
                    : processFlowEnabled
                      ? flowLockTooltip
                      : null
                  : null
              }
              activeContentTypeId={effectiveActiveContentTypeId}
              suppressContentTypeRules={suppressContentTypeRules}
              autoSwitchContentTypeByBusinessRules={
                suppressContentTypeRules ? false : !flowDrivenContentType
              }
              mergeFlowActivityWithBusinessRules={
                suppressContentTypeRules ? false : flowDrivenContentType
              }
              enableRuntimeBusinessRuleSimulator={
                allowRuntimeBusinessRuleSimulator && !suppressContentTypeRules
              }
              formLeadingToolbar={mergedFormLeadingToolbar}
              formBeforeSections={formBeforeSections}
              entityRowMenuHandlers={entityRowMenuHandlers}
              onMount={handleFormMount}
              onFormStateChange={handleFormStateChange}
              processFlowActingAsUserId={processFlowActingAsUserId}
              processFlowPreferredHumanTaskId={processFlowPreferredHumanTaskId}
              processFlowForceCanSend={processFlowForceCanSend}
              onProcessFlowSent={onProcessFlowSent}
            />
          </div>
        )}
      </FormDialogErrorBoundary>
    </Modal>

    {/* Unsaved changes confirmation — non-modal Radix layer stacks above the form modal without instant dismiss */}
    <ConfirmationMessage
      isOpen={showUnsavedConfirm}
      elevated
      elevatedStack={4}
      onOpenChange={(open) => {
        if (!open) {
          dismissUnsavedConfirm();
        }
      }}
      title={getT(TRANSLATION_KEYS.TITLE_UNSAVED_CHANGES, language, defaultLang)}
      message={getT(TRANSLATION_KEYS.MESSAGE_UNSAVED_CHANGES_LEAVE, language, defaultLang)}
      variant="warning"
      showSwipe
      buttons={[
        {
          label: getT(TRANSLATION_KEYS.BUTTON_STAY, language, defaultLang),
          variant: 'outline',
          action: dismissUnsavedConfirm,
        },
        {
          label: getT(TRANSLATION_KEYS.BUTTON_DISCARD, language, defaultLang),
          variant: 'destructive',
          action: handleConfirmDiscard,
        },
      ]}
    />

    {processFlowEnabled ? stepDetailDrawer : null}

    {parentEditSchemaId && parentEditEntityId ? (
      <NestedParentFormModal
        key={`parent-edit-${parentEditSchemaId}-${parentEditEntityId}`}
        schemaId={parentEditSchemaId}
        entityId={parentEditEntityId}
        mode="edit"
        onSuccess={handleParentEditClose}
        onClose={handleParentEditClose}
      />
    ) : null}
  </>
  );
};

FormModal.displayName = 'FormModal';

