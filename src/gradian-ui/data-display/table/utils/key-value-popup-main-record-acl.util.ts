import type { User } from '@/types';
import { canMutateSharedSchemaRecord } from '@/gradian-ui/shared/utils/record-ownership.util';
import {
  resolveRecordAccess,
  schemaUsesRowLevelSecurity,
} from '@/gradian-ui/shared/utils/record-access.util';
import { schemaUiCapabilities } from '@/gradian-ui/shared/utils/schema-access-mappings.util';

type SchemaForKeyValueAcl = {
  accessLevel?: 'viewer' | 'contributor' | 'admin' | null;
  permissions?: string[];
  visibleToAllUsers?: boolean;
  allowRowLevelSecurity?: boolean;
} | null;

/**
 * Whether the key-value popup may mutate stored values.
 * Uses the **parent instance** (list/card row), not a nested key-value schema.
 */
export function canEditKeyValuePopupForMainRecord(options: {
  schema?: SchemaForKeyValueAcl;
  record?: unknown;
  user?: User | null;
  userId?: string | null;
  bypassCreatorOwnership?: boolean;
  forceView?: boolean;
}): boolean {
  if (options.forceView) return false;

  const caps = schemaUiCapabilities(options.schema ?? null);
  if (!caps.canUpdate) return false;

  if (schemaUsesRowLevelSecurity(options.schema)) {
    return resolveRecordAccess({
      record: (options.record ?? null) as never,
      user: options.user ?? null,
    }).canEdit;
  }

  return canMutateSharedSchemaRecord({
    schema: options.schema,
    record: options.record,
    userId: options.userId,
    bypassCreatorOwnership: options.bypassCreatorOwnership,
  });
}
