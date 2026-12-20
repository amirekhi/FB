// Relations Storage Utility
// Handles reading and writing to all-data-relations.json file
// SERVER-ONLY: This file uses Node.js fs module and can only be used in server-side code (API routes, server components)

import fs from 'fs';
import path from 'path';
import { DataRelation } from '@/gradian-ui/schema-manager/types/form-schema';
import { RELATION_TYPE_HAS_KEY_VALUE_DATA } from '@/gradian-ui/shared/constants/key-value-relations.constants';
import { DataStorageError } from '../errors/domain.errors';
import { buildSoftDeleteAudit, isRelationSoftDeleted } from './entity-deleted.util';
import { ulid } from 'ulid';

/** In-process memo of parsed all-data-relations.json (keyed by mtime). */
let allRelationsMemo: { mtimeMs: number; relations: DataRelation[] } | null = null;

export type FieldValueRelationUpsertSpec = {
  sourceSchema: string;
  sourceId: string;
  relationTypeId: string;
  fieldId: string;
  targets: Array<{ targetSchema: string; targetId: string }>;
};

export type KeyValueDataRelationUpsertSpec = {
  sourceSchema: string;
  sourceId: string;
  fieldId: string;
  rows: Array<{ targetSchema: string; targetId: string; sortOrder: number; instanceId: string }>;
};

function targetKey(t: { targetSchema: string; targetId: string }): string {
  return `${t.targetSchema}::${t.targetId}`;
}

function applyFieldValueRelationUpsertInMemory(
  relations: DataRelation[],
  spec: FieldValueRelationUpsertSpec,
  now: string,
): DataRelation[] {
  const { sourceSchema, sourceId, relationTypeId, fieldId, targets } = spec;

  const existingForField = relations.filter(
    (r) =>
      r.sourceSchema === sourceSchema &&
      r.sourceId === sourceId &&
      r.relationTypeId === relationTypeId &&
      r.fieldId === fieldId,
  );

  const newTargetKeys = new Set(targets.map(targetKey));

  const updatedRelations = relations.map((relation) => {
    if (
      relation.sourceSchema === sourceSchema &&
      relation.sourceId === sourceId &&
      relation.relationTypeId === relationTypeId &&
      relation.fieldId === fieldId
    ) {
      const key = targetKey({ targetSchema: relation.targetSchema, targetId: relation.targetId });
      const isStillSelected = newTargetKeys.has(key);

      return {
        ...relation,
        inactive: !isStillSelected || relation.inactive === true ? !isStillSelected : undefined,
        updatedAt: now,
      };
    }

    return relation;
  });

  const existingKeys = new Set(
    existingForField.map((r) => targetKey({ targetSchema: r.targetSchema, targetId: r.targetId })),
  );

  const newRelations: DataRelation[] = targets
    .filter((t) => !existingKeys.has(targetKey(t)))
    .map((t) => ({
      id: ulid(),
      sourceSchema,
      sourceId,
      targetSchema: t.targetSchema,
      targetId: t.targetId,
      relationTypeId,
      fieldId,
      inactive: undefined,
      createdAt: now,
      updatedAt: now,
    }));

  return [...updatedRelations, ...newRelations];
}

function applyKeyValueDataRelationUpsertInMemory(
  relations: DataRelation[],
  spec: KeyValueDataRelationUpsertSpec,
  now: string,
): DataRelation[] {
  const { sourceSchema, sourceId, fieldId, rows } = spec;
  const relationTypeId = RELATION_TYPE_HAS_KEY_VALUE_DATA;

  const existingForField = relations.filter(
    (r) =>
      r.sourceSchema === sourceSchema &&
      r.sourceId === sourceId &&
      r.relationTypeId === relationTypeId &&
      r.fieldId === fieldId,
  );

  const rowKey = (row: { targetId: string }) => row.targetId;
  const newTargetIds = new Set(rows.map(rowKey));

  const updatedRelations = relations.map((relation) => {
    if (
      relation.sourceSchema === sourceSchema &&
      relation.sourceId === sourceId &&
      relation.relationTypeId === relationTypeId &&
      relation.fieldId === fieldId
    ) {
      const isStillSelected = newTargetIds.has(relation.targetId);
      const matchedRow = rows.find((row) => row.targetId === relation.targetId);

      return {
        ...relation,
        inactive: !isStillSelected ? true : undefined,
        sortOrder: matchedRow?.sortOrder ?? relation.sortOrder,
        instanceId: matchedRow?.instanceId ?? relation.instanceId,
        updatedAt: now,
      };
    }

    return relation;
  });

  const existingTargetIds = new Set(existingForField.map((r) => r.targetId));

  const newRelations: DataRelation[] = rows
    .filter((row) => !existingTargetIds.has(row.targetId))
    .map((row) => ({
      id: ulid(),
      sourceSchema,
      sourceId,
      targetSchema: row.targetSchema,
      targetId: row.targetId,
      relationTypeId,
      fieldId,
      sortOrder: row.sortOrder,
      instanceId: row.instanceId,
      inactive: undefined,
      createdAt: now,
      updatedAt: now,
    }));

  return [...updatedRelations, ...newRelations];
}

/** Apply many relation upserts with a single read + write of all-data-relations.json. */
export function commitRelationUpserts(params: {
  fieldValueUpserts?: FieldValueRelationUpsertSpec[];
  keyValueDataUpserts?: KeyValueDataRelationUpsertSpec[];
}): DataRelation[] {
  const fieldValueUpserts = params.fieldValueUpserts ?? [];
  const keyValueDataUpserts = params.keyValueDataUpserts ?? [];
  if (!fieldValueUpserts.length && !keyValueDataUpserts.length) {
    return [];
  }

  try {
    let relations = readAllRelations();
    const now = new Date().toISOString();

    for (const spec of fieldValueUpserts) {
      relations = applyFieldValueRelationUpsertInMemory(relations, spec, now);
    }
    for (const spec of keyValueDataUpserts) {
      relations = applyKeyValueDataRelationUpsertInMemory(relations, spec, now);
    }

    writeAllRelations(relations);
    return relations;
  } catch (error) {
    throw new DataStorageError(
      'commit relation upserts',
      error instanceof Error ? error.message : 'Unknown error',
    );
  }
}

export function upsertFieldValueRelationsBatch(
  specs: FieldValueRelationUpsertSpec[],
): DataRelation[] {
  return commitRelationUpserts({ fieldValueUpserts: specs });
}

export function upsertKeyValueDataRelationsBatch(
  specs: KeyValueDataRelationUpsertSpec[],
): DataRelation[] {
  return commitRelationUpserts({ keyValueDataUpserts: specs });
}

const RELATIONS_FILE_PATH = path.join(process.cwd(), 'data', 'all-data-relations.json');
const RELATIONS_TMP_PATH = path.join(process.cwd(), 'data', 'all-data-relations.tmp.json');
const MAX_RELATIONS_FILE_BYTES = 8 * 1024 * 1024; // 8MB cap to avoid runaway growth

/**
 * Ensure data directory and relations file exist
 */
function ensureRelationsFile(): void {
  const dataDir = path.join(process.cwd(), 'data');
  
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  
  if (!fs.existsSync(RELATIONS_FILE_PATH)) {
    const initialData: DataRelation[] = [];
    fs.writeFileSync(RELATIONS_FILE_PATH, JSON.stringify(initialData, null, 2), { encoding: 'utf-8', mode: 0o600 });
  }
}

function writeRelationsAtomically(payload: string): void {
  fs.writeFileSync(RELATIONS_TMP_PATH, payload, { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(RELATIONS_TMP_PATH, RELATIONS_FILE_PATH);
}

/**
 * Read all relations from the JSON file (memoized by file mtime within this process).
 */
export function readAllRelations(): DataRelation[] {
  try {
    ensureRelationsFile();
    const { size, mtimeMs } = fs.statSync(RELATIONS_FILE_PATH);
    if (size > MAX_RELATIONS_FILE_BYTES) {
      throw new DataStorageError('read relations', 'Relations file exceeds safe size limit');
    }
    if (allRelationsMemo && allRelationsMemo.mtimeMs === mtimeMs) {
      return allRelationsMemo.relations;
    }
    const rawData = fs.readFileSync(RELATIONS_FILE_PATH, 'utf-8');
    const relations = JSON.parse(rawData) as DataRelation[];
    allRelationsMemo = { mtimeMs, relations };
    return relations;
  } catch (error) {
    throw new DataStorageError('read relations', error instanceof Error ? error.message : 'Unknown error');
  }
}

/**
 * Write all relations to the JSON file
 */
export function writeAllRelations(relations: DataRelation[]): void {
  try {
    ensureRelationsFile();
    const payload = JSON.stringify(relations, null, 2);
    writeRelationsAtomically(payload);
    const { mtimeMs } = fs.statSync(RELATIONS_FILE_PATH);
    allRelationsMemo = { mtimeMs, relations };
  } catch (error) {
    allRelationsMemo = null;
    throw new DataStorageError('write relations', error instanceof Error ? error.message : 'Unknown error');
  }
}

/**
 * Create a new relation
 */
export function createRelation(relation: Omit<DataRelation, 'id' | 'createdAt' | 'updatedAt'>): DataRelation {
  try {
    const relations = readAllRelations();
    const now = new Date().toISOString();
    let sortOrder = relation.sortOrder;
    if (sortOrder === undefined || sortOrder === null) {
      const siblings = relations.filter(
        (r) =>
          r.sourceSchema === relation.sourceSchema &&
          r.sourceId === relation.sourceId &&
          r.relationTypeId === relation.relationTypeId &&
          r.inactive !== true &&
          typeof r.sortOrder === 'number' &&
          Number.isFinite(r.sortOrder),
      );
      const maxOrder = siblings.reduce(
        (max, r) => Math.max(max, Number(r.sortOrder)),
        -1,
      );
      sortOrder = maxOrder + 1;
    }
    const newRelation: DataRelation = {
      ...relation,
      sortOrder,
      id: ulid(),
      createdAt: now,
      updatedAt: now,
      // Preserve incomplete flag if provided
      incomplete: relation.incomplete === true ? true : undefined,
    };
    relations.push(newRelation);
    writeAllRelations(relations);
    return newRelation;
  } catch (error) {
    throw new DataStorageError('create relation', error instanceof Error ? error.message : 'Unknown error');
  }
}

/**
 * Upsert HAS_FIELD_VALUE-style relations for a specific field on an entity.
 * - Marks previous relations for this (sourceSchema, sourceId, relationTypeId, fieldId)
 *   as inactive when they are no longer selected.
 * - Ensures currently selected targets are present and active.
 */
export function upsertFieldValueRelations(params: FieldValueRelationUpsertSpec): DataRelation[] {
  const { sourceSchema, sourceId, relationTypeId, fieldId, targets } = params;

  try {
    const now = new Date().toISOString();
    const relations = applyFieldValueRelationUpsertInMemory(
      readAllRelations(),
      params,
      now,
    );
    writeAllRelations(relations);

    return relations.filter(
      (r) =>
        r.sourceSchema === sourceSchema &&
        r.sourceId === sourceId &&
        r.relationTypeId === relationTypeId &&
        r.fieldId === fieldId,
    );
  } catch (error) {
    throw new DataStorageError('upsert field value relations', error instanceof Error ? error.message : 'Unknown error');
  }
}

/**
 * Upsert HAS_KEY_VALUE_DATA relations linking a parent entity to key-value-data row nodes.
 * One active edge per (source, fieldId, targetId); sortOrder and instanceId stored on the edge.
 */
export function upsertKeyValueDataRelations(params: KeyValueDataRelationUpsertSpec): DataRelation[] {
  const { sourceSchema, sourceId, fieldId } = params;
  const relationTypeId = RELATION_TYPE_HAS_KEY_VALUE_DATA;

  try {
    const now = new Date().toISOString();
    const allRelations = applyKeyValueDataRelationUpsertInMemory(
      readAllRelations(),
      params,
      now,
    );
    writeAllRelations(allRelations);

    return allRelations.filter(
      (r) =>
        r.sourceSchema === sourceSchema &&
        r.sourceId === sourceId &&
        r.relationTypeId === relationTypeId &&
        r.fieldId === fieldId &&
        r.inactive !== true,
    );
  } catch (error) {
    throw new DataStorageError(
      'upsert key value data relations',
      error instanceof Error ? error.message : 'Unknown error',
    );
  }
}

/**
 * Soft-delete a relation by ID (marks inactive + deletedBy/deletedAt).
 */
export function deleteRelation(relationId: string, deletedBy?: string): DataRelation | null {
  try {
    const relations = readAllRelations();
    const index = relations.findIndex((relation) => relation.id === relationId);

    if (index === -1) {
      throw new Error(`Relation not found: ${relationId}`);
    }

    const audit = buildSoftDeleteAudit(deletedBy);
    const updated: DataRelation = {
      ...relations[index],
      inactive: true,
      deletedBy: audit.deletedBy,
      deletedAt: audit.deletedAt,
      updatedAt: audit.deletedAt,
    };
    relations[index] = updated;
    writeAllRelations(relations);
    return updated;
  } catch (error) {
    throw new DataStorageError('delete relation', error instanceof Error ? error.message : 'Unknown error');
  }
}

/**
 * Get relation by ID
 */
/**
 * Patch mutable edge properties on an existing active relation (demo storage).
 * When isCurrent=true, clears isCurrent on sibling edges (same source + relationTypeId).
 */
export function updateRelationEdgeProperties(
  relationId: string,
  patch: {
    isCurrent?: boolean;
    sortOrder?: number;
    inactive?: boolean;
    default?: boolean;
  },
): DataRelation {
  try {
    if (
      patch.isCurrent === undefined &&
      patch.sortOrder === undefined &&
      patch.inactive === undefined &&
      patch.default === undefined
    ) {
      throw new DataStorageError(
        'update relation edge properties',
        'At least one of isCurrent, sortOrder, inactive, default must be provided',
      );
    }

    const relations = readAllRelations();
    const index = relations.findIndex((r) => r.id === relationId);
    if (index < 0) {
      throw new DataStorageError(
        'update relation edge properties',
        `Relation with ID "${relationId}" not found`,
      );
    }

    const existing = relations[index];
    if (isRelationSoftDeleted(existing)) {
      throw new DataStorageError(
        'update relation edge properties',
        `Relation with ID "${relationId}" not found`,
      );
    }

    const now = new Date().toISOString();
    let next = [...relations];

    if (patch.isCurrent === true) {
      next = next.map((relation) => {
        if (
          relation.id !== relationId &&
          relation.sourceSchema === existing.sourceSchema &&
          relation.sourceId === existing.sourceId &&
          relation.relationTypeId === existing.relationTypeId &&
          relation.inactive !== true &&
          relation.isCurrent === true
        ) {
          return { ...relation, isCurrent: false, updatedAt: now };
        }
        return relation;
      });
    }

    const updated: DataRelation = {
      ...next[index]!,
      ...(patch.isCurrent !== undefined ? { isCurrent: patch.isCurrent } : {}),
      ...(patch.sortOrder !== undefined ? { sortOrder: patch.sortOrder } : {}),
      ...(patch.inactive !== undefined ? { inactive: patch.inactive } : {}),
      ...(patch.default !== undefined ? { default: patch.default } : {}),
      updatedAt: now,
    };
    next[index] = updated;
    writeAllRelations(next);
    return updated;
  } catch (error) {
    if (error instanceof DataStorageError) throw error;
    throw new DataStorageError(
      'update relation edge properties',
      error instanceof Error ? error.message : 'Unknown error',
    );
  }
}

export function getRelationById(relationId: string): DataRelation | null {
  try {
    const relations = readAllRelations();
    return relations.find(r => r.id === relationId) || null;
  } catch (error) {
    throw new DataStorageError('get relation', error instanceof Error ? error.message : 'Unknown error');
  }
}

/**
 * Get relations by source entity
 */
export function getRelationsBySource(sourceSchema: string, sourceId: string): DataRelation[] {
  try {
    const relations = readAllRelations();
    return relations.filter(r => r.sourceSchema === sourceSchema && r.sourceId === sourceId);
  } catch (error) {
    throw new DataStorageError('get relations by source', error instanceof Error ? error.message : 'Unknown error');
  }
}

/**
 * Get relations by target entity
 */
export function getRelationsByTarget(targetSchema: string, targetId: string): DataRelation[] {
  try {
    const relations = readAllRelations();
    return relations.filter(r => r.targetSchema === targetSchema && r.targetId === targetId);
  } catch (error) {
    throw new DataStorageError('get relations by target', error instanceof Error ? error.message : 'Unknown error');
  }
}

/**
 * Get relations by relation type
 */
export function getRelationsByType(relationTypeId: string): DataRelation[] {
  try {
    const relations = readAllRelations();
    return relations.filter(r => r.relationTypeId === relationTypeId);
  } catch (error) {
    throw new DataStorageError('get relations by type', error instanceof Error ? error.message : 'Unknown error');
  }
}

/**
 * Get relations for a repeating section (by source, relation type, and optionally target schema)
 */
export function getRelationsForSection(
  sourceSchema: string,
  sourceId: string,
  relationTypeId: string,
  targetSchema?: string
): DataRelation[] {
  try {
    const relations = readAllRelations();
    return relations
      .filter((r) => {
        if (r.inactive === true) return false;
        const matches =
          r.sourceSchema === sourceSchema &&
          r.sourceId === sourceId &&
          r.relationTypeId === relationTypeId;

        if (targetSchema) {
          return matches && r.targetSchema === targetSchema;
        }

        return matches;
      })
      .sort((a, b) => {
        const aNull = a.sortOrder === undefined || a.sortOrder === null;
        const bNull = b.sortOrder === undefined || b.sortOrder === null;
        if (aNull && bNull) return 0;
        if (aNull) return 1;
        if (bNull) return -1;
        return Number(a.sortOrder) - Number(b.sortOrder);
      });
  } catch (error) {
    throw new DataStorageError('get relations for section', error instanceof Error ? error.message : 'Unknown error');
  }
}

/**
 * Bulk-reorder active edges for a source + relation type (demo JSON storage).
 * edgeIds must be a full permutation of the active set.
 */
export function reorderRelationsBySource(params: {
  sourceSchema: string;
  sourceId: string;
  relationTypeId: string;
  targetSchema?: string;
  edgeIds: string[];
}): { ok: true; edgeIds: string[] } {
  const { sourceSchema, sourceId, relationTypeId, targetSchema, edgeIds } = params;
  if (!Array.isArray(edgeIds) || edgeIds.length === 0) {
    throw new DataStorageError('reorder relations', 'edgeIds must be a non-empty array');
  }
  if (new Set(edgeIds).size !== edgeIds.length) {
    throw new DataStorageError('reorder relations', 'edgeIds must not contain duplicates');
  }

  try {
    const active = getRelationsForSection(
      sourceSchema,
      sourceId,
      relationTypeId,
      targetSchema,
    );
    const activeIds = active.map((r) => r.id).sort();
    const requestedSorted = [...edgeIds].sort();
    if (
      activeIds.length !== requestedSorted.length ||
      activeIds.some((id, i) => id !== requestedSorted[i])
    ) {
      throw new DataStorageError(
        'reorder relations',
        'edgeIds must include every active edge for this source, relation type, and target schema',
      );
    }

    const now = new Date().toISOString();
    const orderById = new Map(edgeIds.map((id, index) => [id, index]));
    const all = readAllRelations();
    const updated = all.map((relation) => {
      const nextOrder = orderById.get(relation.id);
      if (nextOrder === undefined) {
        return relation;
      }
      return {
        ...relation,
        sortOrder: nextOrder,
        updatedAt: now,
      };
    });
    writeAllRelations(updated);
    return { ok: true, edgeIds };
  } catch (error) {
    if (error instanceof DataStorageError) {
      throw error;
    }
    throw new DataStorageError(
      'reorder relations',
      error instanceof Error ? error.message : 'Unknown error',
    );
  }
}

/**
 * Delete relations by source entity
 */
export function deleteRelationsBySource(sourceSchema: string, sourceId: string): number {
  try {
    const relations = readAllRelations();
    const filtered = relations.filter(r => !(r.sourceSchema === sourceSchema && r.sourceId === sourceId));
    const deletedCount = relations.length - filtered.length;
    writeAllRelations(filtered);
    return deletedCount;
  } catch (error) {
    throw new DataStorageError('delete relations by source', error instanceof Error ? error.message : 'Unknown error');
  }
}

/**
 * Delete relations by target entity
 */
export function deleteRelationsByTarget(targetSchema: string, targetId: string): number {
  try {
    const relations = readAllRelations();
    const filtered = relations.filter(r => !(r.targetSchema === targetSchema && r.targetId === targetId));
    const deletedCount = relations.length - filtered.length;
    writeAllRelations(filtered);
    return deletedCount;
  } catch (error) {
    throw new DataStorageError('delete relations by target', error instanceof Error ? error.message : 'Unknown error');
  }
}

/**
 * Get relations by schema and id with direction support
 * @param schema Schema ID
 * @param id Entity ID
 * @param direction 'source' | 'target' | 'both' - default is 'both'
 * @param otherSchema Optional filter by the other schema (targetSchema for source relations, sourceSchema for target relations)
 */
export function getRelationsBySchemaAndId(
  schema: string,
  id: string,
  direction: 'source' | 'target' | 'both' = 'both',
  otherSchema?: string
): DataRelation[] {
  try {
    const relations = readAllRelations();
    let result: DataRelation[] = [];

    if (direction === 'source' || direction === 'both') {
      const sourceRelations = relations.filter(r => r.sourceSchema === schema && r.sourceId === id);
      result.push(...sourceRelations.map(r => ({ ...r, direction: 'source' as const })));
    }

    if (direction === 'target' || direction === 'both') {
      const targetRelations = relations.filter(r => r.targetSchema === schema && r.targetId === id);
      result.push(...targetRelations.map(r => ({ ...r, direction: 'target' as const })));
    }

    // Filter by other schema if provided
    // For source relations: filter by targetSchema
    // For target relations: filter by sourceSchema
    if (otherSchema) {
      result = result.filter(r => {
        if (r.direction === 'source') {
          return r.targetSchema === otherSchema;
        } else if (r.direction === 'target') {
          return r.sourceSchema === otherSchema;
        }
        // Fallback for relations without direction (backward compatibility)
        return r.targetSchema === otherSchema;
      });
    }

    return result;
  } catch (error) {
    throw new DataStorageError('get relations by schema and id', error instanceof Error ? error.message : 'Unknown error');
  }
}

