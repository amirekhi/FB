'use client';

import type { JWTPayload } from '@/domains/auth/types';
import type { User } from '@/types';
import { useUserStore } from '@/stores/user.store';
import { coerceIsAdminFlag } from '@/gradian-ui/shared/utils/is-system-administrator.util';
import {
  isUserAclProfileReady,
  isUserIdentityResolved,
} from '@/gradian-ui/shared/utils/user-identity.util';

/** Decode JWT payload without signature verification (client-side restore only). */
export function decodeJwtPayloadUnsafe(token: string): JWTPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) base64 += '=';

    const parsed = JSON.parse(atob(base64)) as JWTPayload & {
      sub?: string;
      id?: string;
      username?: string;
      is_admin?: unknown;
    };

    const userId = parsed.userId || parsed.sub || parsed.id;
    if (!userId) return null;

    const username =
      typeof parsed.username === 'string' && parsed.username.trim()
        ? parsed.username.trim()
        : undefined;

    return {
      ...parsed,
      userId: String(userId),
      email: typeof parsed.email === 'string' ? parsed.email : '',
      name: typeof parsed.name === 'string' ? parsed.name : '',
      username,
      isAdmin: coerceIsAdminFlag(parsed.is_admin ?? parsed.isAdmin),
    };
  } catch {
    return null;
  }
}

function localizedNonEmpty(value: unknown): boolean {
  if (typeof value === 'string') return value.trim().length > 0;
  if (value && typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).some(
      (v) => typeof v === 'string' && v.trim().length > 0,
    );
  }
  return false;
}

/**
 * Restore minimal user profile in the client store from a validated JWT payload.
 * Used when session cookies are valid but encrypted localStorage was cleared/corrupted.
 *
 * Does not replace an already-complete ACL profile. Username-only stubs still receive
 * missing `entityType` / display name from later JWT sync so System Admin checks work.
 */
export function syncUserFromJwtPayload(payload: JWTPayload | undefined | null): void {
  const userId = payload?.userId;
  if (!userId) return;

  const existing = useUserStore.getState().user;
  const email = typeof payload.email === 'string' ? payload.email.trim() : '';
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  const username =
    typeof payload.username === 'string' ? payload.username.trim() : '';
  const role = (payload.role as User['role'] | undefined) ?? existing?.role ?? 'admin';
  const entityTypeFromJwt = Array.isArray(payload.entityType) ? payload.entityType : undefined;
  const isAdminFromJwt = payload.isAdmin === true;

  if (existing !== null && isUserIdentityResolved(existing)) {
    // Already authoritative from /me — do not clobber identity, but backfill isAdmin.
    if (isUserAclProfileReady(existing) && (localizedNonEmpty(existing.name) || localizedNonEmpty(existing.lastname))) {
      if (isAdminFromJwt && existing.isAdmin !== true) {
        useUserStore.getState().setUser({
          ...existing,
          isAdmin: true,
          updatedAt: new Date(),
        });
      }
      return;
    }

    const needsEntityType = !Array.isArray(existing.entityType) && entityTypeFromJwt;
    const needsName = !localizedNonEmpty(existing.name) && name;
    const needsUsername =
      !(typeof existing.username === 'string' && existing.username.trim()) && username;
    const needsEmail =
      !(typeof existing.email === 'string' && existing.email.trim()) && email;
    const needsIsAdmin = isAdminFromJwt && existing.isAdmin !== true;

    if (!needsEntityType && !needsName && !needsUsername && !needsEmail && !needsIsAdmin) {
      return;
    }

    useUserStore.getState().setUser({
      ...existing,
      email: needsEmail ? email : existing.email,
      name: needsName ? name : existing.name,
      username: needsUsername ? username : existing.username,
      entityType: needsEntityType ? entityTypeFromJwt : existing.entityType,
      ...(needsIsAdmin ? { isAdmin: true } : {}),
      updatedAt: new Date(),
    });
    return;
  }

  useUserStore.getState().setUser({
    id: userId,
    email: email || existing?.email || '',
    name: name || existing?.name || '',
    username: username || existing?.username,
    lastname: existing?.lastname,
    role,
    entityType: entityTypeFromJwt ?? existing?.entityType,
    ...(isAdminFromJwt ? { isAdmin: true } : {}),
    createdAt: existing?.createdAt ?? new Date(),
    updatedAt: new Date(),
  });
}

/** Restore user store from an access token already held in memory. */
export function syncUserFromAccessToken(token: string | null | undefined): void {
  if (!token) return;
  syncUserFromJwtPayload(decodeJwtPayloadUnsafe(token));
}
