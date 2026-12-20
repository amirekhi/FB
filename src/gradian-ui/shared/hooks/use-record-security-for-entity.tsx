'use client';

import { useMemo } from 'react';
import { useEffectiveAclIdentity } from '@/gradian-ui/shared/hooks/use-effective-acl-identity';
import { resolveRecordAccess } from '@/gradian-ui/shared/utils/record-access.util';
import {
  RecordSecurityDialog,
  useRecordSecurityMenu,
} from '@/gradian-ui/shared/components/RecordSecurityDialog';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';

/**
 * Wire per-record Security menu + dialog for allowRowLevelSecurity schemas.
 */
export function useRecordSecurityForEntity(
  schema: FormSchema | undefined,
  record: Record<string, unknown> | null | undefined,
) {
  const { user } = useEffectiveAclIdentity();

  const access = useMemo(
    () =>
      resolveRecordAccess({
        record: record ?? undefined,
        user: user ?? undefined,
      }),
    [record, user],
  );

  const securityMenu = useRecordSecurityMenu({
    schema,
    record: record ?? null,
    canManagePermissions: access.canManagePermissions,
  });

  const securityDialog =
    schema && record ? (
      <RecordSecurityDialog
        open={securityMenu.securityOpen}
        onOpenChange={securityMenu.setSecurityOpen}
        schema={schema}
        record={record}
      />
    ) : null;

  return {
    onRecordSecurity: securityMenu.onRecordSecurity,
    recordSecurityLabel: securityMenu.recordSecurityLabel,
    securityDialog,
  };
}
