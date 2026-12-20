import { apiRequest } from '@/gradian-ui/shared/utils/api';

export type BulkSchemaFieldUpdate = {
  id: string;
  fields: Record<string, unknown>;
};

export type BulkSchemaFieldsResult = {
  updated: string[];
  failed: Array<{ id: string; error: string }>;
};

/**
 * Bulk-update whitelisted scalar fields on schemas (demo JSON or Genora).
 */
export async function bulkUpdateSchemaFields(
  updates: BulkSchemaFieldUpdate[],
): Promise<BulkSchemaFieldsResult> {
  const result = await apiRequest<BulkSchemaFieldsResult>('/api/schemas/bulk-fields', {
    method: 'POST',
    body: { updates },
    disableCache: true,
    callerName: 'bulkUpdateSchemaFields',
  });
  if (!result.success) {
    throw new Error(result.error || 'Bulk schema field update failed');
  }
  return (
    result.data ?? {
      updated: [],
      failed: [],
    }
  );
}
