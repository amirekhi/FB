import type { AuditModification, AuditTrailEntry } from './audit-trail-types';

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function normalizeModification(raw: unknown): AuditModification {
  const row = asRecord(raw) ?? {};
  const field = String(row.field ?? row.fieldId ?? '');
  const label = typeof row.label === 'string' ? row.label : undefined;

  return {
    field,
    label,
    oldValue: row.oldValue ?? null,
    newValue: row.newValue ?? null,
  };
}

/**
 * API may return `modified_by` / `modifiedBy` as a user id string or an embedded user object.
 * Never coerce objects with `String(...)` — that becomes `[object Object]`.
 */
export function normalizeModifiedBy(value: unknown): {
  id: string;
  user?: Record<string, unknown>;
} {
  if (typeof value === 'string') {
    return { id: value.trim() };
  }
  if (typeof value === 'number' || typeof value === 'bigint') {
    return { id: String(value).trim() };
  }
  const record = asRecord(value);
  if (!record) return { id: '' };

  const idRaw = record.id ?? record.userId;
  const id = idRaw == null ? '' : String(idRaw).trim();
  return { id, user: record };
}

/** Normalize Genora camelCase and app snake_case audit trail payloads. */
export function normalizeAuditTrailEntry(raw: unknown): AuditTrailEntry | null {
  const row = asRecord(raw);
  if (!row) return null;

  const auditTrailId = row.audit_trail_id ?? row.auditTrailId;
  if (auditTrailId == null || String(auditTrailId).trim() === '') return null;

  const modifications = Array.isArray(row.modifications)
    ? row.modifications.map(normalizeModification)
    : [];

  const { id: modifiedById, user: modifiedByUser } = normalizeModifiedBy(
    row.modified_by ?? row.modifiedBy
  );

  return {
    audit_trail_id: String(auditTrailId),
    reference_instance_id: String(
      row.reference_instance_id ?? row.referenceInstanceId ?? ''
    ),
    modifications,
    update_electronic_sign:
      (row.update_electronic_sign ?? row.updateElectronicSign ?? null) as
        | string
        | null
        | undefined,
    checksum: (row.checksum ?? null) as string | null | undefined,
    modified_by: modifiedById,
    ...(modifiedByUser ? { modified_by_user: modifiedByUser } : {}),
    version: Number(row.version ?? 0),
    recorded_at: String(
      row.recorded_at ?? row.timestamp ?? row.recordedAt ?? ''
    ),
  };
}

export function normalizeAuditTrailList(raw: unknown): AuditTrailEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(normalizeAuditTrailEntry)
    .filter((entry): entry is AuditTrailEntry => entry !== null);
}
