'use client';
import { infographicFigureProps } from '../../shared/infographic-dir.util';

import React, { useId, useMemo } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { infographicSolidWash } from '../../shared/color-wash.util';
import { INFOGRAPHIC_STEP_PALETTE, infographicStepColor } from '../../shared/palette';
import type { InfographicSequenceInteractionCompactAnimatedRoundedRectNodeProps } from '../types';

type LaidState = {
  id: string;
  label: string;
  lane: number;
  row: number;
  x: number;
  y: number;
  color: string;
};

export function InfographicSequenceInteractionCompactAnimatedRoundedRectNode({
  config,
  className,
}: InfographicSequenceInteractionCompactAnimatedRoundedRectNodeProps) {
  const uid = useId().replace(/:/g, '');
  const markerTeal = `${uid}-arrow-teal`;
  const markerTealStart = `${uid}-arrow-teal-start`;
  const markerGray = `${uid}-arrow-gray`;

  const layout = useMemo(() => {
    const lanes = config.sequences.slice(0, 2);
    const width = 720;
    const pillW = 176;
    const pillH = 48;
    const leftX = 72;
    const rightX = width - 72 - pillW;
    const top = 56;
    const rowGap = 64;
    const states: LaidState[] = [];
    const maxRows = Math.max(
      ...lanes.map((l) => l.children.length),
      1,
    );

    lanes.forEach((lane, li) => {
      const color = lane.color?.trim() || infographicStepColor(li);
      lane.children.forEach((child, ri) => {
        states.push({
          id: child.id,
          label: child.label,
          lane: li,
          row: ri,
          x: li === 0 ? leftX : rightX,
          y: top + ri * rowGap,
          color,
        });
      });
    });

    const height = top + maxRows * rowGap + 48;
    return {
      lanes,
      states,
      width,
      height,
      pillW,
      pillH,
      leftX,
      rightX,
      midX: width / 2,
    };
  }, [config.sequences]);

  const byId = useMemo(() => {
    const map = new Map(layout.states.map((s) => [s.id, s]));
    return map;
  }, [layout.states]);

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <style>{`
        @keyframes infographic-dash-flow {
          to { stroke-dashoffset: -24; }
        }
        @keyframes infographic-fade-up {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .infographic-interaction-edge {
          stroke-dasharray: 6 5;
          animation: infographic-dash-flow 1.2s linear infinite;
        }
        .infographic-interaction-node {
          animation: infographic-fade-up 0.45s ease both;
        }
      `}</style>

      <TooltipProvider delayDuration={160}>
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="mx-auto h-auto w-full min-w-[520px] max-w-3xl"
          role="img"
          aria-label={config.title || 'Interaction sequence'}
        >
          {layout.lanes.map((lane, li) => {
            const color = lane.color?.trim() || infographicStepColor(li);
            const x = li === 0 ? layout.leftX : layout.rightX;
            return (
              <g key={`lane-${lane.label}`}>
                <text
                  x={x + layout.pillW / 2}
                  y={28}
                  textAnchor="middle"
                  fill="#334155"
                  style={{ fontFamily: CHART_FONT_FAMILY, fontSize: 14, fontWeight: 700 }}
                >
                  {lane.label}
                </text>
                {/* vertical dashed spine */}
                <line
                  x1={x + layout.pillW / 2}
                  y1={48}
                  x2={x + layout.pillW / 2}
                  y2={layout.height - 16}
                  stroke="#94a3b8"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  markerEnd={`url(#${markerGray})`}
                />
                <rect
                  x={x}
                  y={-999}
                  width={0}
                  height={0}
                  fill={color}
                  opacity={0}
                />
              </g>
            );
          })}

          <defs>
            <marker
              id={markerTeal}
              markerWidth="8"
              markerHeight="8"
              refX="6"
              refY="3"
              orient="auto"
            >
              <path d="M0,0 L6,3 L0,6 Z" fill={INFOGRAPHIC_STEP_PALETTE[1]} />
            </marker>
            <marker
              id={markerTealStart}
              markerWidth="8"
              markerHeight="8"
              refX="2"
              refY="3"
              orient="auto-start-reverse"
            >
              <path d="M0,0 L6,3 L0,6 Z" fill={INFOGRAPHIC_STEP_PALETTE[1]} />
            </marker>
            <marker
              id={markerGray}
              markerWidth="7"
              markerHeight="7"
              refX="5"
              refY="3"
              orient="auto"
            >
              <path d="M0,0 L6,3 L0,6 Z" fill="#94a3b8" />
            </marker>
          </defs>

          {config.relations.map((rel, index) => {
            const from = byId.get(rel.from);
            const to = byId.get(rel.to);
            if (!from || !to) return null;
            const x1 =
              from.lane === 0
                ? from.x + layout.pillW
                : from.x;
            const x2 =
              to.lane === 0
                ? to.x + layout.pillW
                : to.x;
            const y1 = from.y + layout.pillH / 2;
            const y2 = to.y + layout.pillH / 2;
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;
            const edgeColor = INFOGRAPHIC_STEP_PALETTE[1]!;
            return (
              <g key={`${rel.from}-${rel.to}-${index}`}>
                <path
                  className="infographic-interaction-edge"
                  d={`M ${x1} ${y1} Q ${mx} ${my - 8}, ${x2} ${y2}`}
                  fill="none"
                  stroke={edgeColor}
                  strokeWidth={1.75}
                  markerEnd={`url(#${markerTeal})`}
                  markerStart={
                    rel.bidirectional
                      ? `url(#${markerTealStart})`
                      : undefined
                  }
                />
                {rel.label ? (
                  <text
                    x={mx}
                    y={my - 12}
                    textAnchor="middle"
                    fill="#475569"
                    style={{ fontFamily: CHART_FONT_FAMILY, fontSize: 10, fontWeight: 500 }}
                  >
                    {rel.label}
                  </text>
                ) : null}
              </g>
            );
          })}

          {layout.states.map((state, index) => (
            <g
              key={state.id}
              className="infographic-interaction-node"
              style={{ animationDelay: `${index * 80}ms` }}
            >
              <rect
                x={state.x}
                y={state.y}
                width={layout.pillW}
                height={layout.pillH}
                rx={layout.pillH / 2}
                ry={layout.pillH / 2}
                fill={infographicSolidWash(state.color)}
                stroke={state.color}
                strokeWidth={1.75}
              />
              <text
                x={state.x + layout.pillW / 2}
                y={state.y + layout.pillH / 2 + 1}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#0f172a"
                style={{
                  fontFamily: CHART_FONT_FAMILY,
                  fontSize: state.label.length > 14 ? 10 : 11,
                  fontWeight: 700,
                  letterSpacing: '0.03em',
                }}
              >
                {(state.label.length > 22
                  ? `${state.label.slice(0, 21)}…`
                  : state.label
                ).toUpperCase()}
              </text>
              <foreignObject
                x={state.x}
                y={state.y}
                width={layout.pillW}
                height={layout.pillH}
              >
                <div className="h-full w-full">
                  <InfographicItemTooltip
                    label={state.label}
                    index={index}
                    className="block h-full w-full"
                  >
                    <button
                      type="button"
                      className="h-full w-full rounded-full bg-transparent outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60"
                      aria-label={state.label}
                    />
                  </InfographicItemTooltip>
                </div>
              </foreignObject>
            </g>
          ))}
        </svg>
      </div>
      </TooltipProvider>
    </figure>
  );
}
