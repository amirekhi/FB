import type { LocalizedField, User } from '@/types';
import { getDisplayNameFields, resolveLocalizedField } from '@/gradian-ui/shared/utils/localization';

function localizedFieldNonEmpty(value: LocalizedField | undefined | null): boolean {
  if (value == null) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (typeof value === 'object') {
    return Object.values(value).some((v) => typeof v === 'string' && v.trim().length > 0);
  }
  return false;
}

/**
 * Casual welcome first-name for home/dashboard heroes.
 * Prefer localized first name, then last name, email, username — same identity
 * sources as the header profile — so JWT username stubs never flash as “guest”.
 */
export function resolveWelcomeGivenName(
  user: User | null | undefined,
  language: string,
  fallback = '',
): string {
  if (!user) return fallback;
  const fields = getDisplayNameFields(user as unknown as Record<string, unknown>);
  const firstName = resolveLocalizedField(fields.name, language, 'en').trim();
  if (firstName) return firstName;
  const lastName = resolveLocalizedField(fields.lastname, language, 'en').trim();
  if (lastName) return lastName;
  const email = typeof user.email === 'string' ? user.email.trim() : '';
  if (email) return email;
  const username = typeof user.username === 'string' ? user.username.trim() : '';
  if (username) return username;
  return fallback;
}

/** True when first or last name is available (not just username/email). */
export function hasWelcomeGivenName(
  user: User | null | undefined,
  language: string,
): boolean {
  if (!user) return false;
  const fields = getDisplayNameFields(user as unknown as Record<string, unknown>);
  if (resolveLocalizedField(fields.name, language, 'en').trim()) return true;
  if (resolveLocalizedField(fields.lastname, language, 'en').trim()) return true;
  return false;
}

/**
 * True when the client user store has enough identity to render a real profile
 * (not just a JWT/sessionStorage id stub that falls back to "User" / "U").
 */
export function isUserIdentityResolved(user: User | null | undefined): boolean {
  if (!user?.id?.trim()) return false;
  if (typeof user.email === 'string' && user.email.trim().length > 0) return true;
  if (typeof user.username === 'string' && user.username.trim().length > 0) return true;
  if (localizedFieldNonEmpty(user.name)) return true;
  if (localizedFieldNonEmpty(user.lastname)) return true;
  return false;
}

/**
 * True when ACL fields have been loaded from JWT and/or `/api/auth/me`.
 * Username-only JWT stubs often omit `entityType`, which falsely fails System Admin checks
 * while still painting authenticated chrome (sidebar menus).
 */
export function isUserAclProfileReady(user: User | null | undefined): boolean {
  if (!user || !isUserIdentityResolved(user)) return false;
  return Array.isArray(user.entityType);
}

/**
 * JWT / encrypted-store stub that never received an authoritative profile hydrate:
 * identity resolves (e.g. username) but ACL + display name are missing.
 */
export function isStaleIncompleteUserProfile(user: User | null | undefined): boolean {
  if (!user || !isUserIdentityResolved(user)) return true;
  if (isUserAclProfileReady(user)) return false;
  const hasDisplayName =
    localizedFieldNonEmpty(user.name) || localizedFieldNonEmpty(user.lastname);
  return !hasDisplayName;
}
