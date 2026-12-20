/**
 * Audit trail API payload shapes (reference_instance_id + modifications per entry).
 */

export interface AuditModification {
  field: string;
  /** Human label from API when schema field is unavailable */
  label?: string;
  oldValue: unknown;
  newValue: unknown;
}

export type AuditChangeKind = 'added' | 'removed' | 'changed';

export interface AuditTrailEntry {
  audit_trail_id: string;
  reference_instance_id: string;
  modifications: AuditModification[];
  update_electronic_sign?: string | null;
  checksum?: string | null;
  /** User id (extracted when API returns an embedded user object). */
  modified_by: string;
  /** Embedded modifier snapshot when API returns a user object instead of an id. */
  modified_by_user?: Record<string, unknown>;
  version: number;
  recorded_at: string;
}
