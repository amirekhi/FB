'use client';
import {
  resolveInfographicDir,
  resolveInfographicTextDir,
} from './infographic-dir.util';
import { INFOGRAPHIC_ROOT_CLASS } from './container.util';

import React, { useMemo } from 'react';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from './InfographicChartHeader';
import { InfographicItemTooltip } from './InfographicItemTooltip';
import { INFOGRAPHIC_STEP_PALETTE, infographicStepColor } from './palette';
import type { InfographicHierarchyNode } from './types';

export type InfographicMindmapVariant = 'circle-progress' | 'rounded-rect';

type InfographicMindmapBranchProps = {
  title?: string;
  desc?: string;
  root: InfographicHierarchyNode;
  variant: InfographicMindmapVariant;
  componentType: string;
  className?: string;
};

type LaidOutNode = {
  id: string;
  node: InfographicHierarchyNode;
  x: number;
  y: number;
  color: string;
  depth: number;
  side: 'root' | 'left' | 'right';
};

function layoutMindmap(root: InfographicHierarchyNode): {
  nodes: LaidOutNode[];
  edges: Array<{ from: string; to: string; color: string }>;
  width: number;
  height: number;
} {
  const width = 960;
  const branches = root.children.slice(0, 2);
  const spread = 132;
  const maxLeaves = Math.max(
    1,
    ...branches.map((branch) => Math.min(branch.children.length, 4)),
  );
  // Grow canvas with leaf count so labels under circle nodes are not clipped.
  const height = Math.max(440, (maxLeaves - 1) * spread + 240);
  const cy = height / 2;
  const nodes: LaidOutNode[] = [];
  const edges: Array<{ from: string; to: string; color: string }> = [];

  const rootId = 'n-root';
  const rootColor = root.color?.trim() || INFOGRAPHIC_STEP_PALETTE[0]!;
  nodes.push({
    id: rootId,
    node: root,
    x: width / 2,
    y: cy,
    color: rootColor,
    depth: 0,
    side: 'root',
  });

  branches.forEach((branch, branchIndex) => {
    const side: 'left' | 'right' = branchIndex === 0 ? 'left' : 'right';
    const color =
      branch.color?.trim() ||
      (side === 'left' ? INFOGRAPHIC_STEP_PALETTE[1]! : INFOGRAPHIC_STEP_PALETTE[2]!);
    const branchId = `n-b-${branchIndex}`;
    const bx = side === 'left' ? width * 0.32 : width * 0.68;
    nodes.push({
      id: branchId,
      node: branch,
      x: bx,
      y: cy,
      color,
      depth: 1,
      side,
    });
    edges.push({ from: rootId, to: branchId, color });

    const leaves = branch.children.slice(0, 4);
    const leafCount = Math.max(leaves.length, 1);
    leaves.forEach((leaf, leafIndex) => {
      const leafId = `n-l-${branchIndex}-${leafIndex}`;
      const start = cy - ((leafCount - 1) * spread) / 2;
      const ly = start + leafIndex * spread;
      const lx = side === 'left' ? width * 0.12 : width * 0.88;
      const leafColor = leaf.color?.trim() || color;
      nodes.push({
        id: leafId,
        node: leaf,
        x: lx,
        y: ly,
        color: leafColor,
        depth: 2,
        side,
      });
      edges.push({ from: branchId, to: leafId, color: leafColor });
    });
  });

  return { nodes, edges, width, height };
}

function curvePath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): string {
  const mx = (x1 + x2) / 2;
  return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
}

/** Opaque pastel fill so connector lines cannot show through pills. */
function solidWash(hex: string): string {
  const raw = hex.replace('#', '');
  const full =
    raw.length === 3
      ? raw
          .split('')
          .map((c) => c + c)
          .join('')
      : raw;
  if (full.length !== 6) return '#F1F5F9';
  const n = Number.parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const mix = (c: number) => Math.round(255 * 0.88 + c * 0.12);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

function nodeHalfExtent(
  depth: number,
  variant: InfographicMindmapVariant,
  axis: 'x' | 'y',
): number {
  if (variant === 'rounded-rect') {
    const w = depth === 0 ? 150 : depth === 1 ? 170 : 150;
    const h = depth === 0 ? 44 : 40;
    return (axis === 'x' ? w : h) / 2;
  }
  const size = depth === 0 ? 88 : depth === 1 ? 76 : 64;
  return size / 2;
}

function CircleProgressNode({
  label,
  desc,
  value,
  index,
  color,
  x,
  y,
  size,
}: {
  label: string;
  desc?: string;
  value?: number;
  index?: number;
  color: string;
  x: number;
  y: number;
  size: number;
}) {
  const r = size / 2 - 6;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value ?? 0));
  const dash = (pct / 100) * c;

  return (
    <g transform={`translate(${x}, ${y})`}>
      <circle r={size / 2} fill="#fff" className="dark:fill-slate-950" />
      <circle
        r={r}
        fill="none"
        stroke="currentColor"
        className="text-slate-200 dark:text-slate-700"
        strokeWidth={7}
      />
      <circle
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={7}
        strokeLinecap="round"
        strokeDasharray={`${dash} ${c}`}
        transform="rotate(-90)"
      />
      <text
        textAnchor="middle"
        dominantBaseline="middle"
        className="fill-slate-900 dark:fill-slate-50"
        style={{ fontFamily: CHART_FONT_FAMILY, fontSize: size > 70 ? 16 : 13, fontWeight: 700 }}
      >
        {value != null ? `${value}%` : '—'}
      </text>
      <foreignObject x={-size / 2 - 12} y={-size / 2} width={size + 24} height={size + 72}>
        <div className="h-full w-full">
          <InfographicItemTooltip
            label={label}
            desc={desc}
            value={value}
            index={index}
            className="block h-full w-full"
          >
            <button
              type="button"
              className="flex h-full w-full flex-col items-center justify-start gap-1 bg-transparent pt-1 outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 rounded-full"
              aria-label={desc ? `${label}. ${desc}` : label}
            >
              <span className="h-0 w-full flex-1" aria-hidden />
              <span
                className="line-clamp-2 px-0.5 text-center text-[11px] font-medium leading-snug text-slate-700 dark:text-slate-200 @sm:text-xs"
                style={{ fontFamily: CHART_FONT_FAMILY }}
              >
                {label}
              </span>
            </button>
          </InfographicItemTooltip>
        </div>
      </foreignObject>
    </g>
  );
}

function RoundedRectNode({
  label,
  desc,
  value,
  index,
  color,
  x,
  y,
  width,
  height,
}: {
  label: string;
  desc?: string;
  value?: number;
  index?: number;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect
        x={-width / 2}
        y={-height / 2}
        width={width}
        height={height}
        rx={height / 2}
        fill={solidWash(color)}
        stroke={color}
        strokeWidth={1.75}
      />
      <foreignObject x={-width / 2} y={-height / 2} width={width} height={height}>
        <div className="h-full w-full">
          <InfographicItemTooltip
            label={label}
            desc={desc}
            value={value}
            index={index}
            className="block h-full w-full"
          >
            <button
              type="button"
              className="flex h-full w-full items-center justify-center rounded-full px-2 text-center text-[11px] font-semibold leading-snug text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 dark:text-slate-100 @sm:text-xs"
              style={{ fontFamily: CHART_FONT_FAMILY }}
            >
              <span className="line-clamp-2">{label}</span>
            </button>
          </InfographicItemTooltip>
        </div>
      </foreignObject>
    </g>
  );
}

function hexWash(hex: string): string {
  const raw = hex.replace('#', '');
  const full =
    raw.length === 3
      ? raw
          .split('')
          .map((c) => c + c)
          .join('')
      : raw;
  if (full.length !== 6) return 'rgba(148,163,184,0.12)';
  const n = Number.parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, 0.16)`;
}

export function InfographicMindmapBranch({
  title,
  desc,
  root,
  variant,
  componentType,
  className,
}: InfographicMindmapBranchProps) {
  const layout = useMemo(() => layoutMindmap(root), [root]);
  const dir = resolveInfographicDir({
    componentType,
    title,
    desc,
    root,
  });

  return (
    <figure
      className={cn(INFOGRAPHIC_ROOT_CLASS, className)}
      dir={dir}
      data-infographic={componentType}
      data-infographic-dir={dir}
    >
      <InfographicChartHeader title={title} desc={desc} />

      {/* Mindmap coordinates are authored LTR — keep SVG geometry stable. */}
      <div className="hidden w-full min-w-0 overflow-x-auto @sm:block" dir="ltr">
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="mx-auto h-auto w-full max-w-5xl"
          role="img"
          aria-label={title || root.label}
        >
          {/* Edges first (behind), clipped to node boundaries */}
          <g aria-hidden>
            {layout.edges.map((edge) => {
              const from = layout.nodes.find((n) => n.id === edge.from);
              const to = layout.nodes.find((n) => n.id === edge.to);
              if (!from || !to) return null;
              const fromHalf = nodeHalfExtent(from.depth, variant, 'x');
              const toHalf = nodeHalfExtent(to.depth, variant, 'x');
              const goingRight = to.x >= from.x;
              const x1 = from.x + (goingRight ? fromHalf : -fromHalf);
              const x2 = to.x + (goingRight ? -toHalf : toHalf);
              return (
                <path
                  key={`${edge.from}-${edge.to}`}
                  d={curvePath(x1, from.y, x2, to.y)}
                  fill="none"
                  stroke={edge.color}
                  strokeWidth={1.75}
                  opacity={0.85}
                />
              );
            })}
          </g>

          {/* Nodes drawn after edges so pills cover any overlap */}
          {layout.nodes.map((n, nodeIndex) => {
            if (variant === 'circle-progress') {
              const size = n.depth === 0 ? 88 : n.depth === 1 ? 76 : 64;
              return (
                <CircleProgressNode
                  key={n.id}
                  label={n.node.label}
                  desc={n.node.desc}
                  value={n.node.value}
                  index={nodeIndex}
                  color={n.color}
                  x={n.x}
                  y={n.y}
                  size={size}
                />
              );
            }
            const w = n.depth === 0 ? 168 : n.depth === 1 ? 188 : 168;
            const h = n.depth === 0 ? 56 : 52;
            return (
              <RoundedRectNode
                key={n.id}
                label={n.node.label}
                desc={n.node.desc}
                value={n.node.value}
                index={nodeIndex}
                color={n.color}
                x={n.x}
                y={n.y}
                width={w}
                height={h}
              />
            );
          })}
        </svg>
      </div>

      {/* Mobile stacked fallback */}
      <div className="mt-4 space-y-3 @sm:hidden">
        <MindmapStackCard
          node={root}
          color={infographicStepColor(0, root.color)}
          depth={0}
          variant={variant}
          index={0}
        />
        {root.children.map((child, i) => (
          <div key={`${child.label}-${i}`} className="space-y-2 ps-3">
            <MindmapStackCard
              node={child}
              color={infographicStepColor(i + 1, child.color)}
              depth={1}
              variant={variant}
              index={i + 1}
            />
            {child.children.map((leaf, j) => (
              <MindmapStackCard
                key={`${leaf.label}-${j}`}
                node={leaf}
                color={infographicStepColor(i + 1, leaf.color)}
                depth={2}
                variant={variant}
                index={i + 1 + j + 1}
              />
            ))}
          </div>
        ))}
      </div>
    </figure>
  );
}

function MindmapStackCard({
  node,
  color,
  depth,
  variant,
  index,
}: {
  node: InfographicHierarchyNode;
  color: string;
  depth: number;
  variant: InfographicMindmapVariant;
  index?: number;
}) {
  return (
    <InfographicItemTooltip
      label={node.label}
      desc={node.desc}
      value={node.value}
      index={index}
      className="block w-full"
    >
      <button
        type="button"
        dir={resolveInfographicTextDir(node.label, node.desc)}
        className={cn(
          'w-full rounded-xl border px-3 py-2 text-start outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60',
          depth === 0 && 'border-2',
        )}
        style={{
          borderColor: color,
          backgroundColor: hexWash(color),
          marginInlineStart: depth * 12,
        }}
      >
        <p
          className="text-sm font-semibold text-slate-800 dark:text-slate-100"
          style={{ fontFamily: CHART_FONT_FAMILY }}
        >
          {node.label}
          {variant === 'circle-progress' && node.value != null ? (
            <span className="ms-2 tabular-nums text-slate-500">{node.value}%</span>
          ) : null}
        </p>
      </button>
    </InfographicItemTooltip>
  );
}
