/** Geometry helpers for the default journey / progress path chart (Sileo-style). */

export const WAVE = { w: 300, h: 76 } as const
export const FLOOR = 75
const SWING = 48
const SAMPLES = 160

const riseAt = (p: number) => (1 - Math.cos(2 * Math.PI * p)) / 2
const yAt = (p: number) => FLOOR - SWING * riseAt(p)
export const xAt = (s: number) => Math.min(Math.max(s, 0), 1) * WAVE.w

interface Step {
  x: number
  y: number
  at: number
}

const curve: Step[] = (() => {
  const steps: Step[] = []
  let run = 0
  let last = { x: xAt(0), y: yAt(0) }
  steps.push({ ...last, at: 0 })

  for (let i = 1; i <= SAMPLES; i++) {
    const p = i / SAMPLES
    const next = { x: xAt(p), y: yAt(p) }
    run += Math.hypot(next.x - last.x, next.y - last.y)
    steps.push({ ...next, at: run })
    last = next
  }
  return steps
})()

const SPAN = curve[curve.length - 1]?.at || 1

export const WAVE_D = curve
  .map((s, i) => `${i === 0 ? "M" : "L"} ${s.x.toFixed(2)} ${s.y.toFixed(2)}`)
  .join(" ")

export const AREA_D = `${WAVE_D} L ${WAVE.w} ${FLOOR} L 0 ${FLOOR} Z`

const seatAt = (s: number) => {
  const p = Math.min(Math.max(s, 0), 1)
  const i = p * SAMPLES
  const lo = Math.min(Math.floor(i), SAMPLES - 1)
  const k = i - lo
  const a = curve[lo]
  const b = curve[lo + 1] ?? a
  return {
    x: a.x + (b.x - a.x) * k,
    y: a.y + (b.y - a.y) * k,
    at: a.at + (b.at - a.at) * k,
  }
}

export const drawnAt = (s: number) => seatAt(s).at / SPAN

export const markerAt = (s: number) => {
  const { x, y } = seatAt(s)
  return `translate(${x.toFixed(2)} ${y.toFixed(2)})`
}

export const dropAt = (s: number) => FLOOR - seatAt(s).y

/** Catmull-Rom interpolate between p1→p2 (t in 0–1), with p0/p3 as tangents. */
function catmullRom(
  p0: number,
  p1: number,
  p2: number,
  p3: number,
  t: number
): number {
  const t2 = t * t
  const t3 = t2 * t
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  )
}

/**
 * Build SVG path + area from custom chart series (normalized 0–1).
 * Sparse points are Catmull-Rom resampled to match the default WAVE smoothness.
 */
export function seriesToPaths(
  series: Array<{ x: number; y: number }>,
  width = WAVE.w,
  height = WAVE.h,
  floor = FLOOR
): { pathD: string; areaD: string; seats: Step[] } {
  if (!series.length) {
    return { pathD: WAVE_D, areaD: AREA_D, seats: curve }
  }

  const sorted = [...series].sort((a, b) => a.x - b.x)
  const xs = sorted.map((p) => p.x)
  const ys = sorted.map((p) => p.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const spanX = maxX - minX || 1
  const spanY = maxY - minY || 1
  const padY = height * 0.12
  const usable = Math.min(Math.max(height - padY * 2, 1), floor - padY)

  const toSvg = (p: { x: number; y: number }) => {
    const x = ((p.x - minX) / spanX) * width
    const yNorm = (p.y - minY) / spanY
    const y = floor - padY - yNorm * usable
    return { x, y }
  }

  const anchors = sorted.map(toSvg)
  const n = anchors.length
  const sampleCount = Math.max(SAMPLES, (n - 1) * 24)

  const seats: Step[] = []
  let run = 0
  let last = anchors[0]

  const pushSeat = (point: { x: number; y: number }, isFirst: boolean) => {
    if (isFirst) {
      last = point
      seats.push({ ...point, at: 0 })
      return
    }
    run += Math.hypot(point.x - last.x, point.y - last.y)
    last = point
    seats.push({ ...point, at: run })
  }

  pushSeat(anchors[0], true)

  if (n === 1) {
    const pathD = `M ${anchors[0].x.toFixed(2)} ${anchors[0].y.toFixed(2)}`
    const areaD = `${pathD} L ${anchors[0].x.toFixed(2)} ${floor} L ${anchors[0].x.toFixed(2)} ${floor} Z`
    return { pathD, areaD, seats }
  }

  for (let i = 1; i <= sampleCount; i++) {
    const tGlobal = i / sampleCount
    const segFloat = tGlobal * (n - 1)
    const seg = Math.min(Math.floor(segFloat), n - 2)
    const t = segFloat - seg
    const p0 = anchors[Math.max(seg - 1, 0)]
    const p1 = anchors[seg]
    const p2 = anchors[seg + 1]
    const p3 = anchors[Math.min(seg + 2, n - 1)]
    pushSeat(
      {
        x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
        y: catmullRom(p0.y, p1.y, p2.y, p3.y, t),
      },
      false
    )
  }

  const pathD = seats
    .map((s, i) => `${i === 0 ? "M" : "L"} ${s.x.toFixed(2)} ${s.y.toFixed(2)}`)
    .join(" ")
  const lastX = seats[seats.length - 1]?.x ?? width
  const areaD = `${pathD} L ${lastX.toFixed(2)} ${floor} L ${seats[0]?.x.toFixed(2) ?? 0} ${floor} Z`

  return { pathD, areaD, seats }
}

export function progressAlongSeats(seats: Step[], progress: number): {
  drawn: number
  transform: string
  drop: number
  edgeX: number
} {
  const p = Math.min(Math.max(progress, 0), 1)
  if (!seats.length) {
    return { drawn: drawnAt(p), transform: markerAt(p), drop: dropAt(p), edgeX: xAt(p) }
  }
  const span = seats[seats.length - 1].at || 1
  const target = p * span
  let lo = seats[0]
  let hi = seats[seats.length - 1]
  for (let i = 0; i < seats.length - 1; i++) {
    if (seats[i + 1].at >= target) {
      lo = seats[i]
      hi = seats[i + 1]
      break
    }
  }
  const seg = hi.at - lo.at || 1
  const k = (target - lo.at) / seg
  const x = lo.x + (hi.x - lo.x) * k
  const y = lo.y + (hi.y - lo.y) * k
  return {
    drawn: target / span,
    transform: `translate(${x.toFixed(2)} ${y.toFixed(2)})`,
    drop: FLOOR - y,
    edgeX: x,
  }
}
