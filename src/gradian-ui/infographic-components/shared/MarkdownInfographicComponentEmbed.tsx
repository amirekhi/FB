'use client';
import { INFOGRAPHIC_ROOT_CLASS } from './container.util';
import { resolveInfographicDir } from './infographic-dir.util';

import React, { useMemo } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/gradian-ui/shared/utils';
import {
  InfographicChartBarPlainText,
  INFOGRAPHIC_CHART_BAR_PLAIN_TEXT_ID,
  type InfographicChartBarPlainTextConfig,
} from '../chart-bar-plain-text';
import {
  InfographicChartColumnSimple,
  INFOGRAPHIC_CHART_COLUMN_SIMPLE_ID,
  type InfographicChartColumnSimpleConfig,
} from '../chart-column-simple';
import {
  InfographicChartLinePlainText,
  INFOGRAPHIC_CHART_LINE_PLAIN_TEXT_ID,
  type InfographicChartLinePlainTextConfig,
} from '../chart-line-plain-text';
import {
  InfographicChartPieDonutCompactCard,
  INFOGRAPHIC_CHART_PIE_DONUT_COMPACT_CARD_ID,
  type InfographicChartPieDonutCompactCardConfig,
} from '../chart-pie-donut-compact-card';
import {
  InfographicChartWordcloud,
  INFOGRAPHIC_CHART_WORDCLOUD_ID,
  type InfographicChartWordcloudConfig,
} from '../chart-wordcloud';
import {
  InfographicCompareBinaryHorizontalUnderlineTextVs,
  INFOGRAPHIC_COMPARE_BINARY_HORIZONTAL_UNDERLINE_TEXT_VS_ID,
  type InfographicCompareBinaryHorizontalUnderlineTextVsConfig,
} from '../compare-binary-horizontal-underline-text-vs';
import {
  InfographicCompareHierarchyLeftRightCircleNodePillBadge,
  INFOGRAPHIC_COMPARE_HIERARCHY_LEFT_RIGHT_CIRCLE_NODE_PILL_BADGE_ID,
  type InfographicCompareHierarchyLeftRightCircleNodePillBadgeConfig,
} from '../compare-hierarchy-left-right-circle-node-pill-badge';
import {
  InfographicCompareHierarchyRowLetterCardCompactCard,
  INFOGRAPHIC_COMPARE_HIERARCHY_ROW_LETTER_CARD_COMPACT_CARD_ID,
  type InfographicCompareHierarchyRowLetterCardCompactCardConfig,
} from '../compare-hierarchy-row-letter-card-compact-card';
import {
  InfographicCompareQuadrantQuarterSimpleCard,
  INFOGRAPHIC_COMPARE_QUADRANT_QUARTER_SIMPLE_CARD_ID,
  type InfographicCompareQuadrantQuarterSimpleCardConfig,
} from '../compare-quadrant-quarter-simple-card';
import {
  InfographicCompareSwot,
  INFOGRAPHIC_COMPARE_SWOT_ID,
  type InfographicCompareSwotConfig,
} from '../compare-swot';
import {
  InfographicHierarchyMindmapBranchGradientCircleProgress,
  INFOGRAPHIC_HIERARCHY_MINDMAP_BRANCH_GRADIENT_CIRCLE_PROGRESS_ID,
  type InfographicHierarchyMindmapBranchGradientCircleProgressConfig,
} from '../hierarchy-mindmap-branch-gradient-circle-progress';
import {
  InfographicHierarchyMindmapBranchGradientRoundedRect,
  INFOGRAPHIC_HIERARCHY_MINDMAP_BRANCH_GRADIENT_ROUNDED_RECT_ID,
  type InfographicHierarchyMindmapBranchGradientRoundedRectConfig,
} from '../hierarchy-mindmap-branch-gradient-rounded-rect';
import {
  InfographicHierarchyStructure,
  INFOGRAPHIC_HIERARCHY_STRUCTURE_ID,
  type InfographicHierarchyStructureConfig,
} from '../hierarchy-structure';
import {
  InfographicHierarchyTreeCurvedLineBadgeCard,
  INFOGRAPHIC_HIERARCHY_TREE_CURVED_LINE_BADGE_CARD_ID,
  type InfographicHierarchyTreeCurvedLineBadgeCardConfig,
} from '../hierarchy-tree-curved-line-badge-card';
import {
  InfographicHierarchyTreeLrCurvedLineCapsuleItem,
  INFOGRAPHIC_HIERARCHY_TREE_LR_CURVED_LINE_CAPSULE_ITEM_ID,
  type InfographicHierarchyTreeLrCurvedLineCapsuleItemConfig,
} from '../hierarchy-tree-lr-curved-line-capsule-item';
import {
  InfographicListGridCompactCard,
  INFOGRAPHIC_LIST_GRID_COMPACT_CARD_ID,
  type InfographicListGridCompactCardConfig,
} from '../list-grid-compact-card';
import {
  InfographicListGridProgressCard,
  INFOGRAPHIC_LIST_GRID_PROGRESS_CARD_ID,
  type InfographicListGridProgressCardConfig,
} from '../list-grid-progress-card';
import {
  InfographicListPyramidBadgeCard,
  INFOGRAPHIC_LIST_PYRAMID_BADGE_CARD_ID,
  type InfographicListPyramidBadgeCardConfig,
} from '../list-pyramid-badge-card';
import {
  InfographicListRowHorizontalIconArrow,
  INFOGRAPHIC_LIST_ROW_HORIZONTAL_ICON_ARROW_ID,
  type InfographicListRowHorizontalIconArrowConfig,
} from '../list-row-horizontal-icon-arrow';
import {
  InfographicListRowSimpleHorizontalArrow,
  INFOGRAPHIC_LIST_ROW_SIMPLE_HORIZONTAL_ARROW_ID,
  type InfographicListRowSimpleHorizontalArrowConfig,
} from '../list-row-simple-horizontal-arrow';
import {
  InfographicRelationDagreFlowLrAnimatedCapsule,
  INFOGRAPHIC_RELATION_DAGRE_FLOW_LR_ANIMATED_CAPSULE_ID,
  type InfographicRelationDagreFlowLrAnimatedCapsuleConfig,
} from '../relation-dagre-flow-lr-animated-capsule';
import {
  InfographicRelationDagreFlowTbAnimatedBadgeCard,
  INFOGRAPHIC_RELATION_DAGRE_FLOW_TB_ANIMATED_BADGE_CARD_ID,
  type InfographicRelationDagreFlowTbAnimatedBadgeCardConfig,
} from '../relation-dagre-flow-tb-animated-badge-card';
import {
  InfographicSequenceAscendingStairs3dUnderlineText,
  INFOGRAPHIC_SEQUENCE_ASCENDING_STAIRS_3D_UNDERLINE_TEXT_ID,
  type InfographicSequenceAscendingStairs3dUnderlineTextConfig,
} from '../sequence-ascending-stairs-3d-underline-text';
import {
  InfographicSequenceCircleArrowsIndexedCard,
  INFOGRAPHIC_SEQUENCE_CIRCLE_ARROWS_INDEXED_CARD_ID,
  type InfographicSequenceCircleArrowsIndexedCardConfig,
} from '../sequence-circle-arrows-indexed-card';
import {
  InfographicSequenceColorSnakeStepsHorizontalIconLine,
  INFOGRAPHIC_SEQUENCE_COLOR_SNAKE_STEPS_HORIZONTAL_ICON_LINE_ID,
  type InfographicSequenceColorSnakeStepsHorizontalIconLineConfig,
} from '../sequence-color-snake-steps-horizontal-icon-line';
import {
  InfographicSequenceCylinders3dSimple,
  INFOGRAPHIC_SEQUENCE_CYLINDERS_3D_SIMPLE_ID,
  type InfographicSequenceCylinders3dSimpleConfig,
} from '../sequence-cylinders-3d-simple';
import {
  InfographicSequenceFilterMeshSimple,
  INFOGRAPHIC_SEQUENCE_FILTER_MESH_SIMPLE_ID,
  type InfographicSequenceFilterMeshSimpleConfig,
} from '../sequence-filter-mesh-simple';
import {
  InfographicSequenceFunnelSimple,
  INFOGRAPHIC_SEQUENCE_FUNNEL_SIMPLE_ID,
  type InfographicSequenceFunnelSimpleConfig,
} from '../sequence-funnel-simple';
import {
  InfographicSequenceInteractionCompactAnimatedRoundedRectNode,
  INFOGRAPHIC_SEQUENCE_INTERACTION_COMPACT_ANIMATED_ROUNDED_RECT_NODE_ID,
  type InfographicSequenceInteractionCompactAnimatedRoundedRectNodeConfig,
} from '../sequence-interaction-compact-animated-rounded-rect-node';
import {
  InfographicSequenceMountainUnderlineText,
  INFOGRAPHIC_SEQUENCE_MOUNTAIN_UNDERLINE_TEXT_ID,
  type InfographicSequenceMountainUnderlineTextConfig,
} from '../sequence-mountain-underline-text';
import {
  InfographicSequencePyramidSimple,
  INFOGRAPHIC_SEQUENCE_PYRAMID_SIMPLE_ID,
  type InfographicSequencePyramidSimpleConfig,
} from '../sequence-pyramid-simple';
import {
  InfographicSequenceRoadmapVerticalPillBadge,
  INFOGRAPHIC_SEQUENCE_ROADMAP_VERTICAL_PILL_BADGE_ID,
  type InfographicSequenceRoadmapVerticalPillBadgeConfig,
} from '../sequence-roadmap-vertical-pill-badge';
import {
  InfographicSequenceTimelineRoundedRectNode,
  INFOGRAPHIC_SEQUENCE_TIMELINE_ROUNDED_RECT_NODE_ID,
  type InfographicSequenceTimelineRoundedRectNodeConfig,
} from '../sequence-timeline-rounded-rect-node';
import {
  InfographicSequenceTimelineSimple,
  INFOGRAPHIC_SEQUENCE_TIMELINE_SIMPLE_ID,
  type InfographicSequenceTimelineSimpleConfig,
} from '../sequence-timeline-simple';
import { normalizeInfographicComponentId } from './parse-infographic-component-syntax.util';
import { parseInfographicComponentSource } from './infographic-component-registry';

type MarkdownInfographicComponentEmbedProps = {
  source: string;
  className?: string;
};

export function MarkdownInfographicComponentEmbed({
  source,
  className,
}: MarkdownInfographicComponentEmbedProps) {
  const result = useMemo(() => parseInfographicComponentSource(source), [source]);

  if (!result.config) {
    return (
      <div
        className={cn(
          'rounded-2xl border border-rose-200/80 bg-rose-50/80 px-4 py-3 text-sm text-rose-700',
          'dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200',
          className,
        )}
      >
        <p className="font-medium">Could not render infographic component</p>
        <ul className="mt-1 list-disc ps-5 text-xs opacity-90">
          {result.errors.map((err) => (
            <li key={err}>{err}</li>
          ))}
        </ul>
      </div>
    );
  }

  const id = normalizeInfographicComponentId(result.config.componentType);
  const body = (() => {
    switch (id) {
      case INFOGRAPHIC_LIST_ROW_SIMPLE_HORIZONTAL_ARROW_ID:
        return (
          <InfographicListRowSimpleHorizontalArrow
            config={result.config as InfographicListRowSimpleHorizontalArrowConfig}
          />
        );
      case INFOGRAPHIC_LIST_ROW_HORIZONTAL_ICON_ARROW_ID:
        return (
          <InfographicListRowHorizontalIconArrow
            config={result.config as InfographicListRowHorizontalIconArrowConfig}
          />
        );
      case INFOGRAPHIC_CHART_BAR_PLAIN_TEXT_ID:
        return (
          <InfographicChartBarPlainText
            config={result.config as InfographicChartBarPlainTextConfig}
          />
        );
      case INFOGRAPHIC_CHART_COLUMN_SIMPLE_ID:
        return (
          <InfographicChartColumnSimple
            config={result.config as InfographicChartColumnSimpleConfig}
          />
        );
      case INFOGRAPHIC_CHART_LINE_PLAIN_TEXT_ID:
        return (
          <InfographicChartLinePlainText
            config={result.config as InfographicChartLinePlainTextConfig}
          />
        );
      case INFOGRAPHIC_CHART_PIE_DONUT_COMPACT_CARD_ID:
        return (
          <InfographicChartPieDonutCompactCard
            config={result.config as InfographicChartPieDonutCompactCardConfig}
          />
        );
      case INFOGRAPHIC_CHART_WORDCLOUD_ID:
        return (
          <InfographicChartWordcloud
            config={result.config as InfographicChartWordcloudConfig}
          />
        );
      case INFOGRAPHIC_COMPARE_BINARY_HORIZONTAL_UNDERLINE_TEXT_VS_ID:
        return (
          <InfographicCompareBinaryHorizontalUnderlineTextVs
            config={
              result.config as InfographicCompareBinaryHorizontalUnderlineTextVsConfig
            }
          />
        );
      case INFOGRAPHIC_COMPARE_HIERARCHY_LEFT_RIGHT_CIRCLE_NODE_PILL_BADGE_ID:
        return (
          <InfographicCompareHierarchyLeftRightCircleNodePillBadge
            config={
              result.config as InfographicCompareHierarchyLeftRightCircleNodePillBadgeConfig
            }
          />
        );
      case INFOGRAPHIC_COMPARE_HIERARCHY_ROW_LETTER_CARD_COMPACT_CARD_ID:
        return (
          <InfographicCompareHierarchyRowLetterCardCompactCard
            config={
              result.config as InfographicCompareHierarchyRowLetterCardCompactCardConfig
            }
          />
        );
      case INFOGRAPHIC_COMPARE_QUADRANT_QUARTER_SIMPLE_CARD_ID:
        return (
          <InfographicCompareQuadrantQuarterSimpleCard
            config={result.config as InfographicCompareQuadrantQuarterSimpleCardConfig}
          />
        );
      case INFOGRAPHIC_COMPARE_SWOT_ID:
        return (
          <InfographicCompareSwot
            config={result.config as InfographicCompareSwotConfig}
          />
        );
      case INFOGRAPHIC_HIERARCHY_MINDMAP_BRANCH_GRADIENT_CIRCLE_PROGRESS_ID:
        return (
          <InfographicHierarchyMindmapBranchGradientCircleProgress
            config={
              result.config as InfographicHierarchyMindmapBranchGradientCircleProgressConfig
            }
          />
        );
      case INFOGRAPHIC_HIERARCHY_MINDMAP_BRANCH_GRADIENT_ROUNDED_RECT_ID:
        return (
          <InfographicHierarchyMindmapBranchGradientRoundedRect
            config={
              result.config as InfographicHierarchyMindmapBranchGradientRoundedRectConfig
            }
          />
        );
      case INFOGRAPHIC_HIERARCHY_STRUCTURE_ID:
        return (
          <InfographicHierarchyStructure
            config={result.config as InfographicHierarchyStructureConfig}
          />
        );
      case INFOGRAPHIC_HIERARCHY_TREE_CURVED_LINE_BADGE_CARD_ID:
        return (
          <InfographicHierarchyTreeCurvedLineBadgeCard
            config={
              result.config as InfographicHierarchyTreeCurvedLineBadgeCardConfig
            }
          />
        );
      case INFOGRAPHIC_HIERARCHY_TREE_LR_CURVED_LINE_CAPSULE_ITEM_ID:
        return (
          <InfographicHierarchyTreeLrCurvedLineCapsuleItem
            config={
              result.config as InfographicHierarchyTreeLrCurvedLineCapsuleItemConfig
            }
          />
        );
      case INFOGRAPHIC_LIST_GRID_COMPACT_CARD_ID:
        return (
          <InfographicListGridCompactCard
            config={result.config as InfographicListGridCompactCardConfig}
          />
        );
      case INFOGRAPHIC_LIST_GRID_PROGRESS_CARD_ID:
        return (
          <InfographicListGridProgressCard
            config={result.config as InfographicListGridProgressCardConfig}
          />
        );
      case INFOGRAPHIC_LIST_PYRAMID_BADGE_CARD_ID:
        return (
          <InfographicListPyramidBadgeCard
            config={result.config as InfographicListPyramidBadgeCardConfig}
          />
        );
      case INFOGRAPHIC_RELATION_DAGRE_FLOW_LR_ANIMATED_CAPSULE_ID:
        return (
          <InfographicRelationDagreFlowLrAnimatedCapsule
            config={
              result.config as InfographicRelationDagreFlowLrAnimatedCapsuleConfig
            }
          />
        );
      case INFOGRAPHIC_RELATION_DAGRE_FLOW_TB_ANIMATED_BADGE_CARD_ID:
        return (
          <InfographicRelationDagreFlowTbAnimatedBadgeCard
            config={
              result.config as InfographicRelationDagreFlowTbAnimatedBadgeCardConfig
            }
          />
        );
      case INFOGRAPHIC_SEQUENCE_ASCENDING_STAIRS_3D_UNDERLINE_TEXT_ID:
        return (
          <InfographicSequenceAscendingStairs3dUnderlineText
            config={
              result.config as InfographicSequenceAscendingStairs3dUnderlineTextConfig
            }
          />
        );
      case INFOGRAPHIC_SEQUENCE_CIRCLE_ARROWS_INDEXED_CARD_ID:
        return (
          <InfographicSequenceCircleArrowsIndexedCard
            config={
              result.config as InfographicSequenceCircleArrowsIndexedCardConfig
            }
          />
        );
      case INFOGRAPHIC_SEQUENCE_COLOR_SNAKE_STEPS_HORIZONTAL_ICON_LINE_ID:
        return (
          <InfographicSequenceColorSnakeStepsHorizontalIconLine
            config={
              result.config as InfographicSequenceColorSnakeStepsHorizontalIconLineConfig
            }
          />
        );
      case INFOGRAPHIC_SEQUENCE_CYLINDERS_3D_SIMPLE_ID:
        return (
          <InfographicSequenceCylinders3dSimple
            config={result.config as InfographicSequenceCylinders3dSimpleConfig}
          />
        );
      case INFOGRAPHIC_SEQUENCE_FILTER_MESH_SIMPLE_ID:
        return (
          <InfographicSequenceFilterMeshSimple
            config={result.config as InfographicSequenceFilterMeshSimpleConfig}
          />
        );
      case INFOGRAPHIC_SEQUENCE_FUNNEL_SIMPLE_ID:
        return (
          <InfographicSequenceFunnelSimple
            config={result.config as InfographicSequenceFunnelSimpleConfig}
          />
        );
      case INFOGRAPHIC_SEQUENCE_INTERACTION_COMPACT_ANIMATED_ROUNDED_RECT_NODE_ID:
        return (
          <InfographicSequenceInteractionCompactAnimatedRoundedRectNode
            config={
              result.config as InfographicSequenceInteractionCompactAnimatedRoundedRectNodeConfig
            }
          />
        );
      case INFOGRAPHIC_SEQUENCE_MOUNTAIN_UNDERLINE_TEXT_ID:
        return (
          <InfographicSequenceMountainUnderlineText
            config={
              result.config as InfographicSequenceMountainUnderlineTextConfig
            }
          />
        );
      case INFOGRAPHIC_SEQUENCE_PYRAMID_SIMPLE_ID:
        return (
          <InfographicSequencePyramidSimple
            config={result.config as InfographicSequencePyramidSimpleConfig}
          />
        );
      case INFOGRAPHIC_SEQUENCE_ROADMAP_VERTICAL_PILL_BADGE_ID:
        return (
          <InfographicSequenceRoadmapVerticalPillBadge
            config={
              result.config as InfographicSequenceRoadmapVerticalPillBadgeConfig
            }
          />
        );
      case INFOGRAPHIC_SEQUENCE_TIMELINE_ROUNDED_RECT_NODE_ID:
        return (
          <InfographicSequenceTimelineRoundedRectNode
            config={
              result.config as InfographicSequenceTimelineRoundedRectNodeConfig
            }
          />
        );
      case INFOGRAPHIC_SEQUENCE_TIMELINE_SIMPLE_ID:
        return (
          <InfographicSequenceTimelineSimple
            config={result.config as InfographicSequenceTimelineSimpleConfig}
          />
        );
      default:
        return null;
    }
  })();

  if (!body) {
    return (
      <div
        className={cn(
          'rounded-2xl border border-amber-200/80 bg-amber-50/80 px-4 py-3 text-sm text-amber-800',
          'dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100',
          className,
        )}
      >
        Unsupported infographic componentType:{' '}
        <code className="font-mono">{id || 'unknown'}</code>
      </div>
    );
  }

  const embedDir = resolveInfographicDir(result.config, source);

  return (
    <TooltipProvider delayDuration={160}>
      <div
        dir={embedDir}
        data-infographic-dir={embedDir}
        className={cn(
          INFOGRAPHIC_ROOT_CLASS,
          // overflow-visible so orbiting/absolute cards (circle-arrows, compare hubs)
          // are not clipped by the rounded shell; padding keeps content clear of edges.
          'overflow-visible rounded-2xl bg-white p-4 @sm:p-5 dark:bg-slate-950',
          className,
        )}
      >
        {body}
      </div>
    </TooltipProvider>
  );
}
