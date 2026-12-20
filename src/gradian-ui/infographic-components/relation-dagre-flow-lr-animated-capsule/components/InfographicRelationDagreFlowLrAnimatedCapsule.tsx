'use client';

import React, { useId, useMemo } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { InfographicIcon } from '../../shared/InfographicIcon';
import { infographicFigureProps } from '../../shared/infographic-dir.util';
import {
  layoutInfographicDagre,
  pointsToRoundedPath,
} from '../../shared/layout-dagre.util';
import { infographicStepColor } from '../../shared/palette';
import type { InfographicRelationDagreFlowLrAnimatedCapsuleProps } from '../types';

export function InfographicRelationDagreFlowLrAnimatedCapsule({
  config,
  className,
}: InfographicRelationDagreFlowLrAnimatedCapsuleProps) {
  const uid = useId().replace(/:/g, '');

  const layout = useMemo(() => {
    const cardW = 196;
    const cardH = 56;
    const graph = layoutInfographicDagre({
      nodeIds: config.nodes.map((n) => n.id),
      relations: config.relations.map((r) => ({ from: r.from, to: r.to })),
      nodeWidth: cardW,
      nodeHeight: cardH,
      rankdir: 'LR',
      nodesep: 48,
      ranksep: 80,
      margin: 40,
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
      {/* Wide: compact dagre LR */}
      <div className="relative mx-auto hidden w-full max-w-5xl overflow-x-auto @md:block">
        <div
          className="relative mx-auto"
          style={{
            width: '100%',
            maxWidth: layout.width,
            aspectRatio: `${layout.width} / ${Math.max(layout.height, 1)}`,
          }}
        >
          <svg
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            className="absolute inset-0 h-full w-full"
            role="img"
            aria-label={config.title || 'Workflow'}
          >
            <defs>
              {config.nodes.map((node, index) => {
                const color = infographicStepColor(index, node.color);
                return (
                  <marker
                    key={`m-${node.id}`}
                    id={`${uid}-lr-flow-arrow-${node.id}`}
                    markerWidth="8"
                    markerHeight="8"
                    refX="6"
                    refY="3.5"
                    orient="auto"
                    markerUnits="userSpaceOnUse"
                  >
                    <path d="M0,0 L7,3.5 L0,7 Z" fill={color} />
                  </marker>
                );
              })}
              <style>{`
                @keyframes infographic-lr-dash {
                  to { stroke-dashoffset: -24; }
                }
                .infographic-lr-edge {
                  animation: infographic-lr-dash 1.1s linear infinite;
                }
                @media (prefers-reduced-motion: reduce) {
                  .infographic-lr-edge { animation: none; }
                }
              `}</style>
            </defs>

            {layout.edges.map((edge, i) => {
              const color = layout.colorById.get(edge.from) || '#94a3b8';
              return (
                <path
                  key={`${edge.from}-${edge.to}-${i}`}
                  d={pointsToRoundedPath(edge.points, 14)}
                  fill="none"
                  stroke={color}
                  strokeWidth={2}
                  strokeDasharray={edge.backward ? '5 4' : '6 5'}
                  strokeOpacity={0.9}
                  markerEnd={`url(#${uid}-lr-flow-arrow-${edge.from})`}
                  className="infographic-lr-edge"
                />
              );
            })}
          </svg>

          {layout.nodes.map((pos, nodeIndex) => {
            const node = layout.nodeById.get(pos.id);
            if (!node) return null;
            const color = layout.colorById.get(pos.id) || '#94a3b8';
            const sourceIndex = config.nodes.findIndex((n) => n.id === pos.id);
            return (
              <div
                key={pos.id}
                className="absolute h-14 w-[196px] -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: `${(pos.x / layout.width) * 100}%`,
                  top: `${(pos.y / layout.height) * 100}%`,
                }}
              >
                <InfographicItemTooltip
                  label={node.label}
                  desc={node.desc}
                  index={sourceIndex >= 0 ? sourceIndex : nodeIndex}
                  className="block h-full w-full"
                >
                  <button
                    type="button"
                    className="flex h-full w-full items-center gap-2.5 rounded-full px-3 text-start shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                    style={{
                      backgroundColor: color,
                      fontFamily: CHART_FONT_FAMILY,
                    }}
                    aria-label={node.desc ? `${node.label}. ${node.desc}` : node.label}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white">
                      <InfographicIcon
                        icon={node.icon}
                        className="h-4 w-4"
                        style={{ color }}
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-bold text-white">{node.label}</p>
                      {node.desc ? (
                        <p className="truncate text-[10px] text-white/85">{node.desc}</p>
                      ) : null}
                    </div>
                  </button>
                </InfographicItemTooltip>
              </div>
            );
          })}
        </div>
      </div>

      {/* Narrow: vertical sequence */}
      <ol className="mx-auto flex max-w-md flex-col gap-2 @md:hidden">
        {config.nodes.map((node, index) => {
          const color = infographicStepColor(index, node.color);
          return (
            <li key={node.id} className="flex flex-col items-center gap-2">
              <InfographicItemTooltip
                label={node.label}
                desc={node.desc}
                index={index}
                className="block w-full"
              >
                <button
                  type="button"
                  className="flex w-full items-center gap-2.5 rounded-full px-3 py-2.5 text-start text-white shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                  style={{ backgroundColor: color, fontFamily: CHART_FONT_FAMILY }}
                  aria-label={node.desc ? `${node.label}. ${node.desc}` : node.label}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white">
                    <InfographicIcon icon={node.icon} className="h-4 w-4" style={{ color }} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{node.label}</p>
                    {node.desc ? (
                      <p className="truncate text-[11px] text-white/85">{node.desc}</p>
                    ) : null}
                  </div>
                </button>
              </InfographicItemTooltip>
              {index < config.nodes.length - 1 ? (
                <span
                  className="h-4 w-0.5 rounded-full"
                  style={{ backgroundColor: color }}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
      </TooltipProvider>
    </figure>
  );
}
