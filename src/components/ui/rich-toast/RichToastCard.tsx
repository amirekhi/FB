"use client"

import type { ReactNode } from "react"
import { Armchair } from "lucide-react"
import { ProgressPathChart } from "./ProgressPathChart"
import type { RichToastCardData } from "./types"

export interface RichToastCardProps extends RichToastCardData {
  className?: string
}

/**
 * Dark journey / booking-style card used as Sileo `description` JSX
 * (matches the United flight demo shape: brand, route+chart, status, badge).
 */
export function RichToastCard({
  brand = "Gradian",
  brandLogoUrl,
  reference,
  route,
  statusLabel,
  secondaryRefLabel = "REF",
  secondaryRefValue,
  badge,
  body,
  accentColor = "#4ade80",
  className,
}: RichToastCardProps) {
  const showRoute = Boolean(route?.from && route?.to)

  return (
    <div
      className={
        className ??
        "flex w-full min-w-[260px] flex-col gap-3 text-left text-white"
      }
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {brandLogoUrl ? (
             
            <img
              src={brandLogoUrl}
              alt=""
              className="h-5 w-5 shrink-0 rounded-sm object-contain"
            />
          ) : (
            <span
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm text-[10px] font-bold"
              style={{ backgroundColor: accentColor, color: "#0a0a0a" }}
              aria-hidden
            >
              {(brand || "G").slice(0, 1).toUpperCase()}
            </span>
          )}
          <span className="truncate text-sm font-semibold tracking-wide uppercase">
            {brand}
          </span>
        </div>
        {reference ? (
          <span className="shrink-0 text-xs text-white/45">{reference}</span>
        ) : null}
      </div>

      {showRoute ? (
        <div className="grid grid-cols-[auto_1fr_auto] items-end gap-2">
          <span className="pb-1 text-2xl font-semibold tracking-tight">
            {route!.from}
          </span>
          <ProgressPathChart
            progress={route!.progress ?? 0.35}
            accentColor={accentColor}
            chartSeries={route!.chartSeries}
          />
          <span className="pb-1 text-2xl font-semibold tracking-tight">
            {route!.to}
          </span>
        </div>
      ) : null}

      {body ? <div className="text-sm text-white/70">{body}</div> : null}

      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          {statusLabel ? (
            <div className="text-sm font-medium" style={{ color: accentColor }}>
              {statusLabel}
            </div>
          ) : null}
          {secondaryRefValue ? (
            <div className="truncate text-xs text-white/55">
              {secondaryRefLabel}{" "}
              <span className="font-medium text-white/85">{secondaryRefValue}</span>
            </div>
          ) : null}
        </div>
        {badge ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-amber-400 px-2.5 py-1 text-xs font-semibold text-black">
            {badge.icon ?? <Armchair className="size-3.5" aria-hidden />}
            {badge.label}
          </span>
        ) : null}
      </div>
    </div>
  )
}

export function renderRichToastDescription(data: RichToastCardData): ReactNode {
  return <RichToastCard {...data} />
}
