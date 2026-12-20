import type { ReactNode } from "react"
import type { Notification } from "@/domains/notifications/types"

/**
 * Which toast engine renders the notification.
 * Default is Sonner for title-only toasts; Sileo is used when `description`
 * (or `rich` / `notification`) is present, unless `engine: "sonner"` is set.
 */
export type ToastEngine = "sonner" | "sileo"

/** Single sample for an area/progress path chart inside a rich toast. */
export interface RichToastChartPoint {
  /** 0–1 along the path (or absolute x if `normalize` is false). */
  x: number
  /** Relative height; higher is “up” on the chart. */
  y: number
}

export interface RichToastRoute {
  from: string
  to: string
  /** How far along the journey (0–1). Defaults to 0.35. */
  progress?: number
  /** Optional custom series; when omitted a sine path is used (Sileo flight demo style). */
  chartSeries?: RichToastChartPoint[]
}

export interface RichToastBadge {
  label: string
  icon?: ReactNode
}

/**
 * Card payload for Sileo-style rich toasts (flight / shipment / booking card).
 * Maps cleanly from Notification + metadata, or can be built ad hoc.
 */
export interface RichToastCardData {
  brand?: string
  brandLogoUrl?: string
  /** Secondary header id (flight no, shipment id, PO code). */
  reference?: string
  route?: RichToastRoute
  statusLabel?: string
  /** Document / PNR / tracking code shown under status. */
  secondaryRefLabel?: string
  secondaryRefValue?: string
  badge?: RichToastBadge
  /** Optional freeform body when no route chart is used. */
  body?: ReactNode
  /** Chart stroke / fill accent (CSS color). */
  accentColor?: string
}

export interface RichToastAction {
  /** String label, or a React node (e.g. animated Copy → Copied). */
  title: string | ReactNode
  onClick: () => void
}

/** Options accepted by `toast.*(…, { engine: "sileo", … })`. */
export interface SileoToastOptions {
  engine?: ToastEngine
  title?: string
  description?: ReactNode | string
  duration?: number | null
  icon?: ReactNode | null
  fill?: string
  roundness?: number
  position?:
    | "top-left"
    | "top-center"
    | "top-right"
    | "bottom-left"
    | "bottom-center"
    | "bottom-right"
  button?: RichToastAction
  /**
   * When true (default for string descriptions without a custom `button`),
   * show a minimal Copy action that copies title + description.
   */
  showCopyButton?: boolean
  /** When set, description is replaced by the rich progress card. */
  rich?: RichToastCardData
  /** Pass through a Notification; used to seed title/description/rich fields. */
  notification?: Pick<
    Notification,
    | "id"
    | "title"
    | "message"
    | "type"
    | "category"
    | "priority"
    | "actionUrl"
    | "metadata"
  >
}

export type SileoPromiseMessages<T> = {
  loading: SileoToastOptions | string
  success: SileoToastOptions | string | ((data: T) => SileoToastOptions | string)
  error: SileoToastOptions | string | ((err: unknown) => SileoToastOptions | string)
  position?: SileoToastOptions["position"]
}
