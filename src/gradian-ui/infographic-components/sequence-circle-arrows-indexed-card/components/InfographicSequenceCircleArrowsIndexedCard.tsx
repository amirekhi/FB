'use client';

import React, { useId, useMemo } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { InfographicIcon } from '../../shared/InfographicIcon';
import { infographicFigureProps } from '../../shared/infographic-dir.util';
import { infographicSolidWash } from '../../shared/color-wash.util';
import { formatInfographicStepNumber } from '../../shared/parse-infographic-component-syntax.util';
import { infographicStepColor } from '../../shared/palette';
import type { InfographicSequenceCircleArrowsIndexedCardProps } from '../types';

const SIZE = 720;
const CX = SIZE / 2;
const CY = SIZE / 2;
const RING_R = 132;

function polar(cx: number, cy: number, r: number, angleRad: number) {
  return { x: cx + Math.cos(angleRad) * r, y: cy + Math.sin(angleRad) * r };
}

export function InfographicSequenceCircleArrowsIndexedCard({
  config,
  className,
}: InfographicSequenceCircleArrowsIndexedCardProps) {
  const uid = useId().replace(/:/g, '');
  const items = config.sequences.slice(0, 8);
  const n = Math.max(items.length, 1);

  const layout = useMemo(() => {
    return items.map((item, index) => {
      // Start at top, clockwise
      const angle = -Math.PI / 2 + (index / n) * Math.PI * 2;
      const node = polar(CX, CY, RING_R, angle);
      const color = infographicStepColor(index, item.color);
      // Place card outward; use % of box for HTML overlay
      const cardAngle = angle;
      // Keep cards inside the square — 0.42 pushed bottom cards into overflow clip.
      const cardR = 0.36;
      const left = 50 + Math.cos(cardAngle) * cardR * 100;
      const top = 50 + Math.sin(cardAngle) * cardR * 100;
      return { item, index, angle, node, color, left, top };
    });
  }, [items, n]);

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      <div className="relative mx-auto hidden aspect-square w-full max-w-3xl overflow-visible px-2 py-3 @md:block">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="absolute inset-0 h-full w-full"
          role="img"
          aria-label={config.title || 'Circle arrows'}
        >
          <defs>
            {layout.map((entry) => (
              <marker
                key={`arrow-${entry.index}`}
                id={`${uid}-circle-arrow-${entry.index}`}
                markerWidth="8"
                markerHeight="8"
                refX="6"
                refY="4"
                orient="auto"
                markerUnits="userSpaceOnUse"
              >
                <path d="M0,0 L8,4 L0,8 Z" fill={entry.color} />
              </marker>
            ))}
          </defs>

          {layout.map((entry, i) => {
            const next = layout[(i + 1) % layout.length]!;
            const startAngle = entry.angle + 0.32;
            let endAngle = next.angle - 0.32;
            if (endAngle <= startAngle) endAngle += Math.PI * 2;
            const p1 = polar(CX, CY, RING_R, startAngle);
            const p2 = polar(CX, CY, RING_R, endAngle);
            const large = endAngle - startAngle > Math.PI ? 1 : 0;
            return (
              <path
                key={`arc-${i}`}
                d={`M ${p1.x} ${p1.y} A ${RING_R} ${RING_R} 0 ${large} 1 ${p2.x} ${p2.y}`}
                fill="none"
                stroke={entry.color}
                strokeWidth={12}
                strokeLinecap="round"
                markerEnd={`url(#${uid}-circle-arrow-${entry.index})`}
                opacity={0.92}
              />
            );
          })}

          {layout.map((entry) => (
            <g key={`node-${entry.index}`}>
              <circle cx={entry.node.x} cy={entry.node.y} r={26} fill="#fff" />
              <circle
                cx={entry.node.x}
                cy={entry.node.y}
                r={24}
                fill={infographicSolidWash(entry.color, 0.55)}
                stroke={entry.color}
                strokeWidth={2}
              />
              <foreignObject
                x={entry.node.x - 12}
                y={entry.node.y - 12}
                width={24}
                height={24}
              >
                <div className="flex h-full w-full items-center justify-center">
                  <InfographicIcon
                    icon={entry.item.icon}
                    className="h-4 w-4"
                    style={{ color: entry.color }}
                  />
                </div>
              </foreignObject>
            </g>
          ))}
        </svg>

        {/* HTML cards — avoid foreignObject text bugs */}
        {layout.map((entry) => (
          <div
            key={`card-${entry.index}`}
            className="absolute z-[1] w-[9.5rem] -translate-x-1/2 -translate-y-1/2 @lg:w-[10.5rem]"
            style={{ left: `${entry.left}%`, top: `${entry.top}%` }}
          >
            <InfographicItemTooltip
              label={entry.item.label}
              desc={entry.item.desc}
              value={entry.item.value}
              index={entry.index}
              className="block w-full"
            >
              <button
                type="button"
                className="w-full rounded-2xl border bg-white px-3 py-2.5 text-start shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 dark:bg-slate-950"
                style={{
                  borderColor: `${entry.color}55`,
                  fontFamily: CHART_FONT_FAMILY,
                }}
              >
                <div className="flex items-start gap-2">
                  <span
                    className="mt-0.5 inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md px-1 text-[11px] font-black text-white"
                    style={{ backgroundColor: entry.color }}
                  >
                    {formatInfographicStepNumber(entry.index)}
                  </span>
                  <p className="min-w-0 text-[13px] font-bold leading-snug text-slate-900 dark:text-slate-50">
                    {entry.item.label}
                  </p>
                </div>
                <div
                  className="mt-2 h-1 w-10 rounded-full"
                  style={{ backgroundColor: entry.color }}
                />
                {entry.item.desc ? (
                  <p className="mt-1.5 line-clamp-3 text-[11px] leading-snug text-slate-600 dark:text-slate-400">
                    {entry.item.desc}
                  </p>
                ) : null}
              </button>
            </InfographicItemTooltip>
          </div>
        ))}
      </div>

      <ol className="grid grid-cols-1 gap-3 @sm:grid-cols-2 @md:hidden">
        {items.map((item, index) => {
          const color = infographicStepColor(index, item.color);
          return (
            <li key={`${item.label}-${index}`}>
              <InfographicItemTooltip
                label={item.label}
                desc={item.desc}
                value={item.value}
                index={index}
                className="block w-full"
              >
                <button
                  type="button"
                  className="w-full rounded-2xl border bg-white p-3 text-start shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 dark:border-slate-700 dark:bg-slate-900"
                  style={{ borderColor: `${color}44` }}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="inline-flex h-7 min-w-7 items-center justify-center rounded-md px-1.5 text-xs font-black text-white"
                      style={{ backgroundColor: color }}
                    >
                      {formatInfographicStepNumber(index)}
                    </span>
                    <InfographicIcon icon={item.icon} className="h-4 w-4" style={{ color }} />
                    <p
                      className="text-sm font-bold text-slate-900 dark:text-slate-50"
                      style={{ fontFamily: CHART_FONT_FAMILY }}
                    >
                      {item.label}
                    </p>
                  </div>
                  {item.desc ? (
                    <p className="mt-2 text-[11px] leading-snug text-slate-500">{item.desc}</p>
                  ) : null}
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
