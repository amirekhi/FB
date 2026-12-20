'use client';

import React, { useMemo } from 'react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicIcon } from '../../shared/InfographicIcon';
import { infographicFigureProps } from '../../shared/infographic-dir.util';
import { layoutInfographicDagre } from '../../shared/layout-dagre.util';
import { INFOGRAPHIC_STEP_PALETTE, infographicStepColor } from '../../shared/palette';
import type { InfographicHierarchyNode } from '../../shared/types';
import type { InfographicHierarchyTreeLrCurvedLineCapsuleItemProps } from '../types';

type FlatNode = {
  id: string;
  node: InfographicHierarchyNode;
  color: string;
  depth: number;
};

function flattenTree(root: InfographicHierarchyNode): {
  nodes: FlatNode[];
  relations: Array<{ from: string; to: string }>;
} {
  const nodes: FlatNode[] = [];
  const relations: Array<{ from: string; to: string }> = [];
  let counter = 0;

  const walk = (
    node: InfographicHierarchyNode,
    parentId: string | null,
    depth: number,
    branchColor: string,
  ) => {
    const id = parentId == null ? 'root' : `n-${counter++}`;
    const color =
      node.color?.trim() ||
      (parentId == null ? INFOGRAPHIC_STEP_PALETTE[0]! : branchColor);
    nodes.push({ id, node, color, depth });
    if (parentId != null) relations.push({ from: parentId, to: id });
    node.children.forEach((child, i) => {
      const childColor =
        child.color?.trim() ||
        (depth === 0 ? infographicStepColor(i + 1) : color);
      walk(child, id, depth + 1, depth === 0 ? childColor : color);
    });
  };

  walk(root, null, 0, INFOGRAPHIC_STEP_PALETTE[0]!);
  return { nodes, relations };
}

function collectMobile(
  node: InfographicHierarchyNode,
  depth: number,
  branchIndex: number,
): Array<{ node: InfographicHierarchyNode; color: string; depth: number }> {
  const color = infographicStepColor(branchIndex, node.color);
  const rows = [{ node, color, depth }];
  node.children.forEach((child, i) => {
    rows.push(
      ...collectMobile(child, depth + 1, depth === 0 ? i + 1 : branchIndex),
    );
  });
  return rows;
}

function curvedLr(x1: number, y1: number, x2: number, y2: number): string {
  const midX = (x1 + x2) / 2;
  return `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
}

function CapsuleLabel({
  label,
  color,
  icon,
  className,
}: {
  label: string;
  color: string;
  icon?: string;
  className?: string;
}) {
  return (
    <Tooltip delayDuration={200}>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={cn(
            'flex w-full items-center gap-2.5 rounded-full px-3.5 text-start shadow-sm outline-none',
            'focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent',
            className,
          )}
          style={{
            backgroundColor: color,
            fontFamily: CHART_FONT_FAMILY,
          }}
        >
          <span className="min-w-0 flex-1 text-[12px] font-semibold leading-snug text-white line-clamp-2">
            {label}
          </span>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white">
            <InfographicIcon
              icon={icon}
              className="h-4 w-4"
              style={{ color }}
            />
          </span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={8} className="max-w-xs text-sm font-medium leading-snug">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

export function InfographicHierarchyTreeLrCurvedLineCapsuleItem({
  config,
  className,
}: InfographicHierarchyTreeLrCurvedLineCapsuleItemProps) {
  const flat = useMemo(() => flattenTree(config.root), [config.root]);

  const layout = useMemo(() => {
    const cardW = 220;
    const cardH = 72;
    const graph = layoutInfographicDagre({
      nodeIds: flat.nodes.map((n) => n.id),
      relations: flat.relations,
      nodeWidth: cardW,
      nodeHeight: cardH,
      rankdir: 'LR',
      nodesep: 56,
      ranksep: 96,
      margin: 48,
    });
    const meta = new Map(flat.nodes.map((n) => [n.id, n] as const));
    return { ...graph, cardW, cardH, meta };
  }, [flat]);

  const mobileRows = useMemo(
    () => collectMobile(config.root, 0, 0),
    [config.root],
  );

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={200}>
        <div className="relative mx-auto hidden w-full max-w-5xl overflow-x-auto @md:block">
          <div
            className="relative mx-auto"
            style={{ width: layout.width, height: layout.height, minWidth: '100%' }}
          >
            <svg
              width={layout.width}
              height={layout.height}
              className="absolute inset-0"
              aria-hidden
            >
              {layout.edges.map((e, i) => {
                const from = layout.nodes.find((n) => n.id === e.from);
                const to = layout.nodes.find((n) => n.id === e.to);
                const meta = layout.meta.get(e.to);
                if (!from || !to || !meta) return null;
                const x1 = from.x + layout.cardW / 2;
                const y1 = from.y;
                const x2 = to.x - layout.cardW / 2;
                const y2 = to.y;
                return (
                  <path
                    key={`${e.from}-${e.to}-${i}`}
                    d={curvedLr(x1, y1, x2, y2)}
                    fill="none"
                    stroke={meta.color}
                    strokeWidth={2.25}
                    strokeOpacity={0.85}
                  />
                );
              })}
            </svg>

            {layout.nodes.map((pos) => {
              const meta = layout.meta.get(pos.id);
              if (!meta) return null;
              return (
                <div
                  key={pos.id}
                  className="absolute h-[72px] w-[220px] -translate-x-1/2 -translate-y-1/2"
                  style={{ left: pos.x, top: pos.y }}
                >
                  <CapsuleLabel
                    label={meta.node.label}
                    color={meta.color}
                    icon={meta.node.icon}
                    className="h-full"
                  />
                </div>
              );
            })}
          </div>
        </div>

        <ul className="space-y-2 @md:hidden">
          {mobileRows.map((row, i) => (
            <li
              key={`${row.node.label}-${i}`}
              style={{ marginInlineStart: row.depth * 14 }}
            >
              <CapsuleLabel
                label={row.node.label}
                color={row.color}
                icon={row.node.icon}
                className="min-h-12 py-2"
              />
            </li>
          ))}
        </ul>
      </TooltipProvider>
    </figure>
  );
}
