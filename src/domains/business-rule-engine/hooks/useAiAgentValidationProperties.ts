'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import type { AiAgent } from '@/gradian-ui/ai/builder/types';
import { validationParamsToProperties } from '@/gradian-ui/ai/builder/utils/validation-params-to-properties.util';
import { formatAgentLabel } from '@/domains/chat/utils/resolve-catalog-agent.util';
import type { Property } from '../types';

export function useAiAgentValidationProperties(aiAgentId: string | null) {
  const [properties, setProperties] = useState<Property[]>([]);
  const [agentLabel, setAgentLabel] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!aiAgentId?.trim()) {
      setProperties([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<AiAgent>(`/api/ai/agents/${encodeURIComponent(aiAgentId)}`, {
        method: 'GET',
      });
      if (!res.success || !res.data) {
        throw new Error(res.error ?? 'Failed to load AI agent');
      }
      const agent = res.data;
      setAgentLabel(formatAgentLabel(agent.label, agent.id));
      setProperties(validationParamsToProperties(agent.resultValidation?.validationParams));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load agent parameters');
      setProperties([]);
    } finally {
      setLoading(false);
    }
  }, [aiAgentId]);

  useEffect(() => {
    void load();
  }, [load]);

  return { properties, agentLabel, loading, error, reload: load };
}
