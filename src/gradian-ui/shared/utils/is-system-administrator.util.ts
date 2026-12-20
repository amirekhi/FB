/**
 * System Administrator recognition shared by UI and BFF ACL helpers.
 *
 * Prefer `user.isAdmin === true` from a **verified** JWT `is_admin` claim
 * (auth-backend / Genora). Entity-type id/label remains a fallback for older
 * sessions and demo data that still use the literal `SYSTEM_ADMINISTRATOR` id.
 *
 * Client-side checks are UX only — BFF/API routes must populate `isAdmin`
 * from a cryptographically verified token, never from a client-supplied flag.
 */

import type { User } from '@/types';
import { SYSTEM_ADMINISTRATOR_LABEL } from '@/gradian-ui/shared/constants';

/** Coerce auth/JWT `is_admin` / `isAdmin` wire values to boolean. */
export function coerceIsAdminFlag(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  if (typeof value === 'string') {
    const trimmed = value.trim().toLowerCase();
    return trimmed === 'true' || trimmed === '1' || trimmed === 'yes';
  }
  return false;
}

function normalize(value: unknown): string | null {
  if (typeof value === 'string') return value.trim().toLowerCase();
  if (typeof value === 'number') return String(value).trim().toLowerCase();
  return null;
}

function labelToString(label: unknown): string | null {
  if (typeof label === 'string') return label;
  if (label && typeof label === 'object') {
    const anyLabel = label as Record<string, unknown>;
    if (typeof anyLabel.en === 'string') return anyLabel.en;
    if (typeof anyLabel.fa === 'string') return anyLabel.fa;
    for (const v of Object.values(anyLabel)) {
      if (typeof v === 'string') return v;
    }
  }
  return null;
}

/**
 * True when the user is a System Administrator for UI/BFF ACL.
 * Trusts `isAdmin` first (JWT `is_admin` after verification), then entityType.
 */
export function isSystemAdministratorUser(user: User | null | undefined): boolean {
  if (!user) return false;
  if (user.isAdmin === true) return true;

  const expectedLabel = normalize(SYSTEM_ADMINISTRATOR_LABEL);
  return (
    Array.isArray(user.entityType) &&
    user.entityType.some((et) => {
      const id = typeof et?.id === 'string' ? et.id.trim().toUpperCase() : null;
      if (id === 'SYSTEM_ADMINISTRATOR') return true;

      const label = labelToString(et?.label);
      return expectedLabel != null && normalize(label) === expectedLabel;
    })
  );
}
