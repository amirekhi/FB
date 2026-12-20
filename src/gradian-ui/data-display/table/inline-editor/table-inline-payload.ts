const DANGEROUS_FIELD_NAMES = new Set(['__proto__', 'prototype', 'constructor']);

const SAFE_FIELD_NAME_REGEX = /^[A-Za-z0-9_.-]+$/;

function isSafeFieldName(name: string): boolean {
  if (!name) return false;
  if (DANGEROUS_FIELD_NAMES.has(name)) return false;
  return SAFE_FIELD_NAME_REGEX.test(name);
}

export function buildInlineUpdatePayload(rowDraft: Record<string, any>, editableFields: any[]): Record<string, any> {
  const payload: Record<string, any> = {};
  for (const field of editableFields) {
    const name = field?.name;
    if (typeof name !== 'string' || !isSafeFieldName(name)) continue;
    payload[name] = rowDraft[name];
  }
  return payload;
}
