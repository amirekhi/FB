"use client"

import { useEffect, useId, useRef } from "react"
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "framer-motion"
import type { RichToastChartPoint } from "./types"
import {
  AREA_D,
  WAVE,
  WAVE_D,
  drawnAt,
  dropAt,
  markerAt,
  progressAlongSeats,
  seriesToPaths,
  xAt,
} from "./wave"

export interface ProgressPathChartProps {
  /** 0–1 progress along the path. */
  progress?: number
  accentColor?: string
  chartSeries?: RichToastChartPoint[]
  className?: string
}

/**
 * Animated journey path: solid trail + area fill behind the marker,
 * dashed plan ahead — same idea as the Sileo flight demo chart.
 */
export function ProgressPathChart({
  progress = 0.35,
  accentColor = "#22c55e",
  chartSeries,
  className,
}: ProgressPathChartProps) {
  const reduce = useReducedMotion()
  const marker = useRef<SVGGElement>(null)
  const drop = useRef<SVGLineElement>(null)
  const clipId = useId().replace(/:/g, "")
  const fillId = useId().replace(/:/g, "")

  const custom = chartSeries?.length ? seriesToPaths(chartSeries) : null
  const pathD = custom?.pathD ?? WAVE_D
  const areaD = custom?.areaD ?? AREA_D
  const seats = custom?.seats

  const along = useMotionValue(0)
  const edge = useTransform(along, (s) => {
    if (seats) return progressAlongSeats(seats, s).edgeX
    return xAt(s)
  })
  const trail = useTransform(along, (s) => {
    if (seats) return 1 - progressAlongSeats(seats, s).drawn
    return 1 - drawnAt(s)
  })

  useMotionValueEvent(along, "change", (s) => {
    if (seats) {
      const seat = progressAlongSeats(seats, s)
      marker.current?.setAttribute("transform", seat.transform)
      drop.current?.setAttribute("y2", seat.drop.toFixed(2))
      return
    }
    marker.current?.setAttribute("transform", markerAt(s))
    drop.current?.setAttribute("y2", dropAt(s).toFixed(2))
  })

  useEffect(() => {
    const target = Math.min(Math.max(progress, 0), 1)
    if (reduce) {
      along.set(target)
      return
    }
    const run = animate(along, target, { duration: 1.1, ease: "easeOut" })
    return () => run.stop()
  }, [reduce, along, progress])

  return (
    <svg
      viewBox={`0 0 ${WAVE.w} ${WAVE.h}`}
      className={className ?? "h-12 w-full overflow-visible"}
      aria-hidden
    >
      <defs>
        <clipPath id={clipId}>
          <motion.rect x={0} y={0} height={WAVE.h} style={{ width: edge }} />
        </clipPath>
        <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accentColor} stopOpacity="0.45" />
          <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
        </linearGradient>
      </defs>

      <path d={areaD} fill={`url(#${fillId})`} clipPath={`url(#${clipId})`} />

      <path
        d={pathD}
        fill="none"
        stroke={accentColor}
        strokeWidth={2}
        strokeLinecap="round"
        strokeDasharray="4 6"
        opacity={0.55}
      />

      <motion.path
        d={pathD}
        fill="none"
        pathLength={1}
        strokeWidth={2}
        strokeLinecap="round"
        strokeDasharray="1 1"
        style={{ strokeDashoffset: trail }}
        stroke={accentColor}
      />

      <g ref={marker}>
        <line
          ref={drop}
          x1={0}
          y1={0}
          x2={0}
          y2={0}
          stroke={accentColor}
          strokeWidth={1}
          opacity={0.35}
        />
        <circle r={4.5} fill={accentColor} />
        <circle r={2} fill="#0a0a0a" />
      </g>
    </svg>
  )
}
