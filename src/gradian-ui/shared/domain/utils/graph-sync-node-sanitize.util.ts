/**
 * Fields that must not be sent to Genora graph sync (not on schema / internal app metadata).
 * Production Genora validates strictly; strip these from exported graph nodes.
 */
export const GRAPH_SYNC_OMIT_NODE_FIELDS = [
  'hashType',
  '_passwordHashed',
  '_passwordHashFailed',
  '_passwordHashError',
  /** Legacy databases field — use entityType via entityTypeGroup. */
  'databaseType',
  /** Removed repeating section on databases schema. */
  'lookups',
] as const;

/**
 * When a schema defines a business field also named `schemaId` (e.g. schema-content-types
 * parent form id), the graph envelope overwrites it. Export the business value as
 * `formSchemaId` so Genora can restore it into instance data after extracting the envelope.
 */
export const GRAPH_SYNC_FORM_SCHEMA_ID_FIELD = 'formSchemaId';

const GRAPH_DESIGNERS_SCHEMA_ID = 'graph-designers';

/**
 * Older Genora builds treated any object with a presentation key like `name` (and no `id`)
 * as an empty picker — so required `graphJson` blobs failed validation.
 * Promote nested `name` to the row `label` and drop it from graphJson for sync export.
 */
function normalizeGraphDesignerGraphJsonForSync(
  node: Record<string, unknown>,
): Record<string, unknown> {
  if (node.schemaId !== GRAPH_DESIGNERS_SCHEMA_ID) {
    return node;
  }
  const graphJson = node.graphJson;
  if (!graphJson || typeof graphJson !== 'object' || Array.isArray(graphJson)) {
    return node;
  }
  const gj = { ...(graphJson as Record<string, unknown>) };
  if (typeof gj.name !== 'string' || !gj.name.trim()) {
    return node;
  }
  const out = { ...node };
  if (
    (typeof out.label !== 'string' || !out.label.trim()) &&
    gj.name.trim()
  ) {
    out.label = gj.name.trim();
  }
  delete gj.name;
  out.graphJson = gj;
  return out;
}

export function sanitizeGraphSyncNode<T extends Record<string, unknown>>(
  node: T,
): T {
  if (!node || typeof node !== 'object') {
    return node;
  }
  let out = { ...node } as T;
  for (const key of GRAPH_SYNC_OMIT_NODE_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(out, key)) {
      delete out[key];
    }
  }
  out = normalizeGraphDesignerGraphJsonForSync(
    out as Record<string, unknown>,
  ) as T;
  return out;
}

/**
 * Build a graph sync node: envelope `schemaId` is the instance schema bucket, while a
 * colliding business `schemaId` field (parent form id on content types) is preserved as
 * `formSchemaId`.
 */
export function toGraphSyncNode(
  bucketSchemaId: string,
  entity: Record<string, unknown>,
): Record<string, unknown> {
  const businessSchemaId =
    entity?.schemaId !== undefined && entity?.schemaId !== null
      ? String(entity.schemaId).trim()
      : '';
  const node: Record<string, unknown> = {
    ...entity,
    schemaId: bucketSchemaId,
  };
  if (
    businessSchemaId.length > 0 &&
    businessSchemaId !== bucketSchemaId
  ) {
    node[GRAPH_SYNC_FORM_SCHEMA_ID_FIELD] = businessSchemaId;
  }
  return sanitizeGraphSyncNode(node);
}

/** Sanitize `{ nodes, edges }` graph export payloads before integration POST to Genora. */
export function sanitizeGraphSyncPayload<T>(payload: T): T {
  if (!payload || typeof payload !== 'object') {
    return payload;
  }
  const obj = payload as Record<string, unknown>;
  if (!Array.isArray(obj.nodes)) {
    return payload;
  }
  return {
    ...obj,
    nodes: obj.nodes.map((node) =>
      node && typeof node === 'object'
        ? sanitizeGraphSyncNode(node as Record<string, unknown>)
        : node,
    ),
  } as T;
}
