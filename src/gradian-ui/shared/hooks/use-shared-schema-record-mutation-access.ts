'use client';

import { useCallback } from 'react';
import { useEffectiveAclIdentity } from '@/gradian-ui/shared/hooks/use-effective-acl-identity';
import { canAccessSystemAdminRoute } from '@/gradian-ui/shared/utils/access-control';
import { DEMO_MODE } from '@/gradian-ui/shared/configs/env-config';
import {
  canMutateSharedSchemaRecord,
} from '@/gradian-ui/shared/utils/record-ownership.util';

/**
 * Effective identity + creator-only mutate gate for visibleToAllUsers schemas.
 * System admins / DEMO bypass ownership unless view-as is active.
 */
export function useSharedSchemaRecordMutationAccess() {
  const { userId, user, isViewAsActive } = useEffectiveAclIdentity();
  const bypassCreatorOwnership =
    (!isViewAsActive && DEMO_MODE) || canAccessSystemAdminRoute(user);

  const canMutateRecord = useCallback(
    (
      schema?: { visibleToAllUsers?: boolean } | null,
      record?: unknown,
    ) =>
      canMutateSharedSchemaRecord({
        schema,
        record,
        userId,
        bypassCreatorOwnership,
      }),
    [userId, bypassCreatorOwnership],
  );

  return {
    currentUserId: userId,
    bypassCreatorOwnership,
    canMutateRecord,
  };
}
