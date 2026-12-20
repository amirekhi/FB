'use client';

import { useMemo } from 'react';
import dynamic from 'next/dynamic';
import { Activity, Map as MapIcon, MessageCircle } from 'lucide-react';
import DottedMap from 'dotted-map';
import { type ChartConfig } from '@/components/ui/chart';
import { cn } from '@/lib/utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';

const Features9MonitoringChart = dynamic(
  () =>
    import('./features-9-monitoring-chart').then((m) => ({
      default: m.Features9MonitoringChart,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="aspect-auto h-56 w-full animate-pulse bg-muted/40 @sm:h-64 @md:h-72" />
    ),
  },
);

export type Features9SupportMessage = {
  role: 'user' | 'agent';
  text: string;
  time?: string;
};

export type Features9ChartPoint = {
  month: string;
  desktop: number;
  mobile: number;
};

export type Features9Props = {
  className?: string;
  trackingLabel?: string;
  trackingTitle?: string;
  trackingIcon?: string;
  locationBadge?: string;
  /** Short initials in the circular avatar (reference uses "CD"). */
  locationAvatar?: string;
  /** Optional emoji/flag; prefer `locationAvatar` when emoji fonts are unreliable. */
  locationFlag?: string;
  supportLabel?: string;
  supportTitle?: string;
  supportIcon?: string;
  supportMessages?: Features9SupportMessage[];
  agentBubbleColor?: string;
  uptime?: string;
  activityLabel?: string;
  activityTitle?: string;
  activityMuted?: string;
  activityIcon?: string;
  chartData?: Features9ChartPoint[];
  chartDesktopLabel?: string;
  chartMobileLabel?: string;
  chartDesktopColor?: string;
  chartMobileColor?: string;
};

const DEFAULT_SUPPORT: Features9SupportMessage[] = [
  {
    role: 'user',
    text: "Hey, I'm having trouble with my account.",
    time: 'Sat 22 Feb',
  },
  {
    role: 'agent',
    text: "We've reset your session and sent a secure link to your email. Reply here if anything still looks off.",
    time: 'Now',
  },
];

const DEFAULT_CHART: Features9ChartPoint[] = [
  { month: 'May', desktop: 56, mobile: 224 },
  { month: 'June', desktop: 56, mobile: 224 },
  { month: 'January', desktop: 126, mobile: 252 },
  { month: 'February', desktop: 205, mobile: 410 },
  { month: 'March', desktop: 200, mobile: 126 },
  { month: 'April', desktop: 400, mobile: 800 },
];

const FALLBACK_ICONS = {
  map: MapIcon,
  messagecircle: MessageCircle,
  'message-circle': MessageCircle,
  activity: Activity,
} as const;

function FeatureIcon({ name, fallback: Fallback }: { name?: string; fallback: typeof MapIcon }) {
  const key = (name ?? '').trim().toLowerCase().replace(/_/g, '-');
  const Static =
    FALLBACK_ICONS[key as keyof typeof FALLBACK_ICONS] ??
    FALLBACK_ICONS[key.replace(/-/g, '') as keyof typeof FALLBACK_ICONS];
  if (Static) {
    return <Static className="size-4 shrink-0 stroke-[1.75]" />;
  }
  if (name?.trim()) {
    return <IconRenderer iconName={name} className="size-4 shrink-0" />;
  }
  return <Fallback className="size-4 shrink-0 stroke-[1.75]" />;
}

function looksLikeEmoji(value: string): boolean {
  // Flags / emoji often misrender as letter pairs (e.g. 🇨🇩 → "CD") without color emoji fonts.
  return /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(value);
}

function LocationChip({
  badge,
  avatar,
  flag,
}: {
  badge: string;
  avatar?: string;
  flag?: string;
}) {
  const initials = (avatar ?? '').trim().slice(0, 2).toUpperCase() || 'CD';
  const showEmoji = Boolean(flag && looksLikeEmoji(flag));

  return (
    <div className="relative mx-auto w-fit">
      <div className="relative z-[1] flex max-w-[min(100%,22rem)] items-center gap-2.5 rounded-lg border border-zinc-200/90 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.35)] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">
        {showEmoji ? (
          <span className="text-base leading-none" aria-hidden>
            {flag}
          </span>
        ) : (
          <span
            className="flex size-6 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-[10px] font-semibold tracking-wide text-zinc-700 ring-1 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:ring-zinc-600"
            aria-hidden
          >
            {initials}
          </span>
        )}
        <span className="truncate">{badge}</span>
      </div>
      <div
        className="absolute inset-x-2 top-1.5 -bottom-2 -z-0 rounded-lg border border-zinc-200/70 bg-white dark:border-zinc-700 dark:bg-zinc-900"
        aria-hidden
      />
    </div>
  );
}

export function Features9({
  className,
  trackingLabel = 'Real time location tracking',
  trackingTitle = 'Advanced tracking system, Instantly locate all your assets.',
  trackingIcon,
  locationBadge = 'Last connection from DR Congo',
  locationAvatar = 'CD',
  locationFlag,
  supportLabel = 'Email and web support',
  supportTitle = 'Reach out via email or web for any assistance you need.',
  supportIcon,
  supportMessages = DEFAULT_SUPPORT,
  agentBubbleColor = '#2563eb',
  uptime = '99.99% Uptime',
  activityLabel = 'Activity feed',
  activityTitle = "Monitor your application's activity in real-time.",
  activityMuted = 'Instantly identify and resolve issues.',
  activityIcon,
  chartData = DEFAULT_CHART,
  chartDesktopLabel = 'Desktop',
  chartMobileLabel = 'Mobile',
  chartDesktopColor = '#2563eb',
  chartMobileColor = '#60a5fa',
}: Features9Props) {
  const chartConfig = useMemo(
    () =>
      ({
        desktop: { label: chartDesktopLabel, color: chartDesktopColor },
        mobile: { label: chartMobileLabel, color: chartMobileColor },
      }) satisfies ChartConfig,
    [chartDesktopColor, chartDesktopLabel, chartMobileColor, chartMobileLabel],
  );

  return (
    <section className={cn('@container w-full min-w-0', className)}>
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 @md:grid-cols-2">
        {/* Tracking */}
        <div className="flex min-h-0 flex-col">
          <div className="space-y-8 px-6 pt-8 @sm:space-y-10 @sm:px-10 @sm:pt-12 @lg:px-12">
            <span className="flex items-center gap-2 text-[13px] text-zinc-500 dark:text-zinc-400">
              <FeatureIcon name={trackingIcon} fallback={MapIcon} />
              {trackingLabel}
            </span>
            <p className="text-balance text-[1.35rem] font-semibold leading-[1.25] tracking-tight text-zinc-950 @sm:text-2xl dark:text-zinc-50">
              {trackingTitle}
            </p>
          </div>

          <div aria-hidden className="relative mt-8 min-h-[12.5rem] flex-1 @sm:mt-10 @sm:min-h-[14rem]">
            <div className="pointer-events-none absolute inset-x-0 top-[42%] z-10 flex -translate-y-1/2 justify-center px-5">
              <LocationChip badge={locationBadge} avatar={locationAvatar} flag={locationFlag} />
            </div>
            <div className="absolute inset-0 overflow-hidden">
              <div className="absolute inset-x-0 top-0 z-[1] h-10 bg-gradient-to-b from-white to-transparent dark:from-zinc-950" />
              <div className="absolute inset-x-0 bottom-0 z-[1] h-14 bg-gradient-to-t from-white to-transparent dark:from-zinc-950" />
              <div className="absolute inset-y-0 left-0 z-[1] w-8 bg-gradient-to-r from-white to-transparent dark:from-zinc-950" />
              <div className="absolute inset-y-0 right-0 z-[1] w-8 bg-gradient-to-l from-white to-transparent dark:from-zinc-950" />
              <Features9Map />
            </div>
          </div>
        </div>

        {/* Support */}
        <div className="flex min-h-0 flex-col border-t border-zinc-200 bg-zinc-50/80 @md:border-t-0 @md:border-l dark:border-zinc-800 dark:bg-zinc-900/40">
          <div className="space-y-8 px-6 pt-8 @sm:space-y-10 @sm:px-10 @sm:pt-12 @lg:px-12">
            <span className="flex items-center gap-2 text-[13px] text-zinc-500 dark:text-zinc-400">
              <FeatureIcon name={supportIcon} fallback={MessageCircle} />
              {supportLabel}
            </span>
            <p className="text-balance text-[1.35rem] font-semibold leading-[1.25] tracking-tight text-zinc-950 @sm:text-2xl dark:text-zinc-50">
              {supportTitle}
            </p>
          </div>

          <div
            aria-hidden
            className="mt-8 flex flex-1 flex-col justify-end gap-7 px-6 pb-8 @sm:mt-10 @sm:gap-8 @sm:px-10 @sm:pb-12 @lg:px-12"
          >
            {supportMessages.map((message, index) =>
              message.role === 'user' ? (
                <div key={`msg-${index}`} className="max-w-[72%]">
                  <div className="flex items-center gap-2">
                    <span className="size-2 shrink-0 rounded-full bg-zinc-900 dark:bg-zinc-100" />
                    {message.time ? (
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">{message.time}</span>
                    ) : null}
                  </div>
                  <div className="mt-2 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-[13px] leading-relaxed text-zinc-800 shadow-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100">
                    {message.text}
                  </div>
                </div>
              ) : (
                <div key={`msg-${index}`} className="ml-auto max-w-[78%]">
                  <div
                    className="rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed text-white shadow-sm"
                    style={{ backgroundColor: agentBubbleColor }}
                  >
                    {message.text}
                  </div>
                  {message.time ? (
                    <span className="mt-1.5 block text-right text-xs text-zinc-500 dark:text-zinc-400">
                      {message.time}
                    </span>
                  ) : null}
                </div>
              ),
            )}
          </div>
        </div>

        {/* Uptime */}
        <div className="col-span-full border-y border-zinc-200 bg-white px-6 py-12 @sm:px-12 @sm:py-16 dark:border-zinc-800 dark:bg-zinc-950">
          <p className="text-center text-[clamp(2.25rem,7vw,4.75rem)] font-semibold leading-none tracking-tight text-zinc-950 dark:text-zinc-50">
            {uptime}
          </p>
        </div>

        {/* Activity chart */}
        <div className="relative col-span-full min-h-[18rem] bg-white dark:bg-zinc-950 @md:min-h-[22rem]">
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 max-w-xl px-6 pt-8 @sm:px-10 @sm:pt-10 @lg:px-12 @lg:pt-12">
            <span className="flex items-center gap-2 text-[13px] text-zinc-500 dark:text-zinc-400">
              <FeatureIcon name={activityIcon} fallback={Activity} />
              {activityLabel}
            </span>
            <p className="mt-6 text-balance text-[1.35rem] font-semibold leading-[1.25] tracking-tight text-zinc-950 @sm:text-2xl dark:text-zinc-50">
              {activityTitle}{' '}
              {activityMuted ? (
                <span className="font-semibold text-zinc-400 dark:text-zinc-500">{activityMuted}</span>
              ) : null}
            </p>
          </div>
          <div className="pt-32 @sm:pt-36">
            <Features9MonitoringChart data={chartData} config={chartConfig} />
          </div>
        </div>
      </div>
    </section>
  );
}

const mapSingleton = new DottedMap({ height: 55, grid: 'diagonal' });
const mapPoints = mapSingleton.getPoints();

function Features9Map() {
  return (
    <svg
      viewBox="0 0 120 60"
      className="h-full w-full min-h-[12.5rem] text-zinc-300 dark:text-zinc-600 @sm:min-h-[14rem]"
      preserveAspectRatio="xMidYMid meet"
    >
      {mapPoints.map((point, index) => (
        <circle key={index} cx={point.x} cy={point.y} r={0.18} fill="currentColor" />
      ))}
    </svg>
  );
}

Features9.displayName = 'Features9';
