import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { isProcessFlowEligibleSchemaIdSync } from '@/stores/process-flow-eligibility.store';
import { resolveProcessFlowUxConfig } from '@/domains/process-flow/utils/process-flow-eligibility.util';

/** Resolves CRM / row ids for {@link ProcessFlowInstanceSteps} on cards and tables. */
export function resolveProcessFlowStepsContext(
  schema: FormSchema | undefined,
  data: Record<string, unknown> | null | undefined,
): { schemaId: string; instanceId: string } | null {
  if (!data) return null;

  const crm = data.crm as { schemaId?: string; instanceId?: string } | undefined;
  if (crm?.schemaId?.trim() && crm?.instanceId?.trim()) {
    const schemaId = crm.schemaId.trim();
    const instanceId = crm.instanceId.trim();
    if (
      schemaId !== 'task-inbox' &&
      isProcessFlowEligibleSchemaIdSync(schemaId, schema)
    ) {
      return { schemaId, instanceId };
    }
    return null;
  }

  const crmSchemaId = typeof data.crmSchemaId === 'string' ? data.crmSchemaId.trim() : '';
  const crmInstanceId = typeof data.crmInstanceId === 'string' ? data.crmInstanceId.trim() : '';
  if (crmSchemaId && crmInstanceId) {
    if (
      crmSchemaId !== 'task-inbox' &&
      isProcessFlowEligibleSchemaIdSync(crmSchemaId, schema)
    ) {
      return { schemaId: crmSchemaId, instanceId: crmInstanceId };
    }
    return null;
  }

  const schemaId = schema?.id?.trim() ?? '';
  const ux = resolveProcessFlowUxConfig(schema);
  if (
    ux.showInstancesTab &&
    isProcessFlowEligibleSchemaIdSync(schemaId, schema) &&
    schemaId &&
    schemaId !== 'task-inbox' &&
    data.id != null &&
    String(data.id).trim()
  ) {
    return { schemaId, instanceId: String(data.id).trim() };
  }

  return null;
}
