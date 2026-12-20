import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { isGradianAiEnabled } from '@/gradian-ui/shared/configs/env-config';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';

export type RelationDeleteType = 'relationOnly' | 'itemAndRelation';

export type DeleteRelationRowParams = {
  relationId: string;
  itemId: string | number;
  targetSchemaId?: string;
  deleteType?: RelationDeleteType;
  /** Optional linked gradian-ai prompt-history id. */
  promptHistoryId?: string | null;
};

/**
 * Soft-delete a relation row and optionally the linked target entity.
 * When promptHistoryId is provided, also soft-deletes that prompt-history row.
 */
export async function deleteRelationTableRow({
  relationId,
  itemId,
  targetSchemaId,
  deleteType = 'itemAndRelation',
  promptHistoryId,
}: DeleteRelationRowParams): Promise<{ ok: boolean; error?: string }> {
  const relationResponse = await apiRequest(`/api/relations/${relationId}`, {
    method: 'DELETE',
    callerName: 'deleteRelationTableRow.deleteRelation',
  });

  if (!relationResponse.success) {
    return {
      ok: false,
      error:
        typeof relationResponse.error === 'string'
          ? relationResponse.error
          : 'Failed to delete relation',
    };
  }

  const shouldDeleteItem =
    deleteType === 'itemAndRelation' &&
    targetSchemaId &&
    targetSchemaId !== 'schemas' &&
    itemId != null &&
    String(itemId).trim() !== '';

  if (shouldDeleteItem) {
    const itemResponse = await apiRequest(`/api/data/${targetSchemaId}/${itemId}`, {
      method: 'DELETE',
      callerName: 'deleteRelationTableRow.deleteTarget',
    });
    if (!itemResponse.success) {
      return {
        ok: false,
        error:
          typeof itemResponse.error === 'string'
            ? itemResponse.error
            : 'Failed to delete linked item',
      };
    }
  }

  if (promptHistoryId?.trim() && isGradianAiEnabled()) {
    try {
      await fetch(`/api/ai/prompts/${encodeURIComponent(promptHistoryId.trim())}`, {
        method: 'DELETE',
      });
    } catch (error) {
      loggingCustom(
        LogType.CLIENT_LOG,
        'warn',
        `Failed to soft-delete prompt history ${promptHistoryId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  return { ok: true };
}
