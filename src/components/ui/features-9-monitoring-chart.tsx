'use client';

import { useId } from 'react';
import { Area, AreaChart, CartesianGrid } from 'recharts';
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import type { Features9ChartPoint } from './features-9';

export function Features9MonitoringChart({
  data,
  config,
}: {
  data: Features9ChartPoint[];
  config: ChartConfig;
}) {
  const uid = useId().replace(/:/g, '');
  const fillDesktop = `features9FillDesktop-${uid}`;
  const fillMobile = `features9FillMobile-${uid}`;

  return (
    <ChartContainer className="aspect-auto h-56 w-full @sm:h-64 @md:h-72" config={config}>
      <AreaChart accessibilityLayer data={data} margin={{ left: 0, right: 0, top: 8, bottom: 0 }}>
        <defs>
          <linearGradient id={fillDesktop} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-desktop)" stopOpacity={0.8} />
            <stop offset="55%" stopColor="var(--color-desktop)" stopOpacity={0.1} />
          </linearGradient>
          <linearGradient id={fillMobile} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-mobile)" stopOpacity={0.8} />
            <stop offset="55%" stopColor="var(--color-mobile)" stopOpacity={0.1} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="3 3" className="stroke-border/40" />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <Area
          strokeWidth={2}
          dataKey="mobile"
          type="stepBefore"
          fill={`url(#${fillMobile})`}
          fillOpacity={0.15}
          stroke="var(--color-mobile)"
          stackId="a"
        />
        <Area
          strokeWidth={2}
          dataKey="desktop"
          type="stepBefore"
          fill={`url(#${fillDesktop})`}
          fillOpacity={0.15}
          stroke="var(--color-desktop)"
          stackId="a"
        />
      </AreaChart>
    </ChartContainer>
  );
}