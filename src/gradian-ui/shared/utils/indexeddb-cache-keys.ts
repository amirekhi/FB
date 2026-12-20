/**
 * IndexedDB `kvStore.key` helpers shared by clear-cache API and client handlers.
 */

/** Allowed full keys for per-schema selective clear. */
export const SCHEMA_INDEXED_DB_FULL_KEY_RE = /^(enc|plain):schemas:[^:]+$/;

/** Both encryption variants for a schema id (delete whichever exists). */
export function buildSchemaIndexedDbFullKeys(schemaId: string): string[] {
  const id = String(schemaId || '').trim();
  if (!id) return [];
  return [`enc:schemas:${id}`, `plain:schemas:${id}`];
}
