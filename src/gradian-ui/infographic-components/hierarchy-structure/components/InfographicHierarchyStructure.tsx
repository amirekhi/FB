'use client';

import React from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import {
  infographicFigureProps,
  resolveInfographicTextDir,
} from '../../shared/infographic-dir.util';
import { infographicSolidWash } from '../../shared/color-wash.util';
import { infographicStepColor } from '../../shared/palette';
import type { InfographicHierarchyNode } from '../../shared/types';
import type { InfographicHierarchyStructureProps } from '../types';

function hasNestedGroups(node: InfographicHierarchyNode): boolean {
  return node.children.some((child) => child.children.length > 0);
}

function FeaturePill({
  label,
  desc,
  color,
  index,
}: {
  label: string;
  desc?: string;
  color: string;
  index?: number;
}) {
  return (
    <InfographicItemTooltip
      label={label}
      desc={desc}
      index={index}
      className="inline-flex min-w-[4.5rem] flex-1"
    >
      <button
        type="button"
        dir={resolveInfographicTextDir(label)}
        className="inline-flex min-h-9 w-full flex-1 items-center justify-center rounded-lg border bg-white px-2.5 py-1.5 text-center text-[11px] font-medium leading-snug text-slate-700 shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 dark:bg-slate-950 dark:text-slate-200"
        style={{
          borderColor: `${color}55`,
          fontFamily: CHART_FONT_FAMILY,
        }}
        aria-label={label}
      >
        <span className="line-clamp-2 break-words">{label}</span>
      </button>
    </InfographicItemTooltip>
  );
}

function ModuleGroup({
  node,
  color,
}: {
  node: InfographicHierarchyNode;
  color: string;
}) {
  return (
    <div
      className="@container min-w-0 rounded-xl border p-3"
      style={{
        borderColor: `${color}40`,
        backgroundColor: infographicSolidWash(color, 0.88),
      }}
    >
      <InfographicItemTooltip
        label={node.label}
        desc={node.desc}
        value={node.value}
        className="mb-2.5 block w-full"
      >
        <button
          type="button"
          dir={resolveInfographicTextDir(node.label)}
          className="w-full text-center text-sm font-bold text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 dark:text-slate-50"
          style={{ fontFamily: CHART_FONT_FAMILY }}
          aria-label={node.label}
        >
          {node.label}
        </button>
      </InfographicItemTooltip>
      {/* Features wrap by module width — not a fixed 2×3 */}
      <div className="flex flex-wrap gap-2">
        {node.children.map((feat, i) => (
          <FeaturePill
            key={`${feat.label}-${i}`}
            label={feat.label}
            desc={feat.desc}
            color={color}
            index={i}
          />
        ))}
      </div>
    </div>
  );
}

export function InfographicHierarchyStructure({
  config,
  className,
}: InfographicHierarchyStructureProps) {
  const layers = config.root.children.length ? config.root.children : [config.root];

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      <div className="mx-auto flex max-w-5xl flex-col gap-3">
        {layers.map((layer, index) => {
          const color = layer.color?.trim() || infographicStepColor(index);
          const grouped = hasNestedGroups(layer);
          return (
            <div
              key={`${layer.label}-${index}`}
              className="@container grid grid-cols-1 gap-2 @md:grid-cols-[minmax(7rem,9.5rem)_minmax(0,1fr)] @md:gap-3"
            >
              <InfographicItemTooltip
                label={layer.label}
                desc={layer.desc}
                value={layer.value}
                index={index}
                className="block min-w-0"
              >
                <button
                  type="button"
                  dir={resolveInfographicTextDir(layer.label)}
                  className="flex w-full items-center justify-center rounded-xl px-3 py-3 text-center outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 @md:py-4"
                  style={{ backgroundColor: infographicSolidWash(color, 0.72) }}
                  aria-label={layer.label}
                >
                  <p
                    className="text-sm font-bold leading-snug text-slate-900 dark:text-slate-50"
                    style={{ fontFamily: CHART_FONT_FAMILY }}
                  >
                    {layer.label}
                  </p>
                </button>
              </InfographicItemTooltip>

              <div
                className="@container rounded-xl border p-3 @md:p-4"
                style={{
                  borderColor: `${color}55`,
                  backgroundColor: infographicSolidWash(color, 0.9),
                }}
              >
                {grouped ? (
                  // Modules auto-fit: 1 → 2 → 3+ based on content area width
                  <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(11rem,1fr))]">
                    {layer.children.map((mod, mi) => (
                      <ModuleGroup
                        key={`${mod.label}-${mi}`}
                        node={mod}
                        color={color}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {layer.children.map((item, ii) => (
                      <FeaturePill
                        key={`${item.label}-${ii}`}
                        label={item.label}
                        color={color}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      </TooltipProvider>
    </figure>
  );
}
