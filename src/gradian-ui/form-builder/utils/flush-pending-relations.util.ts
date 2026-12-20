import { apiRequest as defaultApiRequest } from '@/gradian-ui/shared/utils/api';
import { buildCrudSourceRequestHeaders } from '@/gradian-ui/schema-manager/utils/crud-source-schema.util';

export type PendingSectionState = {
  selectedIds: string[];
  selectedEntities: Record<string, unknown>;
  addedIds: string[];
  addedEntities: Record<string, unknown>;
};

export type PendingRelationsMap = Record<string, PendingSectionState>;

export type FlushPendingRelationsSection = {
  id: string;
  repeatingConfig?: {
    targetSchema?: string;
    relationTypeId?: string;
  };
};

type ApiRequestFn = typeof defaultApiRequest;

export type ConnectToSchemaRelationParams = {
  sourceSchema: string;
  sourceId: string;
  targetSchema: string;
  targetId: string;
  relationTypeId: string;
  apiRequest?: ApiRequestFn;
  callerName?: string;
};

export type EnsureConnectToSchemaRelationResult = {
  success: boolean;
  /** True when a new edge was POSTed; false when an existing edge was reused. */
  created: boolean;
  error?: string;
};

/**
 * Ensure a connectToSchema repeating-section edge exists (check then POST).
 * Used when a child is created from an already-saved parent so the link is not
 * deferred until the parent form is saved again.
 */
export async function ensureConnectToSchemaRelation(
  params: ConnectToSchemaRelationParams,
): Promise<EnsureConnectToSchemaRelationResult> {
  const {
    sourceSchema,
    sourceId,
    targetSchema,
    targetId,
    relationTypeId,
    apiRequest = defaultApiRequest,
    callerName = 'ensureConnectToSchemaRelation',
  } = params;

  const sourceSchemaId = String(sourceSchema || '').trim();
  const sourceInstanceId = String(sourceId || '').trim();
  const targetSchemaId = String(targetSchema || '').trim();
  const targetInstanceId = String(targetId || '').trim();
  const relationType = String(relationTypeId || '').trim();
  if (!sourceSchemaId || !sourceInstanceId || !targetSchemaId || !targetInstanceId || !relationType) {
    return { success: false, created: false, error: 'Missing relation parameters' };
  }

  try {
    const existing = await apiRequest<unknown>('/api/relations', {
      method: 'GET',
      callerName: `${callerName}.check`,
      params: {
        sourceSchema: sourceSchemaId,
        sourceId: sourceInstanceId,
        targetSchema: targetSchemaId,
        targetId: targetInstanceId,
        relationTypeId: relationType,
      },
    });
    if (existing.success && Array.isArray(existing.data) && existing.data.length > 0) {
      return { success: true, created: false };
    }
  } catch {
    // Fall through to POST — create path still needed if the check fails.
  }

  try {
    const res = await apiRequest('/api/relations', {
      method: 'POST',
      body: {
        sourceSchema: sourceSchemaId,
        sourceId: sourceInstanceId,
        targetSchema: targetSchemaId,
        targetId: targetInstanceId,
        relationTypeId: relationType,
      },
      callerName,
    });
    if (!res.success) {
      return {
        success: false,
        created: false,
        error: typeof res.error === 'string' ? res.error : 'Failed to create relation',
      };
    }
    return { success: true, created: true };
  } catch (err) {
    return {
      success: false,
      created: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export type FlushPendingRelationsParams = {
  pendingRelations: PendingRelationsMap;
  sourceId: string;
  sourceSchemaId: string;
  sections: FlushPendingRelationsSection[];
  apiRequest?: ApiRequestFn;
  callerName?: string;
  onLogError?: (message: string) => void;
  onLogWarn?: (message: string) => void;
};

export type FlushPendingRelationsResult = {
  remainingPending: PendingRelationsMap;
  failedCount: number;
  flushedCount: number;
  allSucceeded: boolean;
};

function clonePendingMap(map: PendingRelationsMap): PendingRelationsMap {
  const out: PendingRelationsMap = {};
  for (const [sectionId, pending] of Object.entries(map)) {
    out[sectionId] = {
      selectedIds: [...pending.selectedIds],
      selectedEntities: { ...pending.selectedEntities },
      addedIds: [...pending.addedIds],
      addedEntities: { ...pending.addedEntities },
    };
  }
  return out;
}

/** Removes a successfully flushed target from one section's pending state. */
export function removeFlushedTargetFromPendingSection(
  current: PendingSectionState,
  targetId: string,
): PendingSectionState | null {
  const next: PendingSectionState = {
    selectedIds: [...current.selectedIds],
    selectedEntities: { ...current.selectedEntities },
    addedIds: [...current.addedIds],
    addedEntities: { ...current.addedEntities },
  };

  if (next.selectedIds.includes(targetId)) {
    next.selectedIds = next.selectedIds.filter((x) => x !== targetId);
    const { [targetId]: _, ...restSelected } = next.selectedEntities;
    next.selectedEntities = restSelected;
  }
  if (next.addedIds.includes(targetId)) {
    next.addedIds = next.addedIds.filter((x) => x !== targetId);
    const { [targetId]: __, ...restAdded } = next.addedEntities;
    next.addedEntities = restAdded;
  }

  if (next.selectedIds.length === 0 && next.addedIds.length === 0) {
    return null;
  }
  return next;
}

export function buildPendingRelationsFlushErrorMessage(failedCount: number): string {
  const noun = failedCount === 1 ? 'link' : 'links';
  return `Saved the record, but ${failedCount} pending relation ${noun} could not be created. They remain on the form so you can try again.`;
}

export async function flushPendingRelationsAfterSave(
  params: FlushPendingRelationsParams,
): Promise<FlushPendingRelationsResult> {
  const {
    pendingRelations,
    sourceId,
    sourceSchemaId,
    sections,
    apiRequest = defaultApiRequest,
    callerName = 'FormLifecycleManager.flushPendingRelations',
    onLogError,
    onLogWarn,
  } = params;

  if (Object.keys(pendingRelations).length === 0) {
    return {
      remainingPending: {},
      failedCount: 0,
      flushedCount: 0,
      allSucceeded: true,
    };
  }

  const remaining = clonePendingMap(pendingRelations);
  let failedCount = 0;
  let flushedCount = 0;
  // addOnly / stamped children require parent context on any direct child mutation.
  const crudSourceHeaders = buildCrudSourceRequestHeaders(sourceSchemaId, sourceId);

  for (const [sectionId, pending] of Object.entries(pendingRelations)) {
    const section = sections.find((s) => s.id === sectionId);
    const targetSchema = section?.repeatingConfig?.targetSchema;
    const relationTypeId = section?.repeatingConfig?.relationTypeId;
    if (!targetSchema || !relationTypeId) {
      delete remaining[sectionId];
      continue;
    }

    const allTargetIds = [...pending.selectedIds, ...pending.addedIds];
    for (const targetId of allTargetIds) {
      try {
        const res = await apiRequest('/api/relations', {
          method: 'POST',
          body: {
            sourceSchema: sourceSchemaId,
            sourceId,
            targetSchema,
            targetId,
            relationTypeId,
          },
          callerName,
        });
        if (!res.success) {
          failedCount += 1;
          onLogError?.(`Failed to create relation: ${res.error}`);
          continue;
        }

        flushedCount += 1;

        if (
          pending.addedIds.includes(targetId) &&
          (pending.addedEntities?.[targetId] as { incomplete?: boolean } | undefined)?.incomplete === true
        ) {
          try {
            await apiRequest(`/api/data/${targetSchema}/${targetId}`, {
              method: 'PUT',
              body: { id: targetId, incomplete: false },
              headers: crudSourceHeaders,
              callerName: 'FormLifecycleManager.clearPendingIncomplete',
            });
          } catch (clearErr) {
            onLogWarn?.(
              `Linked ${targetSchema}/${targetId} but failed to clear incomplete: ${
                clearErr instanceof Error ? clearErr.message : String(clearErr)
              }`,
            );
          }
        }

        const sectionRemaining = remaining[sectionId];
        if (sectionRemaining) {
          const updated = removeFlushedTargetFromPendingSection(sectionRemaining, targetId);
          if (updated) {
            remaining[sectionId] = updated;
          } else {
            delete remaining[sectionId];
          }
        }
      } catch (err) {
        failedCount += 1;
        onLogError?.(`Error creating relation: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  return {
    remainingPending: remaining,
    failedCount,
    flushedCount,
    allSucceeded: failedCount === 0,
  };
}