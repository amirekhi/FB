/**
 * Require My Approval / Approval To Post Level are initiator-owned gate fields.
 * Assignees may edit the rest of a flow-bound form, but must not change these.
 */

export const INITIATOR_OWNED_APPROVAL_FIELD_NAMES = [
  'requireMyApproval',
  'approvalToPostLevel',
] as const;

export type InitiatorOwnedApprovalFieldName =
  (typeof INITIATOR_OWNED_APPROVAL_FIELD_NAMES)[number];

/** Read a user id from string / picker option / array shapes used on CRM rows. */
export function readUserIdRef(raw: unknown): string {
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const id = readUserIdRef(item);
      if (id) return id;
    }
    return '';
  }
  if (!raw || typeof raw !== 'object') return '';
  const id = (raw as Record<string, unknown>).id;
  return typeof id === 'string' && id.trim() ? id.trim() : '';
}

/**
 * Lock approval gate fields when the acting user is not the process initiator
 * (falls back to createdBy when initiator id is not yet available).
 * Create / unknown actor → unlocked.
 */
export function shouldLockInitiatorOwnedApprovalFields(params: {
  initiatorUserId?: string | null;
  actingUserId?: string | null;
  createdBy?: unknown;
}): boolean {
  const actor = params.actingUserId?.trim() || '';
  if (!actor) return false;
  const initiator =
    params.initiatorUserId?.trim() || readUserIdRef(params.createdBy) || '';
  if (!initiator) return false;
  return initiator !== actor;
}

/**
 * Restore initiator-owned approval fields from the existing CRM row when the
 * acting subject is not the initiator. Other body fields are left untouched.
 */
export function stripInitiatorOwnedApprovalFieldMutations(params: {
  body: Record<string, unknown>;
  existing: Record<string, unknown> | null | undefined;
  initiatorUserId?: string | null;
  actingUserId?: string | null;
  createdBy?: unknown;
}): Record<string, unknown> {
  const createdBy = params.createdBy ?? params.existing?.createdBy;
  if (
    !shouldLockInitiatorOwnedApprovalFields({
      initiatorUserId: params.initiatorUserId,
      actingUserId: params.actingUserId,
      createdBy,
    })
  ) {
    return params.body;
  }

  const next = { ...params.body };
  const existing = params.existing;
  for (const key of INITIATOR_OWNED_APPROVAL_FIELD_NAMES) {
    if (!Object.prototype.hasOwnProperty.call(next, key)) continue;
    if (existing && Object.prototype.hasOwnProperty.call(existing, key)) {
      next[key] = existing[key];
    } else {
      delete next[key];
    }
  }
  return next;
}
