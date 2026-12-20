'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { HierarchyActionsMenu } from '@/gradian-ui/data-display/hierarchy/HierarchyActionsMenu';
import {
  ConfirmationMessage,
  type TranslatableText,
} from '@/gradian-ui/form-builder/form-elements/components/ConfirmationMessage';
import {
    deleteRelationTableRow,
    type RelationDeleteType,
} from '@/gradian-ui/ai/builder/utils/ai-response-delete.util';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { toast } from '@/components/ui/sonner';
import type { QuickAction } from '@/gradian-ui/schema-manager/types/form-schema';

const SET_IS_CURRENT_ACTION_ID = 'set-is-current';

type RelationActionCellProps = {
  itemId: string | number;
  relationId?: string | null;
  schemaId?: string;
  targetSchemaId?: string;
  deleteType?: RelationDeleteType;
  promptHistoryId?: string | null;
  onView?: (itemId: string | number) => void;
  onEdit?: (itemId: string | number) => void;
  onDeleted?: () => Promise<void> | void;
  onDeleteClick?: (relationId: string | number, itemId: string | number) => void;
  permissions?: string[];
  /** When true, show Set as current in the ellipsis menu (unless already current). */
  allowSetIsCurrent?: boolean;
  /** Edge isCurrent from all-relations row (`__isCurrent`). */
  isCurrent?: boolean;
  /** Called after a successful set-current PATCH so the parent can refresh. */
  onSetIsCurrent?: () => Promise<void> | void;
};

export function RelationActionCell({
  itemId,
  relationId,
  schemaId,
  targetSchemaId,
  deleteType = 'relationOnly',
  promptHistoryId,
  onView,
  onEdit,
  onDeleted,
  onDeleteClick,
  permissions,
  allowSetIsCurrent = false,
  isCurrent = false,
  onSetIsCurrent,
}: RelationActionCellProps) {
  const language = useLanguageStore((s) => s.language) ?? 'en';
  const defaultLang = getDefaultLanguage();
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSettingCurrent, setIsSettingCurrent] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const handleView = useCallback(() => {
    onView?.(itemId);
  }, [itemId, onView]);

  const handleEdit = useCallback(() => {
    onEdit?.(itemId);
  }, [itemId, onEdit]);

  const performDelete = useCallback(async () => {
    if (!relationId) return;
    setIsDeleting(true);
    try {
      const result = await deleteRelationTableRow({
        relationId: String(relationId),
        itemId,
        targetSchemaId,
        deleteType,
        promptHistoryId,
      });
      if (!result.ok) {
        loggingCustom(LogType.CLIENT_LOG, 'error', result.error ?? 'Failed to delete relation row');
      } else {
        await onDeleted?.();
      }
    } catch (error) {
      loggingCustom(
        LogType.CLIENT_LOG,
        'error',
        `Error deleting relation row: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      setIsDeleting(false);
      setDeleteConfirmOpen(false);
    }
  }, [deleteType, itemId, onDeleted, promptHistoryId, relationId, targetSchemaId]);

  const handleDelete = useCallback(() => {
    if (!relationId) return;
    if (onDeleteClick) {
      onDeleteClick(relationId, itemId);
      return;
    }
    setDeleteConfirmOpen(true);
  }, [itemId, onDeleteClick, relationId]);

  const performSetIsCurrent = useCallback(async () => {
    if (!relationId || isCurrent || isSettingCurrent) return;
    setIsSettingCurrent(true);
    try {
      const response = await apiRequest(`/api/relations/${encodeURIComponent(String(relationId))}`, {
        method: 'PATCH',
        body: { isCurrent: true },
        callerName: 'RelationActionCell.setIsCurrent',
      });
      if (!response.success) {
        toast.error('Failed to set as current', {
          description: response.error || 'Could not update the relation.',
        });
        return;
      }
      toast.success('Marked as current');
      await onSetIsCurrent?.();
    } catch (error) {
      loggingCustom(
        LogType.CLIENT_LOG,
        'error',
        `Error setting relation isCurrent: ${error instanceof Error ? error.message : String(error)}`,
      );
      toast.error('Failed to set as current', {
        description: error instanceof Error ? error.message : 'An unexpected error occurred.',
      });
    } finally {
      setIsSettingCurrent(false);
    }
  }, [isCurrent, isSettingCurrent, onSetIsCurrent, relationId]);

  const setCurrentQuickActions = useMemo((): QuickAction[] => {
    if (!allowSetIsCurrent || !relationId || isCurrent || isSettingCurrent) return [];
    return [
      {
        id: SET_IS_CURRENT_ACTION_ID,
        label: [
          { en: 'Set as current' },
          { fa: 'تنظیم به‌عنوان جاری' },
          { tr: 'Güncel yap' },
          { ar: 'تعيين كحالي' },
          { es: 'Establecer como vigente' },
          { fr: 'Définir comme courant' },
          { de: 'Als aktuell setzen' },
          { it: 'Imposta come corrente' },
          { ru: 'Сделать текущей' },
        ],
        icon: 'CheckCircle2',
        action: 'callApi',
      },
    ];
  }, [allowSetIsCurrent, isCurrent, isSettingCurrent, relationId]);

  const handleEllipsisQuickAction = useCallback(
    (action: QuickAction) => {
      if (action.id === SET_IS_CURRENT_ACTION_ID) {
        void performSetIsCurrent();
      }
    },
    [performSetIsCurrent],
  );

  const viewHref = schemaId && itemId ? `/page/${schemaId}/${itemId}?showBack=true` : undefined;
  const hasView = Boolean(viewHref || onView);
  const hasEdit = Boolean(onEdit);
  const hasDelete = Boolean(relationId && (onDeleted || onDeleteClick));
  const hasSetCurrent = setCurrentQuickActions.length > 0;
  const hasAny = hasView || hasEdit || hasDelete || hasSetCurrent;
  if (!hasAny) return null;

  const isRelationOnly = deleteType === 'relationOnly';
  const deleteTitle: TranslatableText = isRelationOnly
    ? { en: 'Remove Relation', fa: 'حذف ارتباط' }
    : { en: 'Delete Item', fa: 'حذف آیتم' };
  const deleteMessage: TranslatableText = isRelationOnly
    ? {
        en: 'Are you sure you want to remove this relation? The related item will remain but will no longer be linked to this record.',
        fa: 'آیا مطمئن هستید که می‌خواهید این ارتباط را حذف کنید؟ آیتم مرتبط باقی می‌ماند اما دیگر به این رکورد متصل نخواهد بود.',
      }
    : {
        en: 'Are you sure you want to delete this item and its relation? This action cannot be undone.',
        fa: 'آیا مطمئن هستید که می‌خواهید این آیتم و ارتباط آن را حذف کنید؟ این عمل قابل بازگشت نیست.',
      };

  return (
    <>
      <HierarchyActionsMenu
        stopPropagation
        outOfEllipsis={['view', 'edit']}
        minimalButtons
        permissions={permissions}
        viewHref={viewHref}
        onView={hasView && !viewHref ? handleView : undefined}
        onEdit={hasEdit ? handleEdit : undefined}
        onDelete={hasDelete && !isDeleting ? handleDelete : undefined}
        ellipsisQuickActions={hasSetCurrent ? setCurrentQuickActions : undefined}
        onEllipsisQuickAction={hasSetCurrent ? handleEllipsisQuickAction : undefined}
      />

      {!onDeleteClick && (
        <ConfirmationMessage
          isOpen={deleteConfirmOpen}
          onOpenChange={setDeleteConfirmOpen}
          title={deleteTitle}
          message={deleteMessage}
          variant={isRelationOnly ? 'default' : 'destructive'}
          buttons={[
            {
              label: getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang),
              variant: 'outline',
              action: () => setDeleteConfirmOpen(false),
            },
            {
              label: isRelationOnly
                ? getT(TRANSLATION_KEYS.BUTTON_REMOVE, language, defaultLang)
                : getT(TRANSLATION_KEYS.BUTTON_DELETE, language, defaultLang),
              variant: isRelationOnly ? 'default' : 'destructive',
              icon: 'Trash2',
              action: () => void performDelete(),
            },
          ]}
        />
      )}
    </>
  );
}
