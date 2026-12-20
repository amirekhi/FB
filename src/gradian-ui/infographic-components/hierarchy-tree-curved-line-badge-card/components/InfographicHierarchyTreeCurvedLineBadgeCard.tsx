'use client';
import { infographicFigureProps } from '../../shared/infographic-dir.util';

import React, { useMemo } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { InfographicIcon } from '../../shared/InfographicIcon';
import { infographicSolidWash } from '../../shared/color-wash.util';
import {
  curvedTbConnector,
  layoutInfographicDagre,
} from '../../shared/layout-dagre.util';
import { INFOGRAPHIC_STEP_PALETTE, infographicStepColor } from '../../shared/palette';
import type { InfographicHierarchyNode } from '../../shared/types';
import type { InfographicHierarchyTreeCurvedLineBadgeCardProps } from '../types';

type FlatNode = {
  id: string;
  node: InfographicHierarchyNode;
  color: string;
  depth: number;
};

function flattenHierarchy(root: InfographicHierarchyNode): {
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
    if (parentId != null) {
      relations.push({ from: parentId, to: id });
    }
    node.children.forEach((child, i) => {
      const childColor =
        child.color?.trim() ||
        infographicStepColor(depth === 0 ? i + 1 : depth + i + 1, child.color);
      walk(child, id, depth + 1, depth === 0 ? childColor : color);
    });
  };

  walk(root, null, 0, INFOGRAPHIC_STEP_PALETTE[0]!);
  return { nodes, relations };
}

function collectMobile(
  node: InfographicHierarchyNode,
  depth: number,
  index: number,
): Array<{ node: InfographicHierarchyNode; color: string; depth: number }> {
  const color = infographicStepColor(index, node.color);
  const rows = [{ node, color, depth }];
  node.children.forEach((child, i) => {
    rows.push(...collectMobile(child, depth + 1, index + i + 1));
  });
  return rows;
}

export function InfographicHierarchyTreeCurvedLineBadgeCard({
  config,
  className,
}: InfographicHierarchyTreeCurvedLineBadgeCardProps) {
  const layout = useMemo(() => {
    const flat = flattenHierarchy(config.root);
    const cardW = 220;
    const cardH = 92;
    const graph = layoutInfographicDagre({
      nodeIds: flat.nodes.map((n) => n.id),
      relations: flat.relations,
      nodeWidth: cardW,
      nodeHeight: cardH,
      rankdir: 'TB',
      nodesep: 80,
      ranksep: 112,
      margin: 48,
    });
    const meta = new Map(flat.nodes.map((n) => [n.id, n] as const));
    return { ...graph, cardW, cardH, meta };
  }, [config.root]);

  const mobileRows = useMemo(
    () => collectMobile(config.root, 0, 0),
    [config.root],
  );

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      <div className="hidden overflow-x-auto @sm:block">
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="mx-auto h-auto w-full max-w-5xl"
          role="img"
          aria-label={config.title || config.root.label}
        >
          {layout.edges.map((e, i) => {
            const from = layout.nodes.find((n) => n.id === e.from);
            const to = layout.nodes.find((n) => n.id === e.to);
            const meta = layout.meta.get(e.to);
            if (!from || !to || !meta) return null;
            const x1 = from.x;
            const y1 = from.y + layout.cardH / 2;
            const x2 = to.x;
            const y2 = to.y - layout.cardH / 2;
            return (
              <path
                key={`${e.from}-${e.to}-${i}`}
                d={curvedTbConnector(x1, y1, x2, y2)}
                fill="none"
                stroke={meta.color}
                strokeWidth={2.25}
                strokeOpacity={0.9}
              />
            );
          })}

          {layout.nodes.map((pos) => {
            const meta = layout.meta.get(pos.id);
            if (!meta) return null;
            const fill = infographicSolidWash(meta.color, 0.82);
            return (
              <g key={pos.id} transform={`translate(${pos.x}, ${pos.y})`}>
                <rect
                  x={-layout.cardW / 2}
                  y={-layout.cardH / 2}
                  width={layout.cardW}
                  height={layout.cardH}
                  rx={16}
                  fill="#ffffff"
                />
                <rect
                  x={-layout.cardW / 2}
                  y={-layout.cardH / 2}
                  width={layout.cardW}
                  height={layout.cardH}
                  rx={16}
                  fill={fill}
                  stroke={meta.color}
                  strokeWidth={1.5}
                />
                <foreignObject
                  x={-layout.cardW / 2 + 10}
                  y={-layout.cardH / 2}
                  width={layout.cardW - 20}
                  height={layout.cardH}
                >
                  <div className="h-full w-full">
                    <InfographicItemTooltip
                      label={meta.node.label}
                      desc={meta.node.desc}
                      value={meta.node.value}
                      index={meta.depth}
                      className="block h-full w-full"
                    >
                      <button
                        type="button"
                        className="flex h-full w-full items-center gap-2.5 px-0.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60"
                      >
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full shadow-sm"
                          style={{ backgroundColor: meta.color }}
                        >
                          <InfographicIcon
                            icon={meta.node.icon}
                            className="h-4 w-4"
                            style={{ color: '#fff' }}
                          />
                        </span>
                        <div className="min-w-0">
                          <p
                            className="line-clamp-2 text-xs font-bold leading-snug text-slate-900"
                            style={{ fontFamily: CHART_FONT_FAMILY }}
                          >
                            {meta.node.label}
                          </p>
                          {meta.node.value != null ? (
                            <p
                              className="text-[11px] tabular-nums text-slate-600"
                              style={{ fontFamily: CHART_FONT_FAMILY }}
                            >
                              {meta.node.value}
                            </p>
                          ) : null}
                        </div>
                      </button>
                    </InfographicItemTooltip>
                  </div>
                </foreignObject>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="space-y-2 @sm:hidden">
        {mobileRows.map((row, i) => (
          <InfographicItemTooltip
            key={`${row.node.label}-${i}`}
            label={row.node.label}
            desc={row.node.desc}
            value={row.node.value}
            index={i}
            className="block w-full"
          >
            <button
              type="button"
              className="flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60"
              style={{
                borderColor: row.color,
                backgroundColor: infographicSolidWash(row.color, 0.82),
                marginInlineStart: row.depth * 12,
              }}
            >
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full"
                style={{ backgroundColor: row.color }}
              >
                <InfographicIcon icon={row.node.icon} className="h-4 w-4" style={{ color: '#fff' }} />
              </span>
              <div>
                <p
                  className="text-sm font-semibold text-slate-900 dark:text-slate-50"
                  style={{ fontFamily: CHART_FONT_FAMILY }}
                >
                  {row.node.label}
                </p>
                {row.node.value != null ? (
                  <p className="text-xs tabular-nums text-slate-500">{row.node.value}</p>
                ) : null}
              </div>
            </button>
          </InfographicItemTooltip>
        ))}
      </div>
      </TooltipProvider>
    </figure>
  );
}
