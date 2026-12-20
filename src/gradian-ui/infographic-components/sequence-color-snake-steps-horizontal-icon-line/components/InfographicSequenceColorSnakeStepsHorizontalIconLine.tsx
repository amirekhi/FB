'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { InfographicIcon } from '../../shared/InfographicIcon';
import { infographicFigureProps } from '../../shared/infographic-dir.util';
import { infographicSolidWash } from '../../shared/color-wash.util';
import { infographicStepColor } from '../../shared/palette';
import type { InfographicSequenceColorSnakeStepsHorizontalIconLineProps } from '../types';

type SeqItem =
  InfographicSequenceColorSnakeStepsHorizontalIconLineProps['config']['sequences'][number];

type SnakeCell = {
  item: SeqItem;
  color: string;
  index: number;
  row: number;
  col: number;
  ltr: boolean;
};

/** Pick columns from container width — snake winds across as many as fit. */
function colsForWidth(width: number, itemCount: number): number {
  if (itemCount <= 1) return 1;
  let cols = 1;
  if (width >= 860) cols = 4;
  else if (width >= 640) cols = 3;
  else if (width >= 420) cols = 2;
  else cols = 1;
  return Math.min(cols, itemCount);
}

function buildSnakeCells(
  items: SeqItem[],
  colors: string[],
  cols: number,
): SnakeCell[] {
  return items.map((item, index) => {
    const row = Math.floor(index / cols);
    const indexInRow = index % cols;
    const ltr = row % 2 === 0;
    // Even rows L→R; odd rows R→L so the path U-turns at the edge
    const col = ltr ? indexInRow : cols - 1 - indexInRow;
    return {
      item,
      color: colors[index]!,
      index,
      row,
      col,
      ltr,
    };
  });
}

function buildSnakePath(cells: SnakeCell[], cols: number, rows: number): {
  d: string;
  vbW: number;
  vbH: number;
} {
  const vbW = 1000;
  const rowH = 210;
  const vbH = Math.max(rows, 1) * rowH;
  const cellW = vbW / Math.max(cols, 1);
  // Icons sit under the step cards — bias the path toward the lower band of each row.
  const nodeY = (row: number) => row * rowH + rowH * 0.78;
  const nodeX = (col: number) => col * cellW + cellW / 2;

  if (!cells.length) return { d: '', vbW, vbH };

  const pts = cells.map((c) => ({
    x: nodeX(c.col),
    y: nodeY(c.row),
    row: c.row,
    col: c.col,
  }));
  let d = `M ${pts[0]!.x} ${pts[0]!.y}`;

  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1]!;
    const cur = pts[i]!;
    if (prev.row === cur.row) {
      d += ` L ${cur.x} ${cur.y}`;
    } else {
      // U-turn between rows: bulge outward (right edge CW, left edge CCW)
      const turnX = prev.x;
      const goingDown = cur.y > prev.y;
      const onRight = prev.col >= cols - 1 || prev.x >= vbW / 2;
      const r = Math.min(40, Math.abs(cur.y - prev.y) / 2.2);
      // SVG sweep: 1 = clockwise (bulges right when going down), 0 = CCW (bulges left)
      const sweep = goingDown ? (onRight ? 1 : 0) : onRight ? 0 : 1;
      const yEnter = prev.y + (goingDown ? r : -r);
      const yExit = cur.y - (goingDown ? r : -r);

      d += ` L ${turnX} ${yEnter}`;
      d += ` A ${r} ${r} 0 0 ${sweep} ${turnX} ${yExit}`;
      d += ` L ${cur.x} ${cur.y}`;
    }
  }

  return { d, vbW, vbH };
}

export function InfographicSequenceColorSnakeStepsHorizontalIconLine({
  config,
  className,
}: InfographicSequenceColorSnakeStepsHorizontalIconLineProps) {
  const items = config.sequences;
  const gradId = useId().replace(/:/g, '');
  const shellRef = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(() => Math.min(3, Math.max(items.length, 1)));

  const colors = useMemo(
    () => items.map((item, i) => infographicStepColor(i, item.color)),
    [items],
  );

  useEffect(() => {
    const el = shellRef.current;
    if (!el) return;

    const apply = (width: number) => {
      setCols(colsForWidth(width, items.length));
    };

    apply(el.clientWidth);
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? el.clientWidth;
      apply(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [items.length]);

  const cells = useMemo(
    () => buildSnakeCells(items, colors, cols),
    [items, colors, cols],
  );

  const rows = Math.max(1, Math.ceil(items.length / cols));
  const path = useMemo(
    () => buildSnakePath(cells, cols, rows),
    [cells, cols, rows],
  );

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      <div ref={shellRef} className="relative mx-auto w-full max-w-5xl">
        {/* Snake track behind the grid */}
        <svg
          viewBox={`0 0 ${path.vbW} ${path.vbH}`}
          className="pointer-events-none absolute inset-0 h-full w-full"
          preserveAspectRatio="none"
          aria-hidden
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              {colors.map((c, i) => (
                <stop
                  key={i}
                  offset={`${(i / Math.max(colors.length - 1, 1)) * 100}%`}
                  stopColor={c}
                />
              ))}
            </linearGradient>
          </defs>
          <path
            d={path.d}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth={cols === 1 ? 14 : 16}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        <div
          className="relative grid gap-x-3 gap-y-6"
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          }}
        >
          {cells.map((cell) => (
            <div
              key={`${cell.item.label}-${cell.index}`}
              className="flex min-w-0 flex-col items-center gap-3"
              style={{
                gridColumn: cell.col + 1,
                gridRow: cell.row + 1,
              }}
            >
              <StepCard item={cell.item} color={cell.color} index={cell.index} />
              <div className="flex flex-col items-center gap-1">
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-full text-white shadow-md ring-[3px] ring-white dark:ring-slate-950"
                  style={{ backgroundColor: cell.color }}
                >
                  <InfographicIcon
                    icon={cell.item.icon}
                    className="h-5 w-5"
                    style={{ color: '#fff' }}
                  />
                </span>
                {cell.item.time ? (
                  <span
                    className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold tabular-nums text-slate-700 shadow-sm dark:bg-slate-900 dark:text-slate-200"
                    style={{ fontFamily: CHART_FONT_FAMILY }}
                  >
                    {cell.item.time}
                  </span>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </div>
      </TooltipProvider>
    </figure>
  );
}

function StepCard({
  item,
  color,
  index,
}: {
  item: SeqItem;
  color: string;
  index: number;
}) {
  return (
    <InfographicItemTooltip
      label={item.label}
      desc={item.desc}
      value={item.value}
      time={item.time}
      index={index}
      className="block w-full max-w-[14rem]"
    >
      <button
        type="button"
        className="w-full rounded-2xl border px-3 py-2.5 text-center shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60"
        style={{
          borderColor: `${color}44`,
          backgroundColor: infographicSolidWash(color, 0.9),
          fontFamily: CHART_FONT_FAMILY,
        }}
        aria-label={item.desc ? `${item.label}. ${item.desc}` : item.label}
      >
        <p className="text-xs font-bold leading-snug text-slate-900 dark:text-slate-50 @md:text-sm">
          {item.label}
        </p>
        {item.desc ? (
          <p className="mt-1 line-clamp-3 text-[10px] leading-snug text-slate-600 dark:text-slate-400 @md:text-[11px]">
            {item.desc}
          </p>
        ) : null}
      </button>
    </InfographicItemTooltip>
  );
}
