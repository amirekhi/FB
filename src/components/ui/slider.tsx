import * as React from "react"
import * as SliderPrimitive from "@radix-ui/react-slider"

import { cn } from "@/lib/utils"

const MAX_MARKER_TICKS = 200

function sliderTickValues(min: number, max: number, step: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || !Number.isFinite(step) || step <= 0) {
    return []
  }
  if (max < min) return []
  const out: number[] = []
  const count = Math.min(MAX_MARKER_TICKS, Math.floor((max - min) / step) + 1)
  for (let i = 0; i < count; i++) {
    const v = min + i * step
    if (v > max + 1e-9) break
    out.push(v)
  }
  return out
}

export type SliderProps = React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> & {
  /** When true, renders a tick at each discrete step between min and max (capped for very dense ranges). */
  showMarkers?: boolean
}

const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  SliderProps
>(({ className, showMarkers = false, min = 0, max = 100, step = 1, ...props }, ref) => {
  const minN = typeof min === "number" ? min : 0
  const maxN = typeof max === "number" ? max : 100
  const stepN = typeof step === "number" && step > 0 ? step : 1
  const ticks = showMarkers ? sliderTickValues(minN, maxN, stepN) : []

  const thumbCount = Array.isArray(props.value)
    ? Math.max(1, props.value.length)
    : Array.isArray(props.defaultValue)
      ? Math.max(1, props.defaultValue.length)
      : 1

  return (
    <SliderPrimitive.Root
      ref={ref}
      min={min}
      max={max}
      step={step}
      className={cn(
        "group/slider relative flex w-full touch-none select-none items-center",
        "data-[disabled]:cursor-not-allowed data-[disabled]:opacity-60",
        className
      )}
      {...props}
    >
      <SliderPrimitive.Track className="relative z-0 h-2 w-full grow overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700 group-data-[disabled]/slider:bg-slate-100 dark:group-data-[disabled]/slider:bg-slate-800/80">
        <SliderPrimitive.Range className="absolute h-full bg-violet-600 dark:bg-violet-500 group-data-[disabled]/slider:bg-slate-400 dark:group-data-[disabled]/slider:bg-slate-500" />
      </SliderPrimitive.Track>
      {showMarkers && ticks.length > 0 ? (
        <div
          className="pointer-events-none absolute inset-x-0 top-1/2 z-1 h-2 -translate-y-1/2"
          aria-hidden
        >
          {ticks.map((v, i) => {
            const span = maxN - minN
            const pct = span > 0 ? ((v - minN) / span) * 100 : 0
            return (
              <span
                key={`${i}-${v}`}
                className="absolute bottom-0 top-0 w-px -translate-x-1/2 bg-slate-600/35 dark:bg-slate-300/35 group-data-[disabled]/slider:opacity-40"
                // Follow Root `dir` so ticks line up with thumbs in RTL (min on the right).
                style={{ insetInlineStart: `${pct}%` }}
              />
            )
          })}
        </div>
      ) : null}
      {Array.from({ length: thumbCount }, (_, i) => (
        <SliderPrimitive.Thumb
          key={`thumb-${i}`}
          className="relative z-2 block h-5 w-5 rounded-full border-2 border-violet-600 bg-white ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 disabled:pointer-events-none group-data-[disabled]/slider:border-slate-400 group-data-[disabled]/slider:bg-slate-50 dark:group-data-[disabled]/slider:border-slate-500 dark:group-data-[disabled]/slider:bg-slate-700 hover:bg-violet-50 dark:hover:bg-violet-950/40 group-data-[disabled]/slider:hover:bg-slate-50 dark:group-data-[disabled]/slider:hover:bg-slate-700"
        />
      ))}
    </SliderPrimitive.Root>
  )
})
Slider.displayName = SliderPrimitive.Root.displayName

export { Slider }

