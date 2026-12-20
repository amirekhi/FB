'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { GraphViewer } from '@/domains/graph-designer/components/GraphViewer';
import { toast } from '@/components/ui/sonner';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import type { BusinessRule } from '../types';
import { entityToBusinessRule } from '../utils/business-rule-entity';
import { buildBusinessRuleGraph } from '../utils/business-rule-graph-utils';
import { evaluateRuleWithTrace } from '../utils/rule-evaluator';

export interface BusinessRuleGraphDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessRuleId: string | null;
  title?: string;
  /** When set, graph nodes reflect pass/fail for the current payload (same as rule builder Simulate). */
  formValuesForTrace?: Record<string, unknown> | null;
}

export function BusinessRuleGraphDialog({
  open,
  onOpenChange,
  businessRuleId,
  title = 'Rules Graph',
  formValuesForTrace = null,
}: BusinessRuleGraphDialogProps) {
  const [loading, setLoading] = useState(false);
  const [rule, setRule] = useState<BusinessRule | null>(null);

  const fetchRule = useCallback(async (id: string): Promise<BusinessRule> => {
    const result = await apiRequest<Record<string, unknown>>(
      `/api/data/business-rules/${encodeURIComponent(id)}`,
      { method: 'GET' },
    );
    if (!result.success || !result.data) {
      throw new Error(result.error || 'Business rule not found');
    }
    return entityToBusinessRule(result.data as Record<string, unknown>);
  }, []);

  useEffect(() => {
    if (!open || !businessRuleId?.trim()) {
      setRule(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void fetchRule(businessRuleId.trim())
      .then((r) => {
        if (!cancelled) setRule(r);
      })
      .catch((e) => {
        if (!cancelled) {
          toast.error(e instanceof Error ? e.message : 'Failed to load business rule');
          setRule(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, businessRuleId, fetchRule]);

  const graphData = useMemo(() => {
    if (!rule) return null;
    const fv = formValuesForTrace;
    if (fv && typeof fv === 'object' && !Array.isArray(fv) && Object.keys(fv).length > 0) {
      try {
        const trace = evaluateRuleWithTrace(rule, fv as Record<string, any>);
        return buildBusinessRuleGraph(rule, {
          groups: trace.groups,
          conditions: trace.conditions,
        });
      } catch {
        return buildBusinessRuleGraph(rule);
      }
    }
    return buildBusinessRuleGraph(rule);
  }, [rule, formValuesForTrace]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[94vh] w-[96vw] max-w-[96vw] flex-col overflow-hidden"
        onEscapeKeyDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onOpenChange(false);
        }}
        onPointerDownOutside={(e) => {
          e.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">
            Read-only visualization of the business rule condition tree for the linked gateway rule.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-hidden" style={{ height: 'min(72vh, 760px)' }}>
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              Loading rule…
            </div>
          ) : graphData ? (
            <GraphViewer
              key={`gateway-br-graph-${businessRuleId}-${graphData.nodes.length}`}
              data={graphData}
              layout="dagre-lr"
              height="min(72vh, 760px)"
              allowSelection
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No rule graph to show.
            </div>
          )}
        </div>
        <div className="mt-3 flex justify-end">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
