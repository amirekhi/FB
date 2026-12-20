'use client';

import React from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { InfographicMindmapBranch } from '../../shared/InfographicMindmapBranch';
import type { InfographicHierarchyMindmapBranchGradientCircleProgressProps } from '../types';

export function InfographicHierarchyMindmapBranchGradientCircleProgress({
  config,
  className,
}: InfographicHierarchyMindmapBranchGradientCircleProgressProps) {
  return (
    <TooltipProvider delayDuration={160}>
      <InfographicMindmapBranch
        title={config.title}
        desc={config.desc}
        root={config.root}
        variant="circle-progress"
        componentType={config.componentType}
        className={className}
      />
    </TooltipProvider>
  );
}
