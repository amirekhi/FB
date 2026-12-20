'use client';

// Unified hook for managing form modals (create and edit) with dynamic schema loading
// Can be used to open create or edit modals for any schema ID

import { useState, useCallback, useRef } from 'react';
import { useLatestRef } from '@/gradian-ui/shared/hooks/use-latest-ref';
import { useQueryClient } from '@tanstack/react-query';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import {
  buildDefaultAllRelationsColumnMap,
  extractItemsFromPayload,
} from '@/gradian-ui/shared/utils/column-mapper';
import { asFormBuilderSchema, getSchemaTranslatedSingularName } from '@/gradian-ui/schema-manager/utils/schema-utils';
import type { FormSchema as FormBuilderSchema, DataRelation } from '@/gradian-ui/schema-manager/types/form-schema';
import { useCompanyStore } from '@/stores/company.store';
import { cacheSchemaClientSide } from '@/gradian-ui/schema-manager/utils/schema-client-cache';
import { getSchemaWithClientCache } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import { toast } from '@/components/ui/sonner';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { filterFormDataForSubmission } from '../utils/form-data-filter';
import {
  buildCrudSourceRequestHeaders,
  buildCrudSourceStampPayload,
  parseCrudSourceInstanceStamp,
} from '@/gradian-ui/schema-manager/utils/crud-source-schema.util';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import { replaceDynamicContext, replaceDynamicContextInObject } from '../utils/dynamic-context-replacer';
import { replaceDynamicContextAsync } from '../utils/relation-context-resolver';
import { appendStaticQueryParams, buildLookupOptionsUrl, buildReferenceFilterUrl } from '../utils/reference-filter-builder';
import { getDetailEndpoint, getExternalUrlConfig, getListBaseEndpoint } from '@/gradian-ui/shared/utils/external-base-url';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { formModalDevLog, formModalDevTimeStart } from '@/gradian-ui/form-builder/utils/form-modal-dev-log';
import { applyHasFieldValueRelationsToEntity } from '@/gradian-ui/form-builder/utils/apply-has-field-value-relations';
import { isReferenceEntityFeatureConfigured } from '@/gradian-ui/form-builder/utils/reference-entity-system-section.util';
import {
  extractReferenceEntityId,
  syncReferenceEntityRelation,
} from '@/gradian-ui/shared/utils/reference-entity-relation.util';
import { isNotApplicableFieldValue } from '@/gradian-ui/form-builder/form-elements/utils/field-not-applicable-utils';

async function syncReferenceEntityAfterSave(
  schema: FormSchema,
  savedRecord: Record<string, unknown> | null | undefined,
  submittedData: Record<string, unknown>,
): Promise<void> {
  if (!isReferenceEntityFeatureConfigured(schema)) return;
  const sourceId = savedRecord?.id != null ? String(savedRecord.id).trim() : '';
  if (!sourceId) return;
  await syncReferenceEntityRelation({
    schemaId: schema.id,
    sourceId,
    referenceEntityId: extractReferenceEntityId(submittedData.referenceEntity),
  });
}

/**
 * Reconstruct RegExp objects from serialized schema
 */
function reconstructRegExp(obj: any): any {
  if (obj && typeof obj === 'object') {
    // Check if this is a serialized RegExp
    if (obj.__regexp === true && obj.source) {
      return new RegExp(obj.source, obj.flags || '');
    }
    
    // Recursively process arrays
    if (Array.isArray(obj)) {
      return obj.map(item => reconstructRegExp(item));
    }
    
    // Recursively process objects
    const result: any = {};
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        result[key] = reconstructRegExp(obj[key]);
      }
    }
    return result;
  }
  
  return obj;
}

const PICKER_LIKE_COMPONENTS = new Set([
  'picker',
  'select',
  'checkbox-list',
  'checkboxlist',
  'checkbox_list',
  'radio',
  'toggle-group',
  'togglegroup',
]);

const normalizeToken = (value: unknown): string => String(value ?? '').trim().toLowerCase();

const hasRichOptionMetadata = (value: any): boolean =>
  Boolean(value?.label || value?.name || value?.title || value?.icon || value?.color);

const getByPath = (obj: any, path: string | undefined): any => {
  if (!path) return obj;
  return path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);
};

async function hydratePickerLikeValuesBeforeSubmit(params: {
  schema: FormBuilderSchema;
  formData: Record<string, any>;
}): Promise<Record<string, any>> {
  const { schema, formData } = params;
  const nextData: Record<string, any> = { ...formData };

  for (const field of schema.fields ?? []) {
    if (!field?.name || !PICKER_LIKE_COMPONENTS.has(field.component)) continue;
    const currentValue = nextData[field.name];
    if (currentValue == null) continue;

    const sourceItems = Array.isArray(currentValue)
      ? currentValue
      : (typeof currentValue === 'object' ? [currentValue] : []);
    if (sourceItems.length === 0) continue;

    const needsHydration = sourceItems.some((item) => item && typeof item === 'object' && item.id && !hasRichOptionMetadata(item));
    if (!needsHydration) continue;

    const targetSchemaId =
      (field as any).targetSchema ||
      (field as any).target_schema ||
      (field as any)['target-schema'] ||
      undefined;
    const referenceSchema = (field as any).referenceSchema;
    const referenceRelationTypeId = (field as any).referenceRelationTypeId;
    const referenceEntityId = (field as any).referenceEntityId;
    const staticQueryParams = (field as any).queryParams;
    const fieldColumnMap = (field as any).columnMap as any;

    let sourceUrl = (field as any).sourceUrl as string | undefined;
    if (sourceUrl) {
      const resolved = await replaceDynamicContextAsync(sourceUrl, { formSchema: schema, formData } as any);
      const resolvedQueryParams =
        staticQueryParams && typeof staticQueryParams === 'object'
          ? (replaceDynamicContextInObject(staticQueryParams, { formSchema: schema, formData } as any) as any)
          : staticQueryParams;
      sourceUrl = appendStaticQueryParams(resolved, resolvedQueryParams as any);
    } else if (referenceEntityId) {
      if (targetSchemaId === 'lookups') {
        sourceUrl = buildLookupOptionsUrl({ referenceEntityId, schema, values: formData });
      } else if (referenceSchema && referenceRelationTypeId) {
        const resolvedQueryParams =
          staticQueryParams && typeof staticQueryParams === 'object'
            ? (replaceDynamicContextInObject(staticQueryParams, { formSchema: schema, formData } as any) as any)
            : staticQueryParams;
        sourceUrl = buildReferenceFilterUrl({
          referenceSchema,
          referenceRelationTypeId,
          referenceEntityId,
          targetSchema: targetSchemaId,
          schema,
          values: formData,
          queryParams: resolvedQueryParams as any,
        });
      }
    }

    const idsToHydrate = sourceItems
      .filter(
        (item) =>
          item &&
          typeof item === 'object' &&
          item.id &&
          !isNotApplicableFieldValue(item) &&
          !isNotApplicableFieldValue(item.id) &&
          !hasRichOptionMetadata(item),
      )
      .map((item) => String(item.id));

    const hydratedByKey = new Map<string, any>();

    if (targetSchemaId && !sourceUrl) {
      await Promise.all(
        idsToHydrate.map(async (id) => {
          const response = await apiRequest<any>(`/api/data/${targetSchemaId}/${id}`);
          if (response.success && response.data) {
            const row = response.data;
            hydratedByKey.set(normalizeToken(id), {
              ...row,
              id: row.id ?? id,
              label: row.label ?? row.name ?? row.title ?? id,
              icon: row.icon,
              color: row.color,
            });
          }
        }),
      );
    } else if (sourceUrl) {
      const response = await apiRequest<any>(sourceUrl);
      if (response.success) {
        const columnMap =
          fieldColumnMap ??
          (sourceUrl.includes('/api/all-relations/')
            ? buildDefaultAllRelationsColumnMap(targetSchemaId)
            : buildDefaultAllRelationsColumnMap('lookups'));
        const itemMap = columnMap?.item ?? { id: 'id', label: 'label', icon: 'icon', color: 'color' };
        const rows = extractItemsFromPayload(response, columnMap);
        for (const row of rows) {
          const mapped = {
            ...row,
            id: getByPath(row, itemMap.id) ?? row?.id,
            label: getByPath(row, itemMap.label) ?? row?.label ?? row?.name ?? row?.title ?? row?.businessId ?? row?.code,
            icon: getByPath(row, itemMap.icon) ?? row?.icon,
            color: getByPath(row, itemMap.color) ?? row?.color,
            value: row?.value,
            businessId: row?.businessId,
            code: row?.code,
            name: row?.name,
            title: row?.title,
          };
          const keys = [
            mapped.id,
            mapped.value,
            mapped.businessId,
            mapped.code,
            mapped.label,
            mapped.name,
            mapped.title,
          ].map(normalizeToken).filter(Boolean);
          keys.forEach((k) => {
            if (!hydratedByKey.has(k)) hydratedByKey.set(k, mapped);
          });
        }
      }
    }

    const hydratedItems = sourceItems.map((item) => {
      if (!item || typeof item !== 'object') return item;
      if (!item.id || hasRichOptionMetadata(item)) return item;
      const lookupKey = normalizeToken(item.id);
      const hydrated = hydratedByKey.get(lookupKey);
      return hydrated ? { ...item, ...hydrated } : item;
    });

    nextData[field.name] = Array.isArray(currentValue) ? hydratedItems : (hydratedItems[0] ?? currentValue);
  }

  // Special case: process-activities keeps `entityType` in payload while schema field may not exist.
  // Hydrate it from the configured entityTypeGroup parameter items before submit.
  if (Array.isArray(nextData.entityType) && nextData.entityType.length > 0 && Array.isArray((schema as any).entityTypeGroup)) {
    const entityTypeGroupId = (schema as any).entityTypeGroup?.[0]?.id;
    const relationTypeId = 'HAS_PARAMETER_ITEM';
    if (entityTypeGroupId) {
      const response = await apiRequest<any>(
        `/api/all-relations/parameter-groups/${encodeURIComponent(String(entityTypeGroupId))}/parameter-items/${encodeURIComponent(relationTypeId)}?direction=both&parameterType=entity-type&page=1&limit=200`,
      );
      if (response.success) {
        const rows = extractItemsFromPayload(response, buildDefaultAllRelationsColumnMap());
        const hydratedByKey = new Map<string, any>();
        for (const row of rows) {
          const item = row?.data ?? row?.targetData ?? row?.otherData ?? row;
          const mapped = {
            id: item?.businessId ?? item?.code ?? item?.id ?? item?.value,
            businessId: item?.businessId ?? item?.id,
            label: item?.label ?? item?.name ?? item?.title ?? item?.businessId ?? item?.code ?? item?.id,
            icon: item?.icon,
            color: item?.color,
            targetSchema: item?.targetSchema,
            code: item?.code,
            value: item?.value,
            name: item?.name,
            title: item?.title,
          };
          const keys = [
            mapped.id,
            mapped.businessId,
            mapped.code,
            mapped.value,
            mapped.label,
            mapped.name,
            mapped.title,
          ]
            .map(normalizeToken)
            .filter(Boolean);
          keys.forEach((k) => {
            if (!hydratedByKey.has(k)) hydratedByKey.set(k, mapped);
          });
        }

        nextData.entityType = nextData.entityType.map((entry: any) => {
          if (!entry || typeof entry !== 'object' || !entry.id) return entry;
          if (hasRichOptionMetadata(entry)) return entry;
          const hydrated = hydratedByKey.get(normalizeToken(entry.id));
          return hydrated ? { ...entry, ...hydrated } : entry;
        });
      }
    }
  }

  // Hydrate entityCategory from entityCategoryGroup (same entity-type parameter-item source).
  if (Array.isArray(nextData.entityCategory) && nextData.entityCategory.length > 0 && Array.isArray((schema as any).entityCategoryGroup)) {
    const entityCategoryGroupId = (schema as any).entityCategoryGroup?.[0]?.id;
    const relationTypeId = 'HAS_PARAMETER_ITEM';
    if (entityCategoryGroupId) {
      const response = await apiRequest<any>(
        `/api/all-relations/parameter-groups/${encodeURIComponent(String(entityCategoryGroupId))}/parameter-items/${encodeURIComponent(relationTypeId)}?direction=both&parameterType=entity-type&page=1&limit=200`,
      );
      if (response.success) {
        const rows = extractItemsFromPayload(response, buildDefaultAllRelationsColumnMap());
        const hydratedByKey = new Map<string, any>();
        for (const row of rows) {
          const item = row?.data ?? row?.targetData ?? row?.otherData ?? row;
          const mapped = {
            id: item?.businessId ?? item?.code ?? item?.id ?? item?.value,
            businessId: item?.businessId ?? item?.id,
            label: item?.label ?? item?.name ?? item?.title ?? item?.businessId ?? item?.code ?? item?.id,
            icon: item?.icon,
            color: item?.color,
            targetSchema: item?.targetSchema,
            code: item?.code,
            value: item?.value,
            name: item?.name,
            title: item?.title,
          };
          const keys = [
            mapped.id,
            mapped.businessId,
            mapped.code,
            mapped.value,
            mapped.label,
            mapped.name,
            mapped.title,
          ]
            .map(normalizeToken)
            .filter(Boolean);
          keys.forEach((k) => {
            if (!hydratedByKey.has(k)) hydratedByKey.set(k, mapped);
          });
        }

        nextData.entityCategory = nextData.entityCategory.map((entry: any) => {
          if (!entry || typeof entry !== 'object' || !entry.id) return entry;
          if (hasRichOptionMetadata(entry)) return entry;
          const hydrated = hydratedByKey.get(normalizeToken(entry.id));
          return hydrated ? { ...entry, ...hydrated } : entry;
        });
      }
    }
  }

  return nextData;
}

export type FormModalMode = 'create' | 'edit';

export interface UseFormModalOptions {
  /**
   * Optional function to enrich form data before submission
   * For create mode: (formData) => enrichedData
   * For edit mode: (formData, entityId) => enrichedData
   */
  enrichData?: (formData: Record<string, any>, entityId?: string) => Record<string, any>;
  /**
   * Optional custom submit handler (e.g., action-form callApi)
   */
  customActionSubmit?: (formData: Record<string, any>, schema: FormSchema) => Promise<any>;
  /**
   * When true, successful customActionSubmit does not show the default action-completed toast.
   * Useful for local/draft submits that apply data without a server "action".
   */
  suppressCustomActionToast?: boolean;
  /**
   * Custom route to submit form data to (supports {{formData.*}} templates)
   */
  customSubmitRoute?: string;
  /**
   * HTTP method for custom submit route
   */
  customSubmitMethod?: 'POST' | 'PUT' | 'PATCH';
  /**
   * Reference entity data (the record that initiated the action) for template replacement or payload enrichment
   */
  referenceEntityData?: Record<string, any>;
  /**
   * Parent business schema when opening an action-form from quick actions.
   */
  parentFormSchema?: FormSchema;
  /**
   * Optional key to include reference entity data in submission payload
   */
  passParentDataAs?: string;
  
  /**
   * Optional callback when entity is successfully created/updated
   */
  onSuccess?: (data: any) => void;
  
  /**
   * Optional callback when form is saved as incomplete (to refresh lists without closing modal)
   */
  onIncompleteSave?: (data: any) => void;
  
  /**
   * Optional callback when modal is closed
   */
  onClose?: () => void;

  /**
   * When true, a successful save closes the modal unless the submit call overrides it.
   * Split Save / Update keeps the form open by default; use Save/Update and close for this.
   * @default false
   */
  closeOnSuccess?: boolean;

  /**
   * Optional function to supply an already-loaded schema to avoid refetching.
   * Return null to fall back to API.
   */
  getInitialSchema?: (schemaId: string) => FormSchema | null;

  /**
   * Optional function to supply already-loaded entity data (edit mode).
   * Return null to fall back to API fetch.
   */
  getInitialEntityData?: (schemaId: string, entityId?: string) => any | null;

  /**
   * Parent schema/instance when creating or updating a child from a parent
   * repeating-section / nested form. Sent as x-gradian-crud-source-* headers so
   * Genora allows mutations on parent-stamped (addOnly) children. Independent of
   * schema-level sourceSchemaForCrud.
   */
  crudSourceParentSchemaId?: string;
  crudSourceParentInstanceId?: string;
  /**
   * When true (addOnly repeating-section creates), stamp sourceSchema + sourceInstanceId
   * on the new child so standalone edits are locked to this parent.
   */
  stampCrudSourceOnCreate?: boolean;
}

export interface UseFormModalReturn {
  /**
   * Target schema for the form modal
   */
  targetSchema: FormBuilderSchema | null;
  
  /**
   * Current entity data (only for edit mode, pre-populated)
   */
  entityData: any | null;
  
  /**
   * Entity ID being edited (only for edit mode)
   */
  entityId: string | null;
  
  /**
   * Current mode: 'create' or 'edit'
   */
  mode: FormModalMode | null;
  
  /**
   * Whether the form modal is open
   */
  isOpen: boolean;
  
  /**
   * Whether form is currently submitting
   */
  isSubmitting: boolean;
  
  /**
   * Error message for the form
   */
  formError: string | null;
  
  /**
   * HTTP status code for form errors
   */
  formErrorStatusCode?: number;
  
  /**
   * Message from API response (shown in FormAlert)
   */
  formMessage: string | null;
  
  /**
   * Error message for schema/entity loading
   */
  loadError: string | null;
  
  /**
   * Whether schema/entity is currently loading
   */
  isLoading: boolean;
  
  /**
   * Open the form modal
   * @param schemaId - Schema ID for the form
   * @param modalMode - 'create' (default) or 'edit'
   * @param editEntityId - Entity ID (required for edit mode)
   */
  openFormModal: (schemaId: string, modalMode?: FormModalMode, editEntityId?: string) => Promise<void>;
  
  /**
   * Close the form modal
   */
  closeFormModal: () => void;
  
  /**
   * Handle form submission
   */
  handleSubmit: (formData: Record<string, any>) => Promise<Record<string, any> | void>;
  
  /**
   * Clear form error
   */
  clearFormError: () => void;
  
  /**
   * Clear load error
   */
  clearLoadError: () => void;
}

/**
 * Unified hook for managing form modals (create and edit) with dynamic schema loading
 * 
 * @param options - Configuration options for the hook
 * @returns Modal state and handlers
 * 
 * @example
 * ```tsx
 * // Create mode
 * const { openFormModal } = useFormModal({
 *   enrichData: (data) => ({ ...data, referenceId: currentItem.id }),
 *   onSuccess: () => console.log('Created!'),
 * });
 * await openFormModal(schemaId);
 * 
 * // Edit mode
 * const { openFormModal } = useFormModal({
 *   enrichData: (data, id) => ({ ...data, updatedAt: new Date() }),
 *   onSuccess: () => console.log('Updated!'),
 * });
 * await openFormModal(schemaId, 'edit', entityId);
 * ```
 */
export function useFormModal(
  options: UseFormModalOptions = {}
): UseFormModalReturn {
  const {
    enrichData,
    customActionSubmit,
    suppressCustomActionToast = false,
    customSubmitRoute,
    customSubmitMethod,
    referenceEntityData,
    passParentDataAs,
    onSuccess,
    onIncompleteSave,
    onClose,
    closeOnSuccess = false,
    getInitialSchema,
    getInitialEntityData,
    crudSourceParentSchemaId,
    crudSourceParentInstanceId,
    stampCrudSourceOnCreate = false,
  } = options;
  const { getCompanyId } = useCompanyStore();
  const queryClient = useQueryClient();
  const [targetSchema, setTargetSchema] = useState<FormBuilderSchema | null>(null);
  const [entityData, setEntityData] = useState<any | null>(null);
  const [entityId, setEntityId] = useState<string | null>(null);
  const [mode, setMode] = useState<FormModalMode | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formErrorStatusCode, setFormErrorStatusCode] = useState<number | undefined>(undefined);
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  
  // Track last toast shown to prevent duplicates
  const lastToastRef = useRef<{ schemaId?: string; entityId?: string; timestamp?: number } | null>(null);
  const submitInFlightRef = useRef(false);

  /** Bumped at each open start and on close; in-flight opens commit state only when generation still matches. */
  const openGenerationRef = useRef(0);

  // Keep latest callbacks without listing them in hook deps — inline functions from parents (e.g. DynamicPageRenderer)
  // would otherwise change every list refresh and recreate handleSubmit / closeFormModal, forcing huge form re-renders.
  const getInitialSchemaRef = useLatestRef(getInitialSchema);
  const getInitialEntityDataRef = useLatestRef(getInitialEntityData);

  const enrichDataRef = useLatestRef(enrichData);
  const customActionSubmitRef = useLatestRef(customActionSubmit);
  const suppressCustomActionToastRef = useLatestRef(suppressCustomActionToast);
  const customSubmitRouteRef = useLatestRef(customSubmitRoute);
  const customSubmitMethodRef = useLatestRef(customSubmitMethod);
  const referenceEntityDataRef = useLatestRef(referenceEntityData);
  const passParentDataAsRef = useLatestRef(passParentDataAs);
  const onSuccessRef = useLatestRef(onSuccess);
  const onIncompleteSaveRef = useLatestRef(onIncompleteSave);
  const onCloseRef = useLatestRef(onClose);
  const closeOnSuccessRef = useLatestRef(closeOnSuccess);
  const crudSourceParentSchemaIdRef = useLatestRef(crudSourceParentSchemaId);
  const crudSourceParentInstanceIdRef = useLatestRef(crudSourceParentInstanceId);
  const stampCrudSourceOnCreateRef = useLatestRef(stampCrudSourceOnCreate);
  const entityDataRef = useLatestRef(entityData);

  const getCrudSourceHeaders = useCallback(() => {
    const explicit = buildCrudSourceRequestHeaders(
      crudSourceParentSchemaIdRef.current,
      crudSourceParentInstanceIdRef.current,
    );
    if (explicit) return explicit;

    const stamp = parseCrudSourceInstanceStamp(
      entityDataRef.current as Record<string, unknown> | null,
    );
    if (stamp?.sourceSchema) {
      const fromStamp = buildCrudSourceRequestHeaders(
        stamp.sourceSchema,
        stamp.sourceInstanceId,
      );
      if (fromStamp) return fromStamp;
    }

    const requiredParent = targetSchema?.sourceSchemaForCrud?.trim();
    if (!requiredParent) return undefined;

    const { formSchema, formData, parentFormSchema } = useDynamicFormContextStore.getState();
    const parentSchemaId =
      parentFormSchema?.id === requiredParent
        ? parentFormSchema.id
        : formSchema?.id === requiredParent
          ? formSchema.id
          : undefined;
    if (!parentSchemaId) return undefined;

    const parentInstanceId =
      formData?.id != null ? String(formData.id) : undefined;
    return buildCrudSourceRequestHeaders(parentSchemaId, parentInstanceId);
  }, [targetSchema]);

  /**
   * Open form modal - unified function that handles both create and edit modes
   */
  const openFormModal = useCallback(async (
    schemaId: string,
    modalMode: FormModalMode | undefined = 'create',
    editEntityId?: string
  ) => {
    const generation = ++openGenerationRef.current;
    const isStaleOpen = () => openGenerationRef.current !== generation;

    const doneTotal = formModalDevTimeStart(
      `openFormModal total (${modalMode}${editEntityId ? ` id=${editEntityId}` : ''})`
    );
    formModalDevLog('openFormModal:start', { schemaId, modalMode, editEntityId });

    // Clear previous errors and messages
    setLoadError(null);
    setFormError(null);
    setFormMessage(null);
    setIsLoading(true);
    
    try {
      let schemaSource: FormSchema | null = null;
      
      // 1) Try to use an already-loaded schema if caller provided one
      const getInitialSchemaFn = getInitialSchemaRef.current;
      if (getInitialSchemaFn) {
        try {
          const tGetInit = formModalDevTimeStart('phase:getInitialSchema');
          schemaSource = getInitialSchemaFn(schemaId) ?? null;
          tGetInit(schemaSource ? 'hit' : 'miss');
        } catch (error) {
          loggingCustom(
            LogType.CLIENT_LOG,
            'warn',
            `getInitialSchema threw an error for ${schemaId}: ${error instanceof Error ? error.message : String(error)}`
          );
          schemaSource = null;
        }
      }

      // 2) If no cached schema available, fetch via client-side cache helper (IndexedDB + API fallback)
      if (!schemaSource) {
        const tSchema = formModalDevTimeStart('phase:getSchemaWithClientCache');
        const cachedOrFresh = await getSchemaWithClientCache(schemaId);
        tSchema();
        if (isStaleOpen()) {
          formModalDevLog('openFormModal:aborted', { reason: 'stale_after_schema', schemaId });
          doneTotal('aborted-stale');
          return;
        }
        if (!cachedOrFresh) {
          throw new Error(`Schema not found: ${schemaId}`);
        }
        schemaSource = cachedOrFresh;
        if (schemaSource.id) {
          const tCache = formModalDevTimeStart('phase:cacheSchemaClientSide');
          await cacheSchemaClientSide(schemaSource, { queryClient, persist: false });
          tCache();
          if (isStaleOpen()) {
            formModalDevLog('openFormModal:aborted', { reason: 'stale_after_cache_schema', schemaId });
            doneTotal('aborted-stale');
            return;
          }
        }
      }

      const tReconstruct = formModalDevTimeStart('phase:reconstructRegExp + asFormBuilderSchema');
      // Reconstruct RegExp objects (in-place) to avoid deep JSON clone on large schemas
      const rawSchema = reconstructRegExp(schemaSource) as FormSchema;
      
      // Validate schema structure
      if (!rawSchema?.id) {
        throw new Error(`Invalid schema structure: ${schemaId}`);
      }

      // Convert to form-builder schema
      const formBuilderSchema = asFormBuilderSchema(rawSchema);
      tReconstruct(`fields=${formBuilderSchema.fields?.length ?? 0}`);

      // Final validation
      if (!formBuilderSchema?.id || !formBuilderSchema?.name) {
        throw new Error('Schema conversion failed: missing required fields');
      }

      // For edit mode, fetch entity data
      if (modalMode === 'edit' && editEntityId) {
        let entitySource: any | null = null;
        const getInitialEntityDataFn = getInitialEntityDataRef.current;
        if (getInitialEntityDataFn) {
          try {
            const tInitEnt = formModalDevTimeStart('phase:getInitialEntityData');
            entitySource = getInitialEntityDataFn(schemaId, editEntityId) ?? null;
            tInitEnt(entitySource ? 'hit' : 'miss');
          } catch (error) {
            loggingCustom(LogType.CLIENT_LOG, 'warn', `getInitialEntityData threw an error, falling back to API fetch: ${error instanceof Error ? error.message : String(error)}`);
            entitySource = null;
          }
        }

        // Only fetch from API if we don't have initial entity data
        if (!entitySource) {
          const apiEndpoint = getDetailEndpoint(formBuilderSchema, editEntityId);
          const tEntity = formModalDevTimeStart(`phase:GET entity ${apiEndpoint}`);
          const entityResult = await apiRequest(apiEndpoint, {
            method: 'GET',
            callerName: 'useFormModal.loadEntity',
          });
          tEntity(entityResult.success ? 'ok' : 'fail');

          if (isStaleOpen()) {
            formModalDevLog('openFormModal:aborted', { reason: 'stale_after_entity_fetch', schemaId, editEntityId });
            doneTotal('aborted-stale');
            return;
          }

          if (!entityResult.success || !entityResult.data) {
            if (isStaleOpen()) {
              formModalDevLog('openFormModal:aborted', { reason: 'stale_after_entity_error', schemaId, editEntityId });
              doneTotal('aborted-stale');
              return;
            }
            // Handle error gracefully instead of throwing
            const errorMessage = entityResult.error || `Entity not found: ${editEntityId}`;
            loggingCustom(LogType.CLIENT_LOG, 'error', `Failed to load entity: ${errorMessage}`);
            setLoadError(errorMessage);
            setIsLoading(false);
            
            // Show toast notification for entity not found (only once per entity)
            const now = Date.now();
            const lastToast = lastToastRef.current;
            const isDuplicate = lastToast && 
              lastToast.schemaId === schemaId && 
              lastToast.entityId === editEntityId &&
              (now - (lastToast.timestamp || 0)) < 2000; // Prevent duplicates within 2 seconds
            
            if (!isDuplicate) {
              lastToastRef.current = { schemaId, entityId: editEntityId, timestamp: now };
              const lang = useLanguageStore.getState().language ?? 'en';
              toast.error(getT(TRANSLATION_KEYS.TOAST_ENTITY_NOT_FOUND, lang, getDefaultLanguage()), {
                description: errorMessage,
                duration: 5000,
              });
            }
            
            formModalDevLog('openFormModal:aborted', { reason: 'entity_load_failed', schemaId, editEntityId });
            doneTotal('aborted-entity');
            return; // Exit early without opening the modal
          }

          entitySource = entityResult.data;
        }

        // Apply HAS_FIELD_VALUE relations to entity so picker fields can be populated from relations
        const tRelations = formModalDevTimeStart('phase:applyHasFieldValueRelationsToEntity');
        const enrichedEntity = await applyHasFieldValueRelationsToEntity({
          schemaId,
          formBuilderSchema,
          entity: entitySource,
        });
        tRelations();

        if (isStaleOpen()) {
          formModalDevLog('openFormModal:aborted', { reason: 'stale_after_relations', schemaId, editEntityId });
          doneTotal('aborted-stale');
          return;
        }

        // Set entity data (either from initial source or API, enriched with relations)
        setEntityData(enrichedEntity);
        setEntityId(editEntityId);
      } else {
        // Create mode - clear entity data
        setEntityData(null);
        setEntityId(null);
      }

      if (isStaleOpen()) {
        formModalDevLog('openFormModal:aborted', { reason: 'stale_before_open', schemaId });
        doneTotal('aborted-stale');
        return;
      }

      // Set schema, mode, and open modal
      setTargetSchema(formBuilderSchema);
      setMode(modalMode);
      setIsOpen(true);
      formModalDevLog('openFormModal:ready', { schemaId, modalMode, open: true });
      doneTotal('success');
    } catch (err) {
      if (isStaleOpen()) {
        formModalDevLog('openFormModal:aborted', { reason: 'stale_on_error', schemaId });
        doneTotal('aborted-stale');
        return;
      }
      const errorMsg = err instanceof Error ? err.message : 'Failed to load form';
      loggingCustom(LogType.CLIENT_LOG, 'error', `Error opening ${modalMode} modal: ${err instanceof Error ? err.message : String(err)}`);
      setLoadError(errorMsg);
      formModalDevLog('openFormModal:error', { schemaId, message: errorMsg });
      doneTotal('error');
    } finally {
      if (!isStaleOpen()) {
        setIsLoading(false);
      }
    }
  }, [queryClient]);

  /**
   * Close form modal
   */
  const closeFormModal = useCallback(() => {
    openGenerationRef.current += 1;
    setIsLoading(false);
    setIsOpen(false);
    setTargetSchema(null);
    setEntityData(null);
    setEntityId(null);
    setMode(null);
    setFormError(null);
    setFormMessage(null);
    onCloseRef.current?.();
  }, []);

  /**
   * Handle form submission
   */
  const handleSubmit = useCallback(async (
    formData: Record<string, any>,
    submitOptions?: { isIncomplete?: boolean; closeOnSuccess?: boolean },
  ) => {
    if (!targetSchema) {
      loggingCustom(LogType.CLIENT_LOG, 'error', 'No target schema available for submission');
      return;
    }

    if (mode === 'edit' && !entityId) {
      loggingCustom(LogType.CLIENT_LOG, 'error', 'No entity ID available for edit submission');
      return;
    }

    if (submitInFlightRef.current) {
      return;
    }
    submitInFlightRef.current = true;

    const shouldCloseOnSuccess =
      typeof submitOptions?.closeOnSuccess === 'boolean'
        ? submitOptions.closeOnSuccess
        : closeOnSuccessRef.current;

    setFormError(null);
    setFormMessage(null);
    setIsSubmitting(true);

    /** Marks that the API responded with a non-success: form state was already set; outer catch must not override it. */
    let apiErrorHandled = false;

    try {
      // Filter form data to remove temporary IDs, hidden fields, etc.
      const filteredData = targetSchema
        ? filterFormDataForSubmission(formData, targetSchema, {
            keepEntityId: mode === 'edit', // Keep entity ID for edit mode
            removeRepeatingItemIds: true, // Remove temporary IDs from repeating sections
            removeEmptyValues: false, // Keep empty values (let backend decide)
          })
        : formData;

      const hydratedPickerData = await hydratePickerLikeValuesBeforeSubmit({
        schema: targetSchema,
        formData: filteredData,
      });

      // Enrich data if provided (pass entityId for edit mode)
      // Preserve incomplete flag when enriching data
      const incompleteFlag = hydratedPickerData.incomplete;
      const enrichFn = enrichDataRef.current;
      let enrichedData: Record<string, any> = enrichFn
        ? enrichFn(hydratedPickerData, mode === 'edit' ? entityId || undefined : undefined)
        : hydratedPickerData;
      
      // Ensure incomplete flag is preserved after enrichment
      if (incompleteFlag !== undefined) {
        enrichedData = { ...enrichedData, incomplete: incompleteFlag };
      }

      // Automatically add companyId from store if not already present
      // Only add for create mode or if entity doesn't have companyId (for edit mode)
      if (mode === 'create' || !enrichedData.companyId) {
        const companyId = getCompanyId();
        if (companyId !== null && companyId !== -1) {
          enrichedData = {
            ...enrichedData,
            companyId: String(companyId),
          };
        }
      }

      const passAs = passParentDataAsRef.current;
      const refEntity = referenceEntityDataRef.current;
      // Optionally attach reference entity data in payload
      let payloadData =
        passAs && refEntity
          ? { ...enrichedData, [passAs]: refEntity }
          : enrichedData;

      if (mode === 'create' && stampCrudSourceOnCreateRef.current) {
        const stamp = buildCrudSourceStampPayload(
          crudSourceParentSchemaIdRef.current,
          crudSourceParentInstanceIdRef.current,
        );
        if (stamp) {
          payloadData = { ...payloadData, ...stamp };
        }
      }

      // Allow template replacement to see reference entity data even if not included in payload
      const templateContext = refEntity
        ? { ...refEntity, ...payloadData }
        : payloadData;

      // If a custom action submit handler is provided (e.g., action-form callApi), use it and skip default data save
      const customAction = customActionSubmitRef.current;
      if (customAction) {
        try {
          await customAction(payloadData, targetSchema);
          if (!suppressCustomActionToastRef.current) {
            const lang = useLanguageStore.getState().language ?? 'en';
            const actionLabel = targetSchema.name || targetSchema.singular_name || 'Action';
            toast.success(getT(TRANSLATION_KEYS.TOAST_ACTION_COMPLETED, lang, getDefaultLanguage()).replace('{name}', actionLabel));
          }
          closeFormModal();
          onSuccessRef.current?.(payloadData);
          return;
        } catch (error) {
          // If error is 'skip-default-submit', continue with default submission for non-action forms
          if (error instanceof Error && error.message === 'skip-default-submit') {
            // Continue with default submission flow below
          } else {
            // Re-throw other errors
            throw error;
          }
        }
      }

      const customRoute = customSubmitRouteRef.current;
      const customMethod = customSubmitMethodRef.current;
      // Determine API endpoint and method based on mode or custom route
      const resolvedEndpoint = customRoute
        ? replaceDynamicContext(customRoute, {
            formSchema: targetSchema,
            formData: templateContext,
          })
        : (getExternalUrlConfig(targetSchema)?.externalBaseUrl ?? targetSchema.externalBaseUrl?.trim())
          ? mode === 'edit' && entityId
            ? getDetailEndpoint(targetSchema, entityId)
            : getListBaseEndpoint(targetSchema)
          : mode === 'edit' && entityId
            ? `/api/data/${targetSchema.id}/${entityId}`
            : `/api/data/${targetSchema.id}`;

      const method = customRoute
        ? customMethod || 'POST'
        : mode === 'edit'
          ? 'PUT'
          : 'POST';

      const result = await apiRequest<Record<string, any>>(resolvedEndpoint, {
        method,
        body: payloadData,
        headers: getCrudSourceHeaders(),
      });

      if (result.success) {
        const lang = useLanguageStore.getState().language ?? 'en';
        const defLang = getDefaultLanguage();
        const entityLabel = getSchemaTranslatedSingularName(
          targetSchema,
          lang,
          targetSchema.singular_name || targetSchema.name || targetSchema.title || 'Record'
        );
        // Check incomplete flag from enrichedData (submitted) or result.data (returned from API)
        const isIncomplete = enrichedData.incomplete === true || result.data?.incomplete === true;
        
        if (isIncomplete) {
          // Form is incomplete - don't close, show warning message
          const incompleteKey = mode === 'edit' ? TRANSLATION_KEYS.TOAST_X_SAVED_INCOMPLETE : TRANSLATION_KEYS.TOAST_X_CREATED_INCOMPLETE;
          const incompleteTitle = getT(incompleteKey, lang, defLang).replace('{name}', entityLabel);
          const incompleteDescription = getT(TRANSLATION_KEYS.TOAST_FORM_SAVED_INCOMPLETE_DESC, lang, defLang);

          toast.warning(incompleteTitle, { description: incompleteDescription });
          setFormMessage(incompleteDescription);
          // Don't close the form - keep it open so user can add repeating items
          // Update entityId if this was a create operation
          if (mode === 'create' && result.data?.id) {
            setEntityId(result.data.id);
            setMode('edit'); // Switch to edit mode so user can continue
            setEntityData(result.data); // Update entity data with the saved incomplete entity
            // Call onIncompleteSave to refresh the list without closing modal
            const onInc = onIncompleteSaveRef.current;
            if (onInc) {
              onInc(result.data);
            }
          } else if (mode === 'edit' && result.data) {
            // Update entity data when editing incomplete form
            setEntityData(result.data);
            // Call onIncompleteSave to refresh the list without closing modal
            const onInc2 = onIncompleteSaveRef.current;
            if (onInc2) {
              onInc2(result.data);
            }
          }
          // IMPORTANT: Do NOT call closeFormModal() - keep form open
          // IMPORTANT: Do NOT call onSuccess() when incomplete - it might close the modal
          // (onSuccess callbacks often reset state that controls modal visibility)
          // Explicitly ensure modal stays open
          setIsOpen(true);
          if (result.data) {
            await syncReferenceEntityAfterSave(targetSchema, result.data, enrichedData);
          }
          return result.data; // Return so FormLifecycleManager can use for flushPendingRelations sourceId
        } else {
          // For allowHierarchicalParent, hierarchy is defined by the entity's parent field only.
          // Do not create IS_PARENT_OF relations — that would duplicate the same information.

          // Form is complete - update entity data and close normally
          if (result.data) {
            setEntityData(result.data); // Update entity data with complete entity (incomplete flag cleared)
          }
          
          const successTitleKey = mode === 'edit' ? TRANSLATION_KEYS.TOAST_X_UPDATED : TRANSLATION_KEYS.TOAST_X_CREATED;
          const successTitle = getT(successTitleKey, lang, defLang).replace('{name}', entityLabel);
          const successDescKey = mode === 'edit' ? TRANSLATION_KEYS.TOAST_CHANGES_SAVED : TRANSLATION_KEYS.TOAST_RECORD_CREATED_SUCCESS;
          const successDescription = getT(successDescKey, lang, defLang);

          toast.success(successTitle, { description: successDescription });
          if (result.data) {
            await syncReferenceEntityAfterSave(targetSchema, result.data, enrichedData);
          }
          if (shouldCloseOnSuccess) {
            closeFormModal();
          } else if (result.data) {
            // Stay open: promote create → edit so process-flow context / send can load.
            if (mode === 'create' && result.data.id) {
              setEntityId(String(result.data.id));
              setMode('edit');
            }
            setEntityData(result.data);
            setIsOpen(true);
          }
          onSuccessRef.current?.(result.data);
          return result.data; // Return so FormLifecycleManager can use for flushPendingRelations sourceId
        }
      } else {
        const action = mode === 'edit' ? 'update' : 'create';
        loggingCustom(LogType.CLIENT_LOG, 'error', `Failed to ${action} ${targetSchema.name}: ${result.error}`);

        // If both error and message exist, show error on top and message in FormAlert
        if (result.error && result.message) {
          setFormError(typeof result.error === 'string' ? result.error : JSON.stringify(result.error));
          setFormMessage(typeof result.message === 'string' ? result.message : JSON.stringify(result.message));
        } else {
          // Only error or only message
          const errorText = result.error || result.message;
          setFormError(typeof errorText === 'string' ? errorText : (errorText ? JSON.stringify(errorText) : `Failed to ${action} ${targetSchema.name}. Please try again.`));
          setFormMessage(null);
        }
        setFormErrorStatusCode(result.statusCode);
        const errorText =
          (typeof result.message === 'string' && result.message.trim()) ||
          (typeof result.error === 'string' && result.error.trim()) ||
          `Failed to ${action} ${targetSchema.name}. Please try again.`;
        // Mark as handled so the outer catch does not re-set formError / show a duplicate toast.
        apiErrorHandled = true;
        throw new Error(errorText);
      }
    } catch (error) {
      const action = mode === 'edit' ? 'update' : 'create';
      if (apiErrorHandled) {
        // Form state (formError, formMessage, statusCode) was already set above; just re-throw
        // so FormLifecycleManager knows the submission failed — no duplicate toast or log needed.
        throw error;
      }
      loggingCustom(LogType.CLIENT_LOG, 'error', `Error ${action}ing ${targetSchema.name}: ${error instanceof Error ? error.message : String(error)}`);
      const toastText =
        error instanceof Error
          ? error.message
          : `Failed to ${action} ${targetSchema.name}. Please try again.`;
      setFormError(toastText);
      setFormMessage(null);
      toast.error(toastText);
      throw error;
    } finally {
      submitInFlightRef.current = false;
      setIsSubmitting(false);
    }
  }, [targetSchema, mode, entityId, closeFormModal, getCompanyId]);

  const clearFormError = useCallback(() => {
    setFormError(null);
    setFormMessage(null);
    setFormErrorStatusCode(undefined);
  }, []);

  const clearLoadError = useCallback(() => {
    setLoadError(null);
  }, []);

  return {
    targetSchema,
    entityData,
    entityId,
    mode,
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
  };
}

