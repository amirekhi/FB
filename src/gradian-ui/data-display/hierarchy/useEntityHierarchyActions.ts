'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/ui/sonner';
import { buildHierarchyTree, getParentIdFromEntity } from '@/gradian-ui/schema-manager/utils/hierarchy-utils';
import type { HierarchyMutation } from '@/gradian-ui/schema-manager/utils/hierarchy-mutation.util';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { useCompanyStore } from '@/stores/company.store';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getSchemasWithClientCache } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import type { RelationCalculationSpec } from '@/gradian-ui/shared/types/relation-calculation-spec';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';

function reconstructRegExp(obj: any): any {
  if (obj && typeof obj === 'object') {
    if (obj.__regexp === true && obj.source) {
      return new RegExp(obj.source, obj.flags || '');
    }
    if (Array.isArray(obj)) {
      return obj.map((item) => reconstructRegExp(item));
    }
    const result: Record<string, unknown> = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        result[key] = reconstructRegExp(obj[key]);
      }
    }
    return result;
  }
  return obj;
}

export interface UseEntityHierarchyActionsOptions {
  schema: FormSchema;
  items: any[];
  deleteEntity: (id: string) => Promise<{ success: boolean; error?: string }>;
  onAfterMutation?: (mutation: HierarchyMutation) => void | Promise<void>;
  deleteDescendants?: boolean;
  relationCalculationSpecs?: RelationCalculationSpec[];
  singularName?: string;
}

export function useEntityHierarchyActions({
  schema,
  items,
  deleteEntity,
  onAfterMutation,
  deleteDescendants = true,
  relationCalculationSpecs,
  singularName,
}: UseEntityHierarchyActionsOptions) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { selectedCompany } = useCompanyStore();
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const resolvedSingularName = singularName || schema?.singular_name || 'Record';

  const [deleteConfirmDialog, setDeleteConfirmDialog] = useState<{
    open: boolean;
    entity: any | null;
  }>({ open: false, entity: null });
  const [changeParentPickerOpen, setChangeParentPickerOpen] = useState(false);
  const [entityForParentChange, setEntityForParentChange] = useState<any | null>(null);
  const [fixedParentForCreate, setFixedParentForCreate] = useState<any | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [bulkAiParent, setBulkAiParent] = useState<any | null>(null);
  const [bulkAiOpen, setBulkAiOpen] = useState(false);
  const [editEntityId, setEditEntityId] = useState<string | null>(null);
  const [openDiscussionForRowId, setOpenDiscussionForRowId] = useState<string | null>(null);
  const [auditTrailInstanceId, setAuditTrailInstanceId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionBusyByEntityId, setActionBusyByEntityId] = useState<
    Record<string, 'view' | 'edit'>
  >({});
  const [relationTargetSchemasById, setRelationTargetSchemasById] = useState<
    Record<string, FormSchema | undefined>
  >({});

  useEffect(() => {
    if (!queryClient || !schema?.id) return;
    const specs = relationCalculationSpecs;
    if (!specs?.length) {
      setRelationTargetSchemasById({});
      return;
    }
    const ids = Array.from(
      new Set(
        specs
          .map((s) => s.otherSchemaId)
          .filter((id): id is string => Boolean(id && id !== schema.id)),
      ),
    );
    if (ids.length === 0) {
      setRelationTargetSchemasById({});
      return;
    }
    let cancelled = false;
    getSchemasWithClientCache(ids)
      .then((schemas) => {
        if (cancelled) return;
        const next: Record<string, FormSchema | undefined> = {};
        for (const target of schemas) {
          if (!target?.id) continue;
          const reconstructed = reconstructRegExp(target) as FormSchema;
          queryClient.setQueryData(['schemas', target.id], reconstructed);
          next[target.id] = reconstructed;
        }
        setRelationTargetSchemasById(next);
      })
      .catch((err) => {
        loggingCustom(
          LogType.CLIENT_LOG,
          'warn',
          `[useEntityHierarchyActions] relation calc target schema preload: ${err instanceof Error ? err.message : String(err)}`,
        );
      });
    return () => {
      cancelled = true;
    };
  }, [queryClient, schema?.id, relationCalculationSpecs]);

  const handleOpenCreateModal = useCallback(
    (parent?: any) => {
      const isNotCompanyBased =
        schema?.isNotCompanyBased === true || schema?.id === 'companies';
      const isCompanyBased = !isNotCompanyBased;

      if (isCompanyBased) {
        if (!selectedCompany || selectedCompany.id === -1) {
          toast.warning(
            getT(TRANSLATION_KEYS.TOAST_SELECT_COMPANY_TO_CREATE, language, defaultLang),
            {
              description: getT(
                TRANSLATION_KEYS.TOAST_SELECT_COMPANY_TO_CREATE_DESCRIPTION,
                language,
                defaultLang,
              ),
            },
          );
          return;
        }
      }

      if (schema?.id) {
        setFixedParentForCreate(parent || null);
        setCreateModalOpen(true);
      }
    },
    [schema?.id, schema?.isNotCompanyBased, selectedCompany, language, defaultLang],
  );

  const handleOpenBulkAiForParent = useCallback(
    (parent?: any) => {
      if (!parent?.id || !schema?.id || schema.allowHierarchicalParent !== true) return;
      if (schema.allowFillWithAi !== true) return;

      const isNotCompanyBased =
        schema?.isNotCompanyBased === true || schema?.id === 'companies';
      const isCompanyBased = !isNotCompanyBased;

      if (isCompanyBased) {
        if (!selectedCompany || selectedCompany.id === -1) {
          toast.warning(
            getT(TRANSLATION_KEYS.TOAST_SELECT_COMPANY_TO_CREATE, language, defaultLang),
            {
              description: getT(
                TRANSLATION_KEYS.TOAST_SELECT_COMPANY_TO_CREATE_DESCRIPTION,
                language,
                defaultLang,
              ),
            },
          );
          return;
        }
      }

      setBulkAiParent(parent);
      setBulkAiOpen(true);
    },
    [
      schema?.id,
      schema?.allowHierarchicalParent,
      schema?.allowFillWithAi,
      schema?.isNotCompanyBased,
      selectedCompany,
      language,
      defaultLang,
    ],
  );

  const handleViewDetailPage = useCallback(
    (entity: any) => {
      if (!entity?.id || !schema?.id) return;
      const id = String(entity.id);
      if (actionBusyByEntityId[id]) return;
      setActionBusyByEntityId((prev) => ({ ...prev, [id]: 'view' }));
      router.push(`/page/${schema.id}/${entity.id}`);
    },
    [router, schema?.id, actionBusyByEntityId],
  );

  const resolveViewHref = useCallback(
    (entity: any) => {
      if (!entity?.id || !schema?.id) return undefined;
      return `/page/${schema.id}/${encodeURIComponent(String(entity.id))}`;
    },
    [schema?.id],
  );

  const handleDeleteWithConfirmation = useCallback((entity: any) => {
    window.setTimeout(() => {
      setDeleteConfirmDialog({ open: true, entity });
    }, 0);
  }, []);

  const confirmDelete = useCallback(async () => {
    if (!deleteConfirmDialog.entity) return;

    const deleteOne = async (entity: any) => {
      const id = entity?.id;
      if (id == null || id === '') {
        throw new Error('Failed to delete entity');
      }
      const result = await deleteEntity(String(id));
      if (!result.success) {
        throw new Error(result.error || 'Failed to delete entity');
      }
    };

    try {
      let deletedIds = [String(deleteConfirmDialog.entity.id)];

      if (deleteDescendants && Array.isArray(items) && items.length > 0) {
        const { nodeMap } = buildHierarchyTree(items);
        const rootId = String(deleteConfirmDialog.entity.id ?? '');

        if (rootId && nodeMap.has(rootId)) {
          const idsToDelete = new Set<string>();
          const collectDescendants = (id: string) => {
            if (idsToDelete.has(id)) return;
            idsToDelete.add(id);
            const node = nodeMap.get(id);
            if (!node) return;
            for (const child of node.children) {
              collectDescendants(child.id);
            }
          };
          collectDescendants(rootId);
          deletedIds = [...idsToDelete];

          for (const id of idsToDelete) {
            const entityToDelete = items.find((e) => String(e.id) === id);
            if (entityToDelete) {
              await deleteOne(entityToDelete);
            }
          }
        } else {
          await deleteOne(deleteConfirmDialog.entity);
        }
      } else {
        await deleteOne(deleteConfirmDialog.entity);
      }

      setDeleteConfirmDialog({ open: false, entity: null });
      await onAfterMutation?.({
        type: 'remove',
        ids: deletedIds,
        includeDescendants: false,
      });
      queueMicrotask(() => {
        toast.success(
          getT(TRANSLATION_KEYS.TOAST_X_DELETED, language, defaultLang).replace(
            '{name}',
            resolvedSingularName,
          ),
          { engine: 'sileo' },
        );
      });
    } catch (error) {
      loggingCustom(
        LogType.CLIENT_LOG,
        'error',
        `Error deleting entity: ${error instanceof Error ? error.message : String(error)}`,
      );
      toast.error(error instanceof Error ? error.message : 'Failed to delete entity', {
        engine: 'sileo',
      });
    }
  }, [
    deleteConfirmDialog.entity,
    deleteEntity,
    deleteDescendants,
    items,
    onAfterMutation,
    language,
    defaultLang,
    resolvedSingularName,
  ]);

  const handleEditEntity = useCallback(
    (entity: any) => {
      if (!entity?.id || !schema?.id) return;
      const id = String(entity.id);
      if (actionBusyByEntityId[id]) return;
      setActionBusyByEntityId((prev) => ({ ...prev, [id]: 'edit' }));
      setEditEntityId(id);
    },
    [schema?.id, actionBusyByEntityId],
  );

  const handleChangeParent = useCallback(
    (entity: any) => {
      if (!entity?.id || !schema?.id) return;
      setEntityForParentChange(entity);
      setChangeParentPickerOpen(true);
    },
    [schema?.id],
  );

  const handleParentSelected = useCallback(
    async (selections: any[]) => {
      if (!entityForParentChange || !schema?.id || !selections || selections.length === 0) {
        setChangeParentPickerOpen(false);
        setEntityForParentChange(null);
        return;
      }

      const newParentId = selections[0]?.id ? String(selections[0].id) : null;
      const childId = String(entityForParentChange.id);

      try {
        setIsSubmitting(true);

        if (newParentId) {
          if (newParentId === childId) {
            throw new Error('Invalid parent: an item cannot be its own parent.');
          }

          const { nodeMap } = buildHierarchyTree(items || []);
          const descendantIds = new Set<string>();
          const stack = [...(nodeMap.get(childId)?.children ?? [])];
          while (stack.length > 0) {
            const current = stack.pop();
            if (!current) continue;
            if (descendantIds.has(current.id)) continue;
            descendantIds.add(current.id);
            if (current.children?.length) {
              stack.push(...current.children);
            }
          }

          if (descendantIds.has(newParentId)) {
            throw new Error('Invalid parent: cannot assign a descendant as parent (loop detected).');
          }
        }

        const updateResponse = await apiRequest(`/api/data/${schema.id}/${childId}`, {
          method: 'PUT',
          body: {
            ...entityForParentChange,
            parent: newParentId,
          },
        });

        if (!updateResponse.success) {
          throw new Error(updateResponse.error || 'Failed to update parent');
        }

        toast.success(
          getT(TRANSLATION_KEYS.TOAST_PARENT_UPDATED_SUCCESS, language, defaultLang),
        );
        setChangeParentPickerOpen(false);
        const previousParentId = getParentIdFromEntity(entityForParentChange);
        const updatedEntity = updateResponse.data ?? {
          ...entityForParentChange,
          parent: newParentId,
        };
        setEntityForParentChange(null);
        await onAfterMutation?.({
          type: 'reparent',
          entityId: childId,
          entity: updatedEntity,
          previousParentId,
          newParentId,
          expandParentId: newParentId,
        });
      } catch (error) {
        loggingCustom(
          LogType.CLIENT_LOG,
          'error',
          `Failed to change parent: ${error instanceof Error ? error.message : String(error)}`,
        );
        toast.error(
          error instanceof Error
            ? error.message
            : getT(TRANSLATION_KEYS.TOAST_FAILED_TO_CHANGE_PARENT, language, defaultLang),
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [entityForParentChange, schema?.id, items, onAfterMutation, language, defaultLang],
  );

  const closeCreateModal = useCallback(() => {
    setFixedParentForCreate(null);
    setCreateModalOpen(false);
  }, []);

  const closeBulkAiModal = useCallback(() => {
    setBulkAiOpen(false);
    setBulkAiParent(null);
  }, []);

  const closeEditModal = useCallback(() => {
    setEditEntityId((current) => {
      if (current) {
        setActionBusyByEntityId((prev) => {
          const next = { ...prev };
          delete next[current];
          return next;
        });
      }
      return null;
    });
  }, []);

  const handleMutationSuccess = useCallback(
    async (mutation: HierarchyMutation) => {
      await onAfterMutation?.(mutation);
    },
    [onAfterMutation],
  );

  return {
    handlers: {
      onAddChild: handleOpenCreateModal,
      onAddChildWithAi: handleOpenBulkAiForParent,
      onEdit: handleEditEntity,
      onDelete: handleDeleteWithConfirmation,
      onChangeParent: handleChangeParent,
      onViewDetail: handleViewDetailPage,
      resolveViewHref,
      onDiscussions: (entity: any) => setOpenDiscussionForRowId(String(entity.id)),
      onAuditTrail: (entity: any) => setAuditTrailInstanceId(String(entity.id)),
    },
    relationTargetSchemasById,
    dialogState: {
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
      isSubmitting,
      resolvedSingularName,
      isEditLoading: Object.fromEntries(
        Object.entries(actionBusyByEntityId)
          .filter(([, action]) => action === 'edit')
          .map(([id]) => [id, true]),
      ),
    },
  };
}
