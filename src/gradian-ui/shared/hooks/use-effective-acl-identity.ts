'use client';

import { useMemo } from 'react';
import type { User } from '@/types';
import { useUserStore } from '@/stores/user.store';
import { useViewAsStore } from '@/stores/view-as.store';
import { useUserRoleIds } from '@/gradian-ui/process-flow-admin/hooks/use-user-role-ids';
import { resolveSubjectAvatarUrl } from '@/gradian-ui/shared/utils/avatar-url';

/**
 * ACL identity for navigation / schema visibility.
 * When view-as is active: subject id + synthetic non-admin user (actor stays in user store for chrome).
 */
export function useEffectiveAclIdentity(): {
  userId: string | undefined;
  user: User | null;
  roleIds: string[];
  roleIdsReady: boolean;
  /** False until Redis view-as session has been probed at least once. */
  viewAsReady: boolean;
  isViewAsActive: boolean;
} {
  const actor = useUserStore((s) => s.user);
  const active = useViewAsStore((s) => s.active);
  const subject = useViewAsStore((s) => s.subject);
  const viewAsReady = useViewAsStore((s) => s.hydrated);

  const userId = active && subject?.id ? subject.id : actor?.id;
  const { roleIds, ready: roleIdsReady } = useUserRoleIds([userId], Boolean(userId));

  const user = useMemo(() => {
    if (!active || !subject?.id) return actor;
    // Subject profile for ACL: do not inherit actor System Admin entityType.
    return {
      id: subject.id,
      email: subject.email || '',
      username: subject.username,
      name: subject.label || subject.id,
      avatar: resolveSubjectAvatarUrl(subject),
      role: 'vendor',
      createdAt: new Date(),
      updatedAt: new Date(),
    } as User;
  }, [active, subject, actor]);

  return {
    userId,
    user,
    roleIds,
    roleIdsReady,
    viewAsReady,
    isViewAsActive: Boolean(active && subject?.id),
  };
}
