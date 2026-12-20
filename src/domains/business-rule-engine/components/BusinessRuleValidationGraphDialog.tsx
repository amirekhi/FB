'use client';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { GraphViewer } from '@/domains/graph-designer/components/GraphViewer';
import type { BusinessRuleGraphData } from '../utils/business-rule-graph-utils';

interface BusinessRuleValidationGraphDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  graphData: BusinessRuleGraphData | null;
  isValid: boolean | null;
}

export function BusinessRuleValidationGraphDialog({
  open,
  onOpenChange,
  graphData,
  isValid,
}: BusinessRuleValidationGraphDialogProps) {
  if (!open) {
    return null
  }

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
          <DialogTitle>
            Simulation Graph {isValid == null ? '' : isValid ? '(Valid)' : '(Invalid)'}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Business rule simulation graph with condition validation states.
          </DialogDescription>
        </DialogHeader>
        <div className="overflow-hidden" style={{ height: 'min(72vh, 760px)' }}>
          {graphData ? (
            <GraphViewer
              key={`simulation-graph-${open ? 'open' : 'closed'}-${graphData.nodes.length}-${graphData.edges.length}`}
              data={graphData}
              layout="dagre-lr"
              height="min(72vh, 760px)"
              allowSelection
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No validation result available.
            </div>
          )}
        </div>
        <div className="mt-3 flex justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

