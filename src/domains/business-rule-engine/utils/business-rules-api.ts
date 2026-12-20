import { apiRequest } from '@/gradian-ui/shared/utils/api';
import type { BusinessRule } from '../types';
import type { RuleEvaluationTrace } from '../types';

export interface BusinessRulePayload {
  id: string;
  label: string;
  description: string;
  schemaId: string | null;
  rule: BusinessRule;
}

export async function fetchBusinessRule(businessRuleId: string): Promise<BusinessRulePayload> {
  const res = await apiRequest<BusinessRulePayload>(
    `/api/business-rules/${encodeURIComponent(businessRuleId)}`,
    { method: 'GET' },
  );
  if (!res.success || !res.data) {
    throw new Error(res.error ?? 'Failed to load business rule');
  }
  return res.data;
}

export async function validateBusinessRule(
  businessRuleId: string,
  data: Record<string, unknown>,
): Promise<{ businessRuleId: string; passed: boolean; trace: RuleEvaluationTrace }> {
  const res = await apiRequest<{
    businessRuleId: string;
    passed: boolean;
    trace: RuleEvaluationTrace;
  }>(`/api/business-rules/${encodeURIComponent(businessRuleId)}/validate`, {
    method: 'POST',
    body: { data },
  });
  if (!res.success || !res.data) {
    throw new Error(res.error ?? 'Validation request failed');
  }
  return res.data;
}
