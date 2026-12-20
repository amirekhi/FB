import type { DataRelation } from '@/gradian-ui/schema-manager/types/form-schema';

export type SoftDeleteAuditFields = {
  deleted: true;
  deletedBy?: string;
  deletedAt: string;
};

export function buildSoftDeleteAudit(deletedBy?: string): SoftDeleteAuditFields {
  return {
    deleted: true,
    deletedBy: deletedBy?.trim() || undefined,
    deletedAt: new Date().toISOString(),
  };
}

export function isEntityDeleted(entity: unknown): boolean {
  if (!entity || typeof entity !== 'object') return false;
  const record = entity as Record<string, unknown>;
  if (record.deleted === true) return true;
  const deletedAt = record.deletedAt;
  return deletedAt != null && String(deletedAt).trim() !== '';
}

/** Soft-delete flags only — callers may pass partial relation rows (e.g. tenant graph closure). */
export type SoftDeletableRelation = {
  inactive?: boolean;
  deleted?: boolean;
  deletedAt?: string | null;
};

export function isRelationSoftDeleted(relation: SoftDeletableRelation | null | undefined): boolean {
  if (!relation) return false;
  if (relation.inactive === true) return true;
  if (relation.deleted === true) return true;
  return relation.deletedAt != null && String(relation.deletedAt).trim() !== '';
}

export function filterActiveEntities<T>(entities: T[], includeDeleted = false): T[] {
  if (includeDeleted) return entities;
  return entities.filter((entity) => !isEntityDeleted(entity));
}

export function filterActiveRelations(
  relations: DataRelation[],
  includeInactive = false,
): DataRelation[] {
  if (includeInactive) return relations;
  return relations.filter((relation) => !isRelationSoftDeleted(relation));
}
