import { apiRequest } from '@/gradian-ui/shared/utils/api';
import type { AuditTrailEntry } from './audit-trail-types';
import { normalizeAuditTrailList } from './normalize-audit-trail.util';

export interface FetchAuditTrailParams {
  schemaId: string;
  instanceId: string;
}

export async function fetchAuditTrail({
  schemaId,
  instanceId,
}: FetchAuditTrailParams): Promise<AuditTrailEntry[]> {
  const url = `/api/data/${encodeURIComponent(schemaId)}/${encodeURIComponent(instanceId)}/audit-trail`;
  const res = await apiRequest<{ success: boolean; data?: AuditTrailEntry[]; error?: string }>(url, {
    method: 'GET',
  });
  if (!res.success) {
    throw new Error(typeof res.error === 'string' ? res.error : 'Failed to load audit trail');
  }
  if (!Array.isArray(res.data)) {
    return [];
  }
  return normalizeAuditTrailList(res.data);
}
