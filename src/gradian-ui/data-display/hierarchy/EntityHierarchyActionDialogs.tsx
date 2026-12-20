'use client';

import React, { useCallback, useMemo } from 'react';
import { FormModal, AuditTrailDialog } from '@/gradian-ui/form-builder';
import { PopupPicker } from '@/gradian-ui/form-builder/form-elements/components/PopupPicker';
import { ConfirmationMessage } from '@/gradian-ui/form-builder/form-elements';
import { DiscussionsDialog } from '@/gradian-ui/communication';
import { BulkAiGeneratorDialog } from '@/gradian-ui/ai/builder/components/BulkAiGeneratorDialog';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { asFormSchema } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { getParentIdFromEntity } from '@/gradian-ui/schema-manager/utils/hierarchy-utils';
import type { HierarchyMutation } from '@/gradian-ui/schema-manager/utils/hierarchy-mutation.util';
import {
  buildUpsertMutationFromEntity,
  normalizeEntityFromMutationResult,
} from '@/gradian-ui/schema-manager/utils/hierarchy-mutation.util';
import {
  getSingleValueByRole,
  getValueByRole,
} from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import { getPrimaryDisplayString } from '@/gradian-ui/data-display/utils/value-display';
import { useCompanyStore } from '@/stores/company.store';
import { useLanguageStore } from '@/stores/language.store';
import {
  getDefaultLanguage,
  getT,
  resolveDisplayLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useUserStore } from '@/stores/user.store';

const EMPTY_ID_LIST: string[] = [];

/** Hierarchy dialog labels: MultilingualText must not become "[object Object]". */
function resolveHierarchyEntityLabel(
  schema: FormSchema,
  entity: Record<string, unknown> | null | undefined,
  language: string,
  defaultLang: string,
): string {
  if (!entity) return '';
  const raw =
    getValueByRole(schema, entity, 'title') ||
    entity.name ||
    entity.title ||
    entity.id ||
    '';
  return (
    resolveDisplayLabel(raw, language, defaultLang).trim() ||
    getPrimaryDisplayString(raw) ||
    (typeof raw === 'string' || typeof raw === 'number' ? String(raw) : '') ||
    ''
  );
}

export interface EntityHierarchyActionDialogsProps {
  schema: FormSchema;
  dialogState: ReturnType<
    typeof import('./useEntityHierarchyActions').useEntityHierarchyActions
  >['dialogState'];
  enrichCreateData?: (formData: Record<string, any>) => Record<string, any>;
  enrichEditData?: (formData: Record<string, any>) => Record<string, any>;
  onCreateSuccess?: (mutation: HierarchyMutation) => void | Promise<void>;
  onEditSuccess?: (mutation: HierarchyMutation) => void | Promise<void>;
  onEditIncompleteSave?: () => void | Promise<void>;
  hideCreateModal?: boolean;
  hideEditModal?: boolean;
}

export const EntityHierarchyActionDialogs: React.FC<EntityHierarchyActionDialogsProps> = ({
  schema,
  dialogState,
  enrichCreateData,
  enrichEditData,
  onCreateSuccess,
  onEditSuccess,
  onEditIncompleteSave,
  hideCreateModal = false,
  hideEditModal = false,
}) => {
  const { selectedCompany } = useCompanyStore();
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const singularName = dialogState.resolvedSingularName;

  const {
    deleteConfirmDialog,
    setDeleteConfirmDialog,
    confirmDelete,
    changeParentPickerOpen,
    setChangeParentPickerOpen,
    entityForParentChange,
    setEntityForParentChange,
    handleParentSelected,
    fixedParentForCreate,
    createModalOpen,
    closeCreateModal,
    bulkAiParent,
    bulkAiOpen,
    closeBulkAiModal,
    editEntityId,
    closeEditModal,
    openDiscussionForRowId,
    setOpenDiscussionForRowId,
    auditTrailInstanceId,
    setAuditTrailInstanceId,
    handleMutationSuccess,
  } = dialogState;

  const createInitialValues = useMemo(() => {
    const base: Record<string, any> = {};

    if (fixedParentForCreate && schema?.allowHierarchicalParent) {
      base.parent = [
        {
          id: String(fixedParentForCreate.id),
          label:
            resolveHierarchyEntityLabel(
              schema,
              fixedParentForCreate,
              language,
              defaultLang,
            ) || String(fixedParentForCreate.id),
          icon:
            getSingleValueByRole(
              schema,
              fixedParentForCreate,
              'icon',
              (fixedParentForCreate as any).icon,
            ) || undefined,
        },
      ];
    }

    const isCompanyBased = schema?.isNotCompanyBased !== true;
    if (
      schema?.canSelectMultiCompanies &&
      isCompanyBased &&
      selectedCompany &&
      selectedCompany.id !== -1
    ) {
      base.relatedCompanies = [
        {
          id: String(selectedCompany.id),
          label:
            (selectedCompany as any).name ||
            (selectedCompany as any).title ||
            (selectedCompany as any).abbreviation ||
            String(selectedCompany.id),
        },
      ];
    }

    return Object.keys(base).length > 0 ? base : undefined;
  }, [fixedParentForCreate, schema, selectedCompany, language, defaultLang]);

  const defaultEnrichFormData = useCallback(
    (formData: Record<string, any>) => {
      const companyId =
        !schema?.isNotCompanyBased &&
        selectedCompany?.id &&
        selectedCompany.id !== -1
          ? String(selectedCompany.id)
          : undefined;

      return {
        ...formData,
        ...(formData.companyId ? {} : companyId ? { companyId } : {}),
      };
    },
    [schema?.isNotCompanyBased, selectedCompany],
  );

  const handleCreateSuccess = useCallback(
    async (data: unknown) => {
      closeCreateModal();
      const entity = normalizeEntityFromMutationResult(data);
      const mutation: HierarchyMutation = entity
        ? buildUpsertMutationFromEntity(entity, {
            expandParentId:
              getParentIdFromEntity(entity) ??
              (fixedParentForCreate?.id != null
                ? String(fixedParentForCreate.id)
                : undefined),
          })
        : { type: 'upsert', entities: [] };
      if (onCreateSuccess) {
        await onCreateSuccess(mutation);
      } else {
        await handleMutationSuccess(mutation);
      }
    },
    [closeCreateModal, fixedParentForCreate, onCreateSuccess, handleMutationSuccess],
  );

  const handleEditSuccess = useCallback(
    async (data: unknown) => {
      closeEditModal();
      const entity = normalizeEntityFromMutationResult(data);
      const mutation: HierarchyMutation = entity
        ? buildUpsertMutationFromEntity(entity)
        : { type: 'upsert', entities: [] };
      if (onEditSuccess) {
        await onEditSuccess(mutation);
      } else {
        await handleMutationSuccess(mutation);
      }
    },
    [closeEditModal, onEditSuccess, handleMutationSuccess],
  );

  const changeParentExcludeIds = useMemo(
    () =>
      entityForParentChange?.id != null
        ? [String(entityForParentChange.id)]
        : EMPTY_ID_LIST,
    [entityForParentChange?.id],
  );

  const changeParentSelectedIds = useMemo(() => {
    const parentId = getParentIdFromEntity(entityForParentChange);
    return parentId ? [parentId] : EMPTY_ID_LIST;
  }, [entityForParentChange]);

  const fixedHierarchicalParentForBulkAi = useMemo(() => {
    if (!bulkAiParent?.id) return null;
    return {
      id: String(bulkAiParent.id),
      label:
        resolveHierarchyEntityLabel(schema, bulkAiParent, language, defaultLang) ||
        String(bulkAiParent.id),
      icon:
        getSingleValueByRole(schema, bulkAiParent, 'icon', (bulkAiParent as any).icon) ||
        undefined,
    };
  }, [bulkAiParent, schema, language, defaultLang]);

  const handleBulkAiItemsCreated = useCallback(
    async (entities: Record<string, any>[]) => {
      closeBulkAiModal();
      const expandParentId =
        bulkAiParent?.id != null
          ? String(bulkAiParent.id)
          : entities.map((e) => getParentIdFromEntity(e)).find(Boolean) ?? undefined;
      const mutation: HierarchyMutation = {
        type: 'upsert',
        entities: entities.filter((e) => e?.id != null),
        expandParentId,
      };
      if (onCreateSuccess) {
        await onCreateSuccess(mutation);
      } else {
        await handleMutationSuccess(mutation);
      }
    },
    [bulkAiParent, closeBulkAiModal, onCreateSuccess, handleMutationSuccess],
  );

  return (
    <>
      {!hideCreateModal && createModalOpen && schema?.id && (
        <FormModal
          schemaId={schema.id}
          mode="create"
          getInitialSchema={(requestedId) => (requestedId === schema.id ? schema : null)}
          initialValues={createInitialValues}
          enrichData={enrichCreateData ?? defaultEnrichFormData}
          onSuccess={handleCreateSuccess}
          onIncompleteSave={handleCreateSuccess}
          onClose={closeCreateModal}
        />
      )}

      {bulkAiOpen &&
        schema?.id &&
        schema.allowHierarchicalParent === true &&
        schema.allowFillWithAi === true &&
        fixedHierarchicalParentForBulkAi && (
        <BulkAiGeneratorDialog
          isOpen={bulkAiOpen}
          onClose={closeBulkAiModal}
          targetSchema={schema}
          parentFormData={bulkAiParent ?? {}}
          parentSchemaId={schema.id}
          fixedHierarchicalParent={fixedHierarchicalParentForBulkAi}
          createAsIncomplete={false}
          onItemsCreated={handleBulkAiItemsCreated}
        />
      )}

      {!hideEditModal && editEntityId && schema?.id && (
        <FormModal
          key={`edit-${editEntityId}-${schema.id}`}
          schemaId={schema.id}
          entityId={editEntityId}
          mode="edit"
          getInitialSchema={(requestedId) => (schema && requestedId === schema.id ? schema : null)}
          enrichData={enrichEditData ?? defaultEnrichFormData}
          onSuccess={handleEditSuccess}
          onIncompleteSave={onEditIncompleteSave ?? handleEditSuccess}
          onClose={closeEditModal}
        />
      )}

      <ConfirmationMessage
        isOpen={deleteConfirmDialog.open}
        radixModal
        onOpenChange={(open: boolean) =>
          setDeleteConfirmDialog((prev) =>
            open ? { ...prev, open: true } : { open: false, entity: null },
          )
        }
        title={[
          { en: `Delete ${singularName}` },
          { fa: `حذف ${singularName}` },
        ]}
        message={
          deleteConfirmDialog.entity
            ? (() => {
                const itemName =
                  resolveHierarchyEntityLabel(
                    schema,
                    deleteConfirmDialog.entity!,
                    language,
                    defaultLang,
                  ) || String(deleteConfirmDialog.entity!.id ?? '');
                return {
                  en: `Are you sure you want to delete "${itemName}"? This action cannot be undone.`,
                  fa: `آیا مطمئن هستید که می‌خواهید "${itemName}" را حذف کنید؟ این عمل قابل بازگشت نیست.`,
                } as Record<string, string>;
              })()
            : ''
        }
        variant="destructive"
        buttons={[
          {
            label: getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang),
            variant: 'outline',
            action: () => setDeleteConfirmDialog({ open: false, entity: null }),
          },
          {
            label: getT(TRANSLATION_KEYS.BUTTON_DELETE, language, defaultLang),
            variant: 'destructive',
            icon: 'Trash2',
            action: () => confirmDelete(),
          },
        ]}
      />

      {schema?.allowHierarchicalParent && (changeParentPickerOpen || entityForParentChange) && (
        <PopupPicker
          isOpen={changeParentPickerOpen}
          onClose={() => {
            setChangeParentPickerOpen(false);
            setEntityForParentChange(null);
          }}
          schemaId={schema.id}
          schema={schema as any}
          onSelect={handleParentSelected}
          title={`Change parent for ${singularName}`}
          description={`Select a new parent ${singularName} for this ${singularName}`}
          excludeIds={changeParentExcludeIds}
          selectedIds={changeParentSelectedIds}
          canViewList
          viewListUrl={`/page/${schema.id}`}
          allowMultiselect={false}
          requireConfirm
        />
      )}

      {schema?.id && openDiscussionForRowId && (
        <DiscussionsDialog
          isOpen
          onOpenChange={(open) => !open && setOpenDiscussionForRowId(null)}
          config={{
            schemaId: schema.id,
            instanceId: openDiscussionForRowId,
            currentUserId: useUserStore.getState().user?.id ?? undefined,
          }}
        />
      )}

      {schema?.id && auditTrailInstanceId && (
        <AuditTrailDialog
          isOpen
          onOpenChange={(open) => !open && setAuditTrailInstanceId(null)}
          schemaId={schema.id}
          instanceId={auditTrailInstanceId}
          schema={asFormSchema(schema)}
        />
      )}
    </>
  );
};
