'use client';

import type { LocalizedField, User } from '@/types';
import { getDisplayNameFields, normalizeLocalizedFieldForStorage } from '@/gradian-ui/shared/utils/localization';
import { parseRoleHierarchy } from '@/gradian-ui/profile/utils/role-hierarchy.utils';
import { useUserStore } from '@/stores/user.store';

type SessionUserInput = Record<string, unknown>;

type BadgeItem = { id: string; icon?: string; color?: string; label?: string };

function toRelatedCompanies(
  value: unknown,
): Array<{ id: string; label: string; logo?: string }> | undefined {
  if (value == null) return undefined;
  if (!Array.isArray(value)) return undefined;
  return value.map((item) =>
    typeof item === 'string'
      ? { id: item, label: item }
      : {
          id: String((item as { id?: unknown }).id ?? ''),
          label: String((item as { label?: unknown }).label ?? (item as { id?: unknown }).id ?? ''),
          logo: typeof (item as { logo?: unknown }).logo === 'string' ? (item as { logo: string }).logo : undefined,
        },
  );
}

function toBadgeItems(value: unknown): BadgeItem[] | undefined {
  if (value == null) return undefined;
  if (Array.isArray(value)) {
    return value.map((item) =>
      typeof item === 'string' ? { id: item } : (item as BadgeItem),
    );
  }
  if (typeof value === 'string') return [{ id: value }];
  return undefined;
}

function toStoreRole(value: unknown): User['role'] {
  if (value === 'admin' || value === 'procurement' || value === 'vendor' || value === 'super_administrator') {
    return value;
  }
  return 'admin';
}

function toCreatorCostCenter(value: unknown, fallbackSource?: SessionUserInput): User['creatorCostCenter'] | undefined {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const rec = value as Record<string, unknown>;
    const idRaw = rec.id;
    const id =
      typeof idRaw === 'number' && Number.isFinite(idRaw)
        ? String(idRaw)
        : typeof idRaw === 'string' && idRaw.trim()
          ? idRaw.trim()
          : '';
    if (id) {
      return { id, label: rec.label ?? id };
    }
  }

  const source = fallbackSource;
  if (!source) return undefined;
  const idRaw = source.costCenterID ?? source.costCenterId ?? source.CostCenterID;
  const id =
    typeof idRaw === 'number' && Number.isFinite(idRaw)
      ? String(idRaw)
      : typeof idRaw === 'string' && idRaw.trim()
        ? idRaw.trim()
        : '';
  if (!id) return undefined;
  const label = source.costCenterTitle ?? source.cost_center_title ?? source.CostCenterTitle ?? id;
  return { id, label };
}

/**
 * Map login / session-validation user payload into the Zustand user store shape.
 */
export function mapSessionUserToStoreUser(input: SessionUserInput): User | null {
  const idRaw = input.id ?? input.userId ?? input.sub;
  const id =
    idRaw != null && String(idRaw).trim() !== '' ? String(idRaw).trim() : '';
  if (!id) return null;

  const displayNames = getDisplayNameFields(input);
  const nameForStore =
    normalizeLocalizedFieldForStorage(displayNames.name ?? input.name) ?? '';
  const lastnameForStore = normalizeLocalizedFieldForStorage(
    displayNames.lastname ?? input.lastname ?? input.lastName,
  );

  const existing = useUserStore.getState().user;
  const now = new Date();

  return {
    id,
    email: typeof input.email === 'string' ? input.email : existing?.email ?? '',
    username: typeof input.username === 'string' ? input.username : existing?.username,
    name: (nameForStore || existing?.name || '') as LocalizedField,
    lastname: (lastnameForStore ?? existing?.lastname) as LocalizedField | undefined,
    role: toStoreRole(input.role ?? existing?.role),
    department:
      typeof input.department === 'string' ? input.department : existing?.department,
    avatar:
      typeof input.avatar === 'string'
        ? input.avatar
        : typeof input.avatarUrl === 'string'
          ? input.avatarUrl
          : existing?.avatar,
    // Authoritative fields from users schema — never keep stale values when refreshing session.
    // When /me omits entityType entirely, preserve JWT/stub claims until an array is provided.
    relatedCompanies: toRelatedCompanies(input.relatedCompanies),
    entityType:
      input.entityType !== undefined && input.entityType !== null
        ? toBadgeItems(input.entityType) ?? []
        : existing?.entityType,
    status:
      input.status !== undefined && input.status !== null
        ? toBadgeItems(input.status)
        : existing?.status,
    profile_id:
      typeof input.profile_id === 'string'
        ? input.profile_id
        : typeof input.profileId === 'string'
          ? input.profileId
          : existing?.profile_id,
    isAdmin: typeof input.isAdmin === 'boolean' ? input.isAdmin : existing?.isAdmin,
    roleHierarchy: parseRoleHierarchy(input.roleHierarchy) ?? existing?.roleHierarchy,
    creatorCostCenter:
      toCreatorCostCenter(input.creatorCostCenter, input) ?? existing?.creatorCostCenter,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
}

/** Apply authoritative session user data to the encrypted user store (login + session refresh). */
export function applySessionUserToStore(input: SessionUserInput | null | undefined): boolean {
  if (!input || typeof input !== 'object') return false;
  const mapped = mapSessionUserToStoreUser(input);
  if (!mapped) return false;
  useUserStore.getState().setUser(mapped);
  return true;
}

/**
 * Force the encrypted user-store persist write to finish before a hard navigation.
 * Without this, post-login `location.replace` can race async encrypt+setItem and leave Guest chrome.
 */
export async function flushUserStorePersist(): Promise<void> {
  try {
    const storage = useUserStore.persist?.getOptions?.()?.storage;
    if (!storage?.setItem) return;
    const user = useUserStore.getState().user;
    await storage.setItem('user-store', {
      state: { user },
      version: 0,
    });
  } catch {
    // non-fatal — AuthGuard /me recovery can still restore the profile
  }
}
