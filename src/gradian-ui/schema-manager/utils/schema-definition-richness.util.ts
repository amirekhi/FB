/**
 * Shared richness checks for schema-by-id cache (Redis / client / warm).
 * Virtual system fields (dueDate, entityCode, …) must not count as a real definition.
 */

export function isVirtualSchemaFieldId(id: unknown): boolean {
  return typeof id === 'string' && id.startsWith('virtual-');
}

export function countNonVirtualSchemaFields(fields: unknown): number {
  if (!Array.isArray(fields)) return 0;
  let count = 0;
  for (const field of fields) {
    if (!field || typeof field !== 'object') continue;
    if (!isVirtualSchemaFieldId((field as { id?: unknown }).id)) {
      count += 1;
    }
  }
  return count;
}

export function countSchemaSections(sections: unknown): number {
  return Array.isArray(sections) ? sections.length : 0;
}

/** True when the payload has real form structure (non-virtual fields and/or sections). */
export function isSchemaDefinitionRichEnough(schema: {
  fields?: unknown;
  sections?: unknown;
}): boolean {
  return (
    countNonVirtualSchemaFields(schema.fields) > 0 || countSchemaSections(schema.sections) > 0
  );
}

/**
 * True when `incoming` is strictly poorer than `existing` on fields/sections
 * (used to block Redis warm downgrades).
 */
export function isPoorerSchemaDefinition(
  existing: { fields?: unknown; sections?: unknown },
  incoming: { fields?: unknown; sections?: unknown },
): boolean {
  const existingFields = countNonVirtualSchemaFields(existing.fields);
  const incomingFields = countNonVirtualSchemaFields(incoming.fields);
  const existingSections = countSchemaSections(existing.sections);
  const incomingSections = countSchemaSections(incoming.sections);
  if (incomingFields < existingFields) return true;
  if (incomingFields === existingFields && incomingSections < existingSections) return true;
  return false;
}
