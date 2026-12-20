'use client';

import React, { useMemo } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicIcon } from '../../shared/InfographicIcon';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { infographicFigureProps } from '../../shared/infographic-dir.util';
import { formatInfographicStepNumber } from '../../shared/parse-infographic-component-syntax.util';
import { infographicSolidWash } from '../../shared/color-wash.util';
import { infographicStepColor } from '../../shared/palette';
import type { InfographicSequenceItem } from '../../shared/types';
import type { InfographicSequenceRoadmapVerticalPillBadgeProps } from '../types';

const VIEW_W = 980;
const LEFT_X = 360;
const RIGHT_X = 620;
const START_Y = 72;
const STEP_Y = 148;
const CARD_W = 310;
const CARD_H = 118;
const CARD_PAD_X = 16;
const MILESTONE_R = 28;

function buildRoadPath(count: number): string {
  if (count <= 0) return '';
  let d = `M ${RIGHT_X} ${START_Y - 28}`;
  for (let i = 0; i < count; i++) {
    const y = START_Y + i * STEP_Y;
    const onLeft = i % 2 === 0;
    const x = onLeft ? LEFT_X : RIGHT_X;
    const prevX = i === 0 ? RIGHT_X : i % 2 === 0 ? RIGHT_X : LEFT_X;
    if (i === 0) {
      d += ` L ${x} ${y}`;
    } else {
      const midY = y - STEP_Y / 2;
      d += ` C ${prevX} ${midY}, ${x} ${midY}, ${x} ${y}`;
    }
  }
  const lastOnLeft = (count - 1) % 2 === 0;
  const endX = lastOnLeft ? LEFT_X - 48 : RIGHT_X + 48;
  const endY = START_Y + (count - 1) * STEP_Y;
  d += ` L ${endX} ${endY}`;
  return d;
}

function RoadmapCard({
  item,
  index,
  color,
  onLeft,
}: {
  item: InfographicSequenceItem;
  index: number;
  color: string;
  onLeft: boolean;
}) {
  return (
    <InfographicItemTooltip
      label={item.label}
      desc={item.desc}
      value={item.value}
      time={item.time}
      index={index}
      side={onLeft ? 'right' : 'left'}
      className="block h-full w-full"
    >
      <button
        type="button"
        className={cn(
          'flex h-full w-full flex-col items-center justify-center gap-1.5 overflow-visible rounded-2xl border px-3 py-3 text-center shadow-sm outline-none transition',
          'hover:brightness-[0.98] focus-visible:ring-2 focus-visible:ring-slate-400/60 focus-visible:ring-offset-2',
          'dark:hover:brightness-110',
        )}
        style={{
          borderColor: color,
          backgroundColor: infographicSolidWash(color),
          fontFamily: CHART_FONT_FAMILY,
        }}
        aria-label={item.desc ? `${item.label}. ${item.desc}` : item.label}
      >
        <span className="w-full break-words text-center text-[13px] font-bold leading-snug text-slate-900 dark:text-slate-50">
          {item.label}
        </span>
        {item.desc ? (
          <span className="line-clamp-3 w-full break-words text-center text-[11px] leading-snug text-slate-600 dark:text-slate-300">
            {item.desc}
          </span>
        ) : null}
      </button>
    </InfographicItemTooltip>
  );
}

/** Full-text stage list for mobile + print/PDF (SVG foreignObject often clips in export). */
function RoadmapPrintList({ items }: { items: InfographicSequenceItem[] }) {
  return (
    <ol
      data-infographic-print
      className="mx-auto max-w-3xl list-none space-y-3 p-0 @md:hidden print:block"
    >
      {items.map((item, index) => {
        const color = infographicStepColor(index, item.color);
        return (
          <li
            key={`${item.label}-${index}`}
            className="break-inside-avoid"
            style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
          >
            <InfographicItemTooltip
              label={item.label}
              desc={item.desc}
              value={item.value}
              time={item.time}
              index={index}
              className="block w-full print:pointer-events-none"
            >
              <div
                className="flex w-full items-stretch gap-3 rounded-2xl border px-3 py-3 text-center shadow-sm print:shadow-none"
                style={{
                  borderColor: color,
                  backgroundColor: infographicSolidWash(color),
                  WebkitPrintColorAdjust: 'exact',
                  printColorAdjust: 'exact',
                }}
              >
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center self-center rounded-full text-xs font-bold text-white"
                  style={{
                    backgroundColor: color,
                    fontFamily: CHART_FONT_FAMILY,
                    WebkitPrintColorAdjust: 'exact',
                    printColorAdjust: 'exact',
                  }}
                >
                  {formatInfographicStepNumber(index)}
                </span>
                <div className="min-w-0 flex-1 space-y-1 self-center px-1">
                  <p
                    className="text-center text-sm font-bold leading-snug text-slate-900"
                    style={{ fontFamily: CHART_FONT_FAMILY }}
                  >
                    {item.label}
                  </p>
                  {item.desc ? (
                    <p
                      className="text-center text-[12px] leading-relaxed text-slate-700"
                      style={{ fontFamily: CHART_FONT_FAMILY }}
                    >
                      {item.desc}
                    </p>
                  ) : null}
                </div>
              </div>
            </InfographicItemTooltip>
          </li>
        );
      })}
    </ol>
  );
}

export function InfographicSequenceRoadmapVerticalPillBadge({
  config,
  className,
}: InfographicSequenceRoadmapVerticalPillBadgeProps) {
  const items = config.sequences;
  const height = START_Y + Math.max(items.length - 1, 0) * STEP_Y + 72;
  const roadPath = useMemo(() => buildRoadPath(items.length), [items.length]);

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} align="center" />

      <TooltipProvider delayDuration={160}>
        {/* Screen roadmap — removed from PDF via print:hidden */}
        <div
          data-infographic-screen
          className="hidden overflow-x-auto @md:block print:hidden"
        >
          <div className="relative mx-auto w-full max-w-4xl">
            <svg
              viewBox={`0 0 ${VIEW_W} ${height}`}
              className="mx-auto h-auto w-full"
              role="img"
              aria-label={config.title || 'Roadmap'}
            >
              <path
                d={roadPath}
                fill="none"
                stroke="#475569"
                strokeWidth={34}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={roadPath}
                fill="none"
                stroke="#fff"
                strokeWidth={3}
                strokeDasharray="10 12"
                strokeLinecap="round"
                opacity={0.9}
              />

              {items.length > 0
                ? (() => {
                    const lastOnLeft = (items.length - 1) % 2 === 0;
                    const y = START_Y + (items.length - 1) * STEP_Y;
                    const tipX = lastOnLeft ? LEFT_X - 66 : RIGHT_X + 66;
                    const baseX = lastOnLeft ? LEFT_X - 34 : RIGHT_X + 34;
                    return (
                      <polygon
                        points={
                          lastOnLeft
                            ? `${tipX},${y} ${baseX},${y - 14} ${baseX},${y + 14}`
                            : `${tipX},${y} ${baseX},${y - 14} ${baseX},${y + 14}`
                        }
                        fill="#64748b"
                      />
                    );
                  })()
                : null}

              {items.map((item, index) => {
                const color = infographicStepColor(index, item.color);
                const onLeft = index % 2 === 0;
                const x = onLeft ? LEFT_X : RIGHT_X;
                const y = START_Y + index * STEP_Y;
                const cardX = onLeft ? CARD_PAD_X : VIEW_W - CARD_PAD_X - CARD_W;
                const cardY = y - CARD_H / 2;
                const connectorX = onLeft ? cardX + CARD_W : cardX;
                const pointerTipX = onLeft ? x - MILESTONE_R - 2 : x + MILESTONE_R + 2;

                return (
                  <g key={`${item.label}-${index}`}>
                    <line
                      x1={connectorX}
                      y1={y}
                      x2={pointerTipX}
                      y2={y}
                      stroke={color}
                      strokeWidth={2}
                      opacity={0.55}
                    />
                    <polygon
                      points={
                        onLeft
                          ? `${pointerTipX},${y} ${pointerTipX - 10},${y - 7} ${pointerTipX - 10},${y + 7}`
                          : `${pointerTipX},${y} ${pointerTipX + 10},${y - 7} ${pointerTipX + 10},${y + 7}`
                      }
                      fill={color}
                    />

                    <circle cx={x} cy={y} r={MILESTONE_R} fill="#fff" stroke="#e2e8f0" strokeWidth={2} />
                    <circle cx={x - 11} cy={y} r={12} fill={color} />
                    <foreignObject x={x - 19} y={y - 8} width={16} height={16}>
                      <div className="flex h-full w-full items-center justify-center">
                        <InfographicIcon
                          icon={item.icon}
                          className="h-3 w-3 text-white"
                          style={{ color: '#fff' }}
                        />
                      </div>
                    </foreignObject>
                    <text
                      x={x + 11}
                      y={y + 1}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#334155"
                      style={{ fontFamily: CHART_FONT_FAMILY, fontSize: 12, fontWeight: 800 }}
                    >
                      {formatInfographicStepNumber(index)}
                    </text>

                    <foreignObject x={cardX} y={cardY} width={CARD_W} height={CARD_H}>
                      <div className="h-full w-full">
                        <RoadmapCard item={item} index={index} color={color} onLeft={onLeft} />
                      </div>
                    </foreignObject>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        <RoadmapPrintList items={items} />
      </TooltipProvider>
    </figure>
  );
}
