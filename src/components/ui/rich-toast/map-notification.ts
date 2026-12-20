import type { Notification } from "@/domains/notifications/types"
import type { RichToastCardData, SileoToastOptions } from "./types"

type NotificationLike = Pick<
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

function metaString(meta: Record<string, unknown> | undefined, key: string): string | undefined {
  const value = meta?.[key]
  if (typeof value === "string" && value.trim()) return value.trim()
  if (typeof value === "number" || typeof value === "boolean") return String(value)
  return undefined
}

function metaNumber(meta: Record<string, unknown> | undefined, key: string): number | undefined {
  const value = meta?.[key]
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string" && value.trim() && !Number.isNaN(Number(value))) {
    return Number(value)
  }
  return undefined
}

/**
 * Map a Gradian Notification (plus optional metadata keys) into a rich toast card.
 *
 * Recognized `metadata` keys (shipment / journey style):
 * - brand, brandLogoUrl, reference, from, to, progress (0–1)
 * - statusLabel, secondaryRefLabel, secondaryRefValue, badgeLabel
 * - chartSeries: Array<{ x: number; y: number }>
 * - accentColor
 */
export function notificationToRichCard(
  notification: NotificationLike
): RichToastCardData {
  const meta = (notification.metadata ?? {}) as Record<string, unknown>
  const from =
    metaString(meta, "from") ??
    metaString(meta, "origin") ??
    metaString(meta, "source")
  const to =
    metaString(meta, "to") ??
    metaString(meta, "destination") ??
    metaString(meta, "target")

  const chartSeriesRaw = meta.chartSeries
  const chartSeries = Array.isArray(chartSeriesRaw)
    ? chartSeriesRaw
        .map((point) => {
          if (!point || typeof point !== "object") return null
          const p = point as { x?: unknown; y?: unknown }
          if (typeof p.x !== "number" || typeof p.y !== "number") return null
          return { x: p.x, y: p.y }
        })
        .filter((p): p is { x: number; y: number } => p != null)
    : undefined

  const progress = metaNumber(meta, "progress")

  return {
    brand: metaString(meta, "brand") ?? categoryBrand(notification.category),
    brandLogoUrl: metaString(meta, "brandLogoUrl"),
    reference:
      metaString(meta, "reference") ??
      metaString(meta, "flightNo") ??
      metaString(meta, "shipmentId") ??
      notification.id.slice(0, 8).toUpperCase(),
    route:
      from && to
        ? {
            from,
            to,
            progress: progress ?? 0.35,
            chartSeries: chartSeries?.length ? chartSeries : undefined,
          }
        : undefined,
    statusLabel:
      metaString(meta, "statusLabel") ??
      metaString(meta, "status") ??
      typeStatusLabel(notification.type),
    secondaryRefLabel: metaString(meta, "secondaryRefLabel") ?? "REF",
    secondaryRefValue:
      metaString(meta, "secondaryRefValue") ??
      metaString(meta, "pnr") ??
      metaString(meta, "trackingCode"),
    badge: metaString(meta, "badgeLabel")
      ? { label: metaString(meta, "badgeLabel")! }
      : undefined,
    accentColor: metaString(meta, "accentColor") ?? accentForType(notification.type),
    body: from && to ? undefined : notification.message,
  }
}

export function notificationToSileoOptions(
  notification: NotificationLike,
  overrides?: Partial<SileoToastOptions>
): SileoToastOptions {
  const baseRich = notificationToRichCard(notification)
  const actionUrl = notification.actionUrl
  const {
    rich: overrideRich,
    button: overrideButton,
    notification: _ignoredNotification,
    ...rest
  } = overrides ?? {}
  const mergedRich = overrideRich ? { ...baseRich, ...overrideRich } : baseRich

  return {
    engine: "sileo",
    title: notification.title,
    description: notification.message,
    button:
      actionUrl || overrideButton
        ? {
            title: overrideButton?.title ?? "View Details",
            onClick:
              overrideButton?.onClick ??
              (() => {
                if (typeof window !== "undefined" && actionUrl) {
                  window.location.assign(actionUrl)
                }
              }),
          }
        : undefined,
    ...rest,
    rich: mergedRich,
  }
}

function categoryBrand(category: Notification["category"]): string {
  switch (category) {
    case "shipment":
      return "Shipment"
    case "purchase_order":
      return "Purchase Order"
    case "quotation":
      return "Quotation"
    case "tender":
      return "Tender"
    case "vendor":
      return "Vendor"
    default:
      return "Gradian"
  }
}

function typeStatusLabel(type: Notification["type"]): string {
  switch (type) {
    case "success":
      return "Confirmed"
    case "warning":
      return "Attention"
    case "important":
      return "Important"
    default:
      return "Update"
  }
}

function accentForType(type: Notification["type"]): string {
  switch (type) {
    case "success":
      return "#4ade80"
    case "warning":
      return "#fbbf24"
    case "important":
      return "#f87171"
    default:
      return "#60a5fa"
  }
}
