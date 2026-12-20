import type { Notification } from "@/domains/notifications/types"
import type {
  LiveNotification,
  NotificationAction,
  NotificationKind,
} from "@/components/ui/live-notification-feed"

export type NotificationLike = Pick<
  Notification,
  | "id"
  | "title"
  | "message"
  | "type"
  | "category"
  | "priority"
  | "isRead"
  | "createdAt"
  | "actionUrl"
  | "metadata"
  | "createdBy"
  | "interactionType"
>

const KINDS: readonly NotificationKind[] = [
  "message",
  "delivery",
  "ride",
  "payment",
  "calendar",
  "code",
  "flight",
  "fitness",
] as const

function isKind(value: unknown): value is NotificationKind {
  return typeof value === "string" && (KINDS as readonly string[]).includes(value)
}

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

function metaStringArray(meta: Record<string, unknown> | undefined, key: string): string[] | undefined {
  const value = meta?.[key]
  if (!Array.isArray(value)) return undefined
  const items = value.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
  return items.length ? items : undefined
}

function categoryApp(category: Notification["category"]): string {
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

function accentForType(type: Notification["type"]): string {
  switch (type) {
    case "success":
      return "#10b981"
    case "warning":
      return "#f59e0b"
    case "important":
      return "#ef4444"
    default:
      return "#3b82f6"
  }
}

/** Compact age label for the feed header (e.g. "4m", "2h"). */
export function shortNotificationAge(date: Date | string, now = Date.now()): string {
  const ms = now - (typeof date === "string" ? new Date(date) : date).getTime()
  const sec = Math.max(0, Math.floor(ms / 1000))
  if (sec < 60) return `${Math.max(1, sec)}s`
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}m`
  const hr = Math.floor(min / 60)
  if (hr < 48) return `${hr}h`
  const day = Math.floor(hr / 24)
  return `${day}d`
}

function asDisplayString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

function createdByName(createdBy: NotificationLike["createdBy"]): string | undefined {
  if (!createdBy) return undefined
  if (typeof createdBy === "string") return createdBy
  return (
    asDisplayString(createdBy.displayName) ||
    asDisplayString(createdBy.name) ||
    asDisplayString(createdBy.label) ||
    asDisplayString(createdBy.username) ||
    asDisplayString(createdBy.userId)
  )
}

function resolveKind(notification: NotificationLike, meta: Record<string, unknown>): NotificationKind {
  const explicit = meta.liveKind ?? meta.kind
  if (isKind(explicit)) return explicit

  if (meta.steps || meta.step != null) return "delivery"
  if (meta.gate || meta.previousGate) return "flight"
  if (meta.amount != null || meta.currency) return "payment"
  if (meta.date && (meta.attendees || meta.calendar)) return "calendar"
  if (meta.code) return "code"
  if (meta.minutes != null && (meta.vehicle || meta.plate)) return "ride"
  if (meta.goal != null && meta.value != null) return "fitness"
  if (notification.category === "shipment" && meta.from && meta.to) return "flight"
  return "message"
}

function resolveActions(
  notification: NotificationLike,
  meta: Record<string, unknown>
): NotificationAction[] | undefined {
  const raw = meta.actions
  if (Array.isArray(raw)) {
    const actions: NotificationAction[] = []
    for (const entry of raw) {
      if (!entry || typeof entry !== "object") continue
      const label = typeof (entry as { label?: unknown }).label === "string"
        ? (entry as { label: string }).label.trim()
        : ""
      if (!label) continue
      const done =
        typeof (entry as { done?: unknown }).done === "string"
          ? (entry as { done: string }).done
          : undefined
      actions.push({ label, done })
    }
    if (actions.length) return actions
  }

  if (notification.interactionType === "needsAcknowledgement") {
    return [
      { label: "Acknowledge", done: "Acknowledged" },
      { label: "Open", done: "Opened" },
    ]
  }

  if (notification.actionUrl) {
    return [{ label: "View", done: "Opened" }]
  }

  return undefined
}

/**
 * Map a Gradian `Notification` (+ optional `metadata` keys) into a live feed item.
 *
 * Recognized `metadata` keys:
 * - `liveKind` | `kind`: message | delivery | ride | payment | calendar | code | flight | fitness
 * - `app`, `accentColor` / `accent`, `time`
 * - message: `from`, `text`
 * - delivery: `steps: string[]`, `step: number`
 * - ride: `minutes`, `vehicle`, `plate`
 * - payment: `amount`, `currency`, `locale`
 * - calendar: `date` (YYYY-MM-DD), `attendees: string[]`, `locale`
 * - code: `code`, `expiresIn` (seconds)
 * - flight: `from`, `to`, `gate`, `previousGate`
 * - fitness: `value`, `goal`, `unit`, `streak`
 * - `actions: { label, done? }[]`
 */
export function notificationToLiveNotification(
  notification: NotificationLike,
  options?: { now?: number }
): LiveNotification {
  const meta = (notification.metadata ?? {}) as Record<string, unknown>
  const kind = resolveKind(notification, meta)
  const app = metaString(meta, "app") ?? categoryApp(notification.category)
  const accent =
    metaString(meta, "accentColor") ??
    metaString(meta, "accent") ??
    accentForType(notification.type)
  const time =
    metaString(meta, "time") ??
    shortNotificationAge(notification.createdAt, options?.now)
  const actions = resolveActions(notification, meta)
  const base = {
    id: notification.id,
    app,
    title: notification.title,
    body: notification.message || undefined,
    time,
    accent,
    read: notification.isRead,
    actions,
  }

  switch (kind) {
    case "delivery": {
      const steps =
        metaStringArray(meta, "steps") ??
        ["Packed", "Shipped", "On the way", "Delivered"]
      const step = Math.min(
        Math.max(0, Math.round(metaNumber(meta, "step") ?? 0)),
        Math.max(0, steps.length - 1)
      )
      return { ...base, kind: "delivery", steps, step }
    }
    case "ride":
      return {
        ...base,
        kind: "ride",
        minutes: metaNumber(meta, "minutes") ?? 5,
        vehicle: metaString(meta, "vehicle") ?? "Vehicle",
        plate: metaString(meta, "plate") ?? "—",
      }
    case "payment":
      return {
        ...base,
        kind: "payment",
        amount: metaNumber(meta, "amount") ?? 0,
        currency: metaString(meta, "currency") ?? "USD",
        locale: metaString(meta, "locale"),
      }
    case "calendar":
      return {
        ...base,
        kind: "calendar",
        date: metaString(meta, "date") ?? new Date(notification.createdAt).toISOString().slice(0, 10),
        attendees: metaStringArray(meta, "attendees"),
        locale: metaString(meta, "locale"),
      }
    case "code":
      return {
        ...base,
        kind: "code",
        code: metaString(meta, "code") ?? "000000",
        expiresIn: metaNumber(meta, "expiresIn"),
      }
    case "flight":
      return {
        ...base,
        kind: "flight",
        from: metaString(meta, "from") ?? metaString(meta, "origin") ?? "—",
        to: metaString(meta, "to") ?? metaString(meta, "destination") ?? "—",
        gate: metaString(meta, "gate") ?? "A1",
        previousGate: metaString(meta, "previousGate"),
      }
    case "fitness":
      return {
        ...base,
        kind: "fitness",
        value: metaNumber(meta, "value") ?? 0,
        goal: metaNumber(meta, "goal") ?? 1,
        unit: metaString(meta, "unit") ?? "kcal",
        streak: metaNumber(meta, "streak"),
      }
    case "message":
    default: {
      const from =
        metaString(meta, "from") ??
        createdByName(notification.createdBy) ??
        app
      const text = metaString(meta, "text") ?? notification.message ?? notification.title
      return { ...base, kind: "message", from, text }
    }
  }
}

export function notificationsToLiveNotifications(
  notifications: NotificationLike[],
  options?: { now?: number }
): LiveNotification[] {
  return notifications.map((n) => notificationToLiveNotification(n, options))
}
