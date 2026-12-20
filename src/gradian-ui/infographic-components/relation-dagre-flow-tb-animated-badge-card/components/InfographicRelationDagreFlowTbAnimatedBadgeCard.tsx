'use client';
import { infographicFigureProps } from '../../shared/infographic-dir.util';

import React, { useId, useMemo } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { InfographicIcon } from '../../shared/InfographicIcon';
import { infographicSolidWash } from '../../shared/color-wash.util';
import {
  layoutInfographicDagre,
  pointsToRoundedPath,
} from '../../shared/layout-dagre.util';
import { infographicStepColor } from '../../shared/palette';
import type { InfographicRelationDagreFlowTbAnimatedBadgeCardProps } from '../types';

export function InfographicRelationDagreFlowTbAnimatedBadgeCard({
  config,
  className,
}: InfographicRelationDagreFlowTbAnimatedBadgeCardProps) {
  const uid = useId().replace(/:/g, '');

  const layout = useMemo(() => {
    const cardW = 236;
    const cardH = 116;
    const graph = layoutInfographicDagre({
      nodeIds: config.nodes.map((n) => n.id),
      relations: config.relations.map((r) => ({ from: r.from, to: r.to })),
      nodeWidth: cardW,
      nodeHeight: cardH,
      rankdir: 'TB',
      nodesep: 88,
      ranksep: 124,
      margin: 52,
    });

    const colorById = new Map(
      config.nodes.map((n, index) => [n.id, infographicStepColor(index, n.color)] as const),
    );
    const nodeById = new Map(config.nodes.map((n) => [n.id, n] as const));

    return { ...graph, cardW, cardH, colorById, nodeById };
  }, [config.nodes, config.relations]);

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      <div className="hidden overflow-x-auto @sm:block">
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="mx-auto h-auto w-full max-w-5xl"
          role="img"
          aria-label={config.title || 'Workflow'}
        >
          <defs>
            {config.nodes.map((node, index) => {
              const color = infographicStepColor(index, node.color);
              return (
                <marker
                  key={`m-${node.id}`}
                  id={`${uid}-tb-flow-arrow-${node.id}`}
                  markerWidth="9"
                  markerHeight="9"
                  refX="7"
                  refY="3.5"
                  orient="auto"
                  markerUnits="userSpaceOnUse"
                >
                  <path d="M0,0 L7,3.5 L0,7 Z" fill={color} />
                </marker>
              );
            })}
            <style>{`
              @keyframes infographic-tb-dash {
                to { stroke-dashoffset: -28; }
              }
              .infographic-tb-edge-fwd {
                animation: infographic-tb-dash 1.1s linear infinite;
              }
              .infographic-tb-edge-back {
                animation: infographic-tb-dash 1.6s linear infinite;
              }
              @media (prefers-reduced-motion: reduce) {
                .infographic-tb-edge-fwd,
                .infographic-tb-edge-back { animation: none; }
              }
            `}</style>
          </defs>

          {/* Edges under cards */}
          {layout.edges.map((edge, i) => {
            const color = layout.colorById.get(edge.from) || '#94a3b8';
            const d = pointsToRoundedPath(edge.points, 16);
            return (
              <path
                key={`${edge.from}-${edge.to}-${i}`}
                d={d}
                fill="none"
                stroke={color}
                strokeWidth={edge.backward ? 2 : 2.25}
                strokeDasharray={edge.backward ? '6 5' : '7 5'}
                strokeOpacity={edge.backward ? 0.85 : 0.95}
                markerEnd={`url(#${uid}-tb-flow-arrow-${edge.from})`}
                className={edge.backward ? 'infographic-tb-edge-back' : 'infographic-tb-edge-fwd'}
              />
            );
          })}

          {/* Opaque cards above edges */}
          {layout.nodes.map((pos) => {
            const node = layout.nodeById.get(pos.id);
            if (!node) return null;
            const color = layout.colorById.get(pos.id) || '#94a3b8';
            const fill = infographicSolidWash(color, 0.82);
            const sourceIndex = config.nodes.findIndex((n) => n.id === pos.id);
            return (
              <g key={pos.id} transform={`translate(${pos.x}, ${pos.y})`}>
                <rect
                  x={-layout.cardW / 2}
                  y={-layout.cardH / 2}
                  width={layout.cardW}
                  height={layout.cardH}
                  rx={18}
                  fill="#ffffff"
                />
                <rect
                  x={-layout.cardW / 2}
                  y={-layout.cardH / 2}
                  width={layout.cardW}
                  height={layout.cardH}
                  rx={18}
                  fill={fill}
                  stroke={color}
                  strokeWidth={1.5}
                />
                <foreignObject
                  x={-layout.cardW / 2 + 12}
                  y={-layout.cardH / 2}
                  width={layout.cardW - 24}
                  height={layout.cardH}
                >
                  <div
                    className="h-full w-full"
                  >
                    <InfographicItemTooltip
                      label={node.label}
                      desc={node.desc}
                      index={sourceIndex >= 0 ? sourceIndex : undefined}
                      className="block h-full w-full"
                    >
                      <button
                        type="button"
                        className="flex h-full w-full items-center gap-2.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60"
                        aria-label={node.desc ? `${node.label}. ${node.desc}` : node.label}
                      >
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full shadow-sm"
                          style={{ backgroundColor: color }}
                        >
                          <InfographicIcon icon={node.icon} className="h-4 w-4" style={{ color: '#fff' }} />
                        </span>
                        <div className="min-w-0">
                          <p
                            className="truncate text-sm font-bold text-slate-900"
                            style={{ fontFamily: CHART_FONT_FAMILY }}
                          >
                            {node.label}
                          </p>
                          {node.desc ? (
                            <p
                              className="line-clamp-2 text-[11px] leading-snug text-slate-600"
                              style={{ fontFamily: CHART_FONT_FAMILY }}
                            >
                              {node.desc}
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

      <ol className="space-y-2 @sm:hidden">
        {config.nodes.map((node, index) => {
          const color = infographicStepColor(index, node.color);
          return (
            <li key={node.id}>
              <InfographicItemTooltip
                label={node.label}
                desc={node.desc}
                index={index}
                className="block w-full"
              >
                <button
                  type="button"
                  className="flex w-full items-center gap-3 rounded-2xl border px-3 py-3 text-start outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60"
                  style={{ borderColor: color, backgroundColor: infographicSolidWash(color, 0.82) }}
                  aria-label={node.desc ? `${node.label}. ${node.desc}` : node.label}
                >
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-full"
                    style={{ backgroundColor: color }}
                  >
                    <InfographicIcon icon={node.icon} className="h-4 w-4" style={{ color: '#fff' }} />
                  </span>
                  <div className="min-w-0">
                    <p
                      className="text-sm font-semibold text-slate-900 dark:text-slate-50"
                      style={{ fontFamily: CHART_FONT_FAMILY }}
                    >
                      {node.label}
                    </p>
                    {node.desc ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">{node.desc}</p>
                    ) : null}
                  </div>
                </button>
              </InfographicItemTooltip>
            </li>
          );
        })}
      </ol>
      </TooltipProvider>
    </figure>
  );
}
