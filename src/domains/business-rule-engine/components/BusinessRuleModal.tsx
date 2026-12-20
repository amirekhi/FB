'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { toast } from '@/components/ui/sonner';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { cn } from '@/gradian-ui/shared/utils';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import type { BusinessRule } from '../types';
import {
  businessRuleToPersistPayload,
  entityToBusinessRule,
} from '../utils/business-rule-entity';

const BusinessRuleWrapper = dynamic(
  () => import('./BusinessRuleWrapper').then((mod) => mod.BusinessRuleWrapper),
  { ssr: false },
);

export interface BusinessRuleModalProps {
  isOpen: boolean;
  onClose: () => void;
  businessRuleId: string | null;
  processSchemaId: string | null;
  readOnly?: boolean;
  onSave?: (rule: BusinessRule) => Promise<void> | void;
  /** Fires after a successful create/update (including when using custom `onSave`). */
  onAfterPersist?: () => void;
}

export function BusinessRuleModal({
  isOpen,
  onClose,
  businessRuleId,
  processSchemaId,
  readOnly = false,
  onSave,
  onAfterPersist,
}: BusinessRuleModalProps) {
  const [isLoadingRule, setIsLoadingRule] = useState(false);
  const [loadedRule, setLoadedRule] = useState<BusinessRule | undefined>(undefined);
  const [loadedRuleId, setLoadedRuleId] = useState<string | null>(businessRuleId);
  const [ruleVersion, setRuleVersion] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    setLoadedRuleId(businessRuleId ?? null);
  }, [businessRuleId, isOpen]);

  const fetchRuleById = useCallback(async (ruleId: string): Promise<BusinessRule> => {
    const result = await apiRequest<Record<string, unknown>>(
      `/api/data/business-rules/${encodeURIComponent(ruleId)}`,
      { method: 'GET' },
    );

    if (!result.success || !result.data) {
      throw new Error(result.error || 'Business rule not found');
    }

    return entityToBusinessRule(result.data as Record<string, unknown>);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadRule = async () => {
      if (!isOpen) return;
      if (!businessRuleId) {
        setLoadedRule(undefined);
        setLoadedRuleId(null);
        setRuleVersion((prev) => prev + 1);
        return;
      }

      setIsLoadingRule(true);
      try {
        const rule = await fetchRuleById(businessRuleId);
        if (!cancelled) {
          setLoadedRule(rule);
          setLoadedRuleId(businessRuleId);
          setRuleVersion((prev) => prev + 1);
        }
      } catch (error) {
        if (!cancelled) {
          toast.error(error instanceof Error ? error.message : 'Failed to load business rule');
          setLoadedRule(undefined);
          setLoadedRuleId(null);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingRule(false);
        }
      }
    };

    void loadRule();
    return () => {
      cancelled = true;
    };
  }, [businessRuleId, fetchRuleById, isOpen]);

  const handleSaveRule = useCallback(
    async (rule: BusinessRule) => {
      if (readOnly) {
        throw new Error('Business rule is read-only');
      }
      if (Array.isArray(rule.rootGroup?.conditions) && rule.rootGroup.conditions.length > 0) {
        throw new Error('Root group cannot contain conditions. Move them into nested groups.');
      }

      const notifyPersisted = () => {
        try {
          onAfterPersist?.();
        } catch {
          // ignore listener errors
        }
      };

      if (onSave) {
        await onSave(rule);
        notifyPersisted();
        return;
      }

      const payload = businessRuleToPersistPayload(rule, processSchemaId);
      if (loadedRuleId) {
        const updateResult = await apiRequest<{ id?: string }>(
          `/api/data/business-rules/${encodeURIComponent(loadedRuleId)}`,
          { method: 'PUT', body: payload },
        );
        if (!updateResult.success) {
          throw new Error(updateResult.error || 'Failed to update business rule');
        }
        toast.success('Business rule saved');
        notifyPersisted();
        return;
      }

      const createResult = await apiRequest<{ id?: string }>('/api/data/business-rules', {
        method: 'POST',
        body: payload,
      });
      if (!createResult.success) {
        throw new Error(createResult.error || 'Failed to create business rule');
      }

      const newId = createResult.data?.id;
      if (!newId) {
        throw new Error('Server did not return business rule id');
      }

      setLoadedRuleId(newId);
      toast.success('Business rule saved');
      notifyPersisted();
    },
    [loadedRuleId, onAfterPersist, onSave, processSchemaId, readOnly],
  );

  const handleResetRule = useCallback(async () => {
    if (!loadedRuleId) {
      setLoadedRule(undefined);
      setRuleVersion((prev) => prev + 1);
      return;
    }

    const freshRule = await fetchRuleById(loadedRuleId);
    setLoadedRule(freshRule);
    setRuleVersion((prev) => prev + 1);
  }, [fetchRuleById, loadedRuleId]);

  const wrapperKey = useMemo(
    () => `business-rule-modal-${loadedRuleId ?? 'new'}-${ruleVersion}`,
    [loadedRuleId, ruleVersion],
  );
  const ruleGuid = loadedRuleId || businessRuleId || '';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Business Rule"
      description={ruleGuid ? `Rule ID: ${ruleGuid}` : undefined}
      hideDialogHeader={false}
      enableMaximize
      className={cn(
        // Below lg, Modal uses rounded-none; match that with true viewport fill (override centered translate from DialogContent).
        'max-lg:inset-0! max-lg:left-0! max-lg:top-0! max-lg:translate-x-0! max-lg:translate-y-0! max-lg:h-dvh! max-lg:max-h-dvh! max-lg:w-full! max-lg:max-w-none! max-lg:rounded-none! max-lg:p-0!',
        'lg:h-[95dvh] lg:max-h-[95dvh] lg:w-[98vw] lg:max-w-[98vw]',
      )}
      fillBodyHeight
      showCloseButton={false}
    >
      {isLoadingRule ? (
        <div className="h-full min-h-0 w-full animate-pulse rounded-md bg-muted" aria-hidden />
      ) : (
        <div className="min-h-0 h-full overflow-y-auto pr-1">
          <BusinessRuleWrapper
            key={wrapperKey}
            initialRule={loadedRule}
            title="Business Rule"
            onSave={handleSaveRule}
            onReset={handleResetRule}
            selectedSchemaId={processSchemaId}
            lockedSchemaId={processSchemaId || undefined}
            readOnly={readOnly}
            showAiDescriptionFromRule={!readOnly}
          />
        </div>
      )}
    </Modal>
  );
}
