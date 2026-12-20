import { apiRequest } from '@/gradian-ui/shared/utils/api';

interface SyncReferenceEntityRelationOptions {
  schemaId: string;
  sourceId: string;
  referenceEntityId?: string | null;
}

const RELATION_TYPE_ID = 'HAS_REFERENCE_ENTITY';

export function extractReferenceEntityId(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === 'string') {
    const s = value.trim();
    return s !== '' ? s : null;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return null;
    const first = value[0];
    if (first == null) return null;
    if (typeof first === 'string') {
      const s = first.trim();
      return s !== '' ? s : null;
    }
    if (typeof first === 'object' && first.id != null) {
      const s = String(first.id).trim();
      return s !== '' ? s : null;
    }
    return null;
  }
  if (typeof value === 'object' && (value as { id?: unknown }).id != null) {
    const s = String((value as { id: unknown }).id).trim();
    return s !== '' ? s : null;
  }
  return null;
}

/**
 * Synchronize HAS_REFERENCE_ENTITY relation for a given source instance:
 * - Removes existing reference relations where this instance is the source
 * - Creates a new one if referenceEntityId is provided
 */
export const syncReferenceEntityRelation = async ({
  schemaId,
  sourceId,
  referenceEntityId,
}: SyncReferenceEntityRelationOptions): Promise<void> => {
  try {
    if (!schemaId || !sourceId) return;

    const queryParams = new URLSearchParams();
    queryParams.append('schema', schemaId);
    queryParams.append('direction', 'source');
    queryParams.append('relationTypeId', RELATION_TYPE_ID);
    queryParams.append('id', sourceId);

    const existingRes = await apiRequest<{
      success: boolean;
      data?: Array<{ id?: string }>;
    }>(`/api/relations?${queryParams.toString()}`);

    const existing =
      existingRes.success && Array.isArray(existingRes.data) ? existingRes.data : [];

    for (const rel of existing) {
      if (!rel?.id) continue;
      try {
        await apiRequest(`/api/relations/${encodeURIComponent(rel.id)}`, {
          method: 'DELETE',
          callerName: 'syncReferenceEntityRelation.deleteExisting',
        });
      } catch (error) {
        console.warn('[syncReferenceEntityRelation] Failed to delete relation', rel.id, error);
      }
    }

    const targetId = referenceEntityId ? String(referenceEntityId).trim() : '';
    if (!targetId) {
      return;
    }

    await apiRequest(`/api/relations`, {
      method: 'POST',
      body: {
        sourceSchema: schemaId,
        sourceId: String(sourceId),
        targetSchema: schemaId,
        targetId,
        relationTypeId: RELATION_TYPE_ID,
      },
      callerName: 'syncReferenceEntityRelation.createRelation',
    });
  } catch (error) {
    console.warn('[syncReferenceEntityRelation] Failed to sync reference entity relation', {
      schemaId,
      sourceId,
      referenceEntityId,
      error,
    });
  }
};
