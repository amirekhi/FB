/**
 * Resolve mutually exclusive parameter-group vs target-schema bindings
 * for system section pickers (status / entityType / entityCategory) and rating.
 *
 * Precedence: target schema wins when set; otherwise parameter group; else none.
 */

export type LookupSourceMode = 'none' | 'group' | 'targetSchema';

export type ResolvedLookupSource = {
  mode: LookupSourceMode;
  groupId: string | null;
  targetSchemaId: string | null;
};

export function firstPickerId(value: unknown): string | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const first = value[0];
  if (first == null) return null;
  if (typeof first === 'string' || typeof first === 'number') {
    const s = String(first).trim();
    return s || null;
  }
  if (typeof first === 'object' && 'id' in (first as object)) {
    const s = String((first as { id?: unknown }).id ?? '').trim();
    return s || null;
  }
  return null;
}

export function resolveLookupSource(
  group: unknown,
  targetSchema: unknown,
): ResolvedLookupSource {
  const targetSchemaId = firstPickerId(targetSchema);
  if (targetSchemaId) {
    return { mode: 'targetSchema', groupId: null, targetSchemaId };
  }
  const groupId = firstPickerId(group);
  if (groupId) {
    return { mode: 'group', groupId, targetSchemaId: null };
  }
  return { mode: 'none', groupId: null, targetSchemaId: null };
}

export function hasLookupSource(group: unknown, targetSchema: unknown): boolean {
  return resolveLookupSource(group, targetSchema).mode !== 'none';
}
