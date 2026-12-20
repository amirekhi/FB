'use client';

import React from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { InfographicMindmapBranch } from '../../shared/InfographicMindmapBranch';
import type { InfographicHierarchyMindmapBranchGradientRoundedRectProps } from '../types';

export function InfographicHierarchyMindmapBranchGradientRoundedRect({
  config,
  className,
}: InfographicHierarchyMindmapBranchGradientRoundedRectProps) {
  return (
    <TooltipProvider delayDuration={160}>
      <InfographicMindmapBranch
        title={config.title}
        desc={config.desc}
        root={config.root}
        variant="rounded-rect"
        componentType={config.componentType}
        className={className}
      />
    </TooltipProvider>
  );
}
