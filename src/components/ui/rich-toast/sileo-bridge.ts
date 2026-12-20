"use client"

import { createElement, type ReactNode } from "react"
import { sileo } from "sileo"
import type { SileoButton } from "sileo"
import { triggerNotification } from "@/gradian-ui/shared/haptic-utils"
import { RichToastCard } from "./RichToastCard"
import {
  createSileoCopyFeedbackController,
  SileoCopyButtonLabel,
} from "./SileoCopyButtonLabel"
import { notificationToSileoOptions } from "./map-notification"
import type {
  RichToastAction,
  RichToastCardData,
  SileoPromiseMessages,
  SileoToastOptions,
} from "./types"

/** Rich journey cards stay charcoal in both themes (demo / booking look). */
const RICH_CARD_FILL = "#111113"
/** Light-mode default pill — app raised charcoal. */
const LIGHT_MODE_FILL = "#111113"
/** Dark-mode default pill — soft zinc, not pure white. */
const DARK_MODE_FILL = "#f4f4f5"

/** Preserve newlines in long validation / detail bodies. */
const DESCRIPTION_WRAP = "whitespace-pre-wrap break-words"

const RICH_CARD_STYLES = {
  title: "text-white!",
  description: `text-white/75! ${DESCRIPTION_WRAP}`,
  badge: "bg-white/10!",
  button: "bg-emerald-950! text-emerald-300! hover:bg-emerald-900!",
} as const

/** Dark pill (light app). */
const LIGHT_MODE_STYLES = {
  title: "text-white!",
  description: `text-white/70! ${DESCRIPTION_WRAP}`,
  badge: "bg-white/10!",
  button: "bg-emerald-950! text-emerald-300! hover:bg-emerald-900!",
  // CopyContent-minimal: quiet icon chip, not a labeled action pill.
  copyButton:
    "h-7! w-7! min-w-7! shrink-0 rounded-full! bg-transparent! p-0! text-white/55! shadow-none! hover:bg-white/10! hover:text-white/90!",
} as const

/** Light pill (dark app / soft error fill). */
const DARK_MODE_STYLES = {
  title: "text-zinc-900!",
  description: `text-zinc-600! ${DESCRIPTION_WRAP}`,
  badge: "bg-black/5!",
  button: "bg-emerald-100! text-emerald-800! hover:bg-emerald-200!",
  copyButton:
    "h-7! w-7! min-w-7! shrink-0 rounded-full! bg-transparent! p-0! text-zinc-400! shadow-none! hover:bg-black/[0.06]! hover:text-zinc-700!",
} as const

async function copyPlainText(text: string): Promise<void> {
  const value = text.trim()
  if (!value) return
  try {
    await navigator.clipboard.writeText(value)
  } catch {
    const area = document.createElement("textarea")
    area.value = value
    area.setAttribute("readonly", "")
    area.style.position = "fixed"
    area.style.left = "-9999px"
    document.body.appendChild(area)
    area.select()
    try {
      document.execCommand("copy")
    } finally {
      document.body.removeChild(area)
    }
  }
}

function plainDescriptionText(description: ReactNode | string | undefined): string | null {
  if (typeof description !== "string") return null
  const trimmed = description.trim()
  return trimmed.length > 0 ? trimmed : null
}

function buildCopyPayload(title: string | undefined, description: string): string {
  const head = typeof title === "string" ? title.trim() : ""
  if (head && description) return `${head}\n\n${description}`
  return description || head
}

function resolveAutoCopyButton(
  options: SileoToastOptions,
): RichToastAction | undefined {
  if (options.button) return options.button
  if (options.rich) return undefined
  if (options.showCopyButton === false) return undefined
  const description = plainDescriptionText(options.description)
  if (!description) return undefined
  const text = buildCopyPayload(options.title, description)
  const feedback = createSileoCopyFeedbackController()
  return {
    // Sileo types `title` as string; runtime renders React children.
    title: createElement(SileoCopyButtonLabel, { controller: feedback }),
    onClick: () => {
      void copyPlainText(text).then(() => {
        feedback.flash()
      })
    },
  }
}

function toSileoButton(action: RichToastAction | undefined): SileoButton | undefined {
  if (!action) return undefined
  return {
    title: action.title as string,
    onClick: action.onClick,
  }
}

function resolveAppTheme(): "light" | "dark" {
  if (typeof document === "undefined") return "light"
  if (document.documentElement.classList.contains("dark")) return "dark"
  if (document.documentElement.classList.contains("light")) return "light"
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

function isDarkFill(fill: string | undefined): boolean {
  if (!fill) return false
  const normalized = fill.trim().toLowerCase()
  return (
    normalized === RICH_CARD_FILL ||
    normalized === LIGHT_MODE_FILL ||
    normalized === "black" ||
    normalized === "#171717" ||
    normalized === "#000" ||
    normalized === "#000000"
  )
}

function resolveDescription(options: SileoToastOptions): ReactNode | string | undefined {
  if (options.rich) {
    return createElement(RichToastCard, {
      ...options.rich,
      // Charcoal card always; light ring keeps it readable on dark app chrome.
      className:
        "flex w-full min-w-[260px] flex-col gap-3 text-left text-white ring-1 ring-white/10",
    })
  }
  return options.description
}

function toSileoPayload(options: SileoToastOptions) {
  const appTheme = resolveAppTheme()
  const fill =
    options.fill ??
    (options.rich ? RICH_CARD_FILL : appTheme === "dark" ? DARK_MODE_FILL : LIGHT_MODE_FILL)

  const button = resolveAutoCopyButton(options)
  const isAutoCopy = Boolean(button) && !options.button && !options.rich
  const styles = (() => {
    if (options.rich) return { ...RICH_CARD_STYLES }
    const tone = isDarkFill(fill) ? LIGHT_MODE_STYLES : DARK_MODE_STYLES
    return {
      title: tone.title,
      description: tone.description,
      badge: tone.badge,
      button: isAutoCopy ? tone.copyButton : tone.button,
    }
  })()

  return {
    title: options.title,
    description: resolveDescription(options),
    duration: options.duration,
    icon: options.icon,
    fill,
    // Omit unless caller sets it — Sileo default roundness is 16 (library shape).
    ...(options.roundness != null ? { roundness: options.roundness } : {}),
    position: options.position,
    button: toSileoButton(button),
    styles,
    autopilot: options.rich ? { collapse: 0 } : undefined,
  }
}

function normalizeMessage(
  message: SileoToastOptions | string
): SileoToastOptions {
  if (typeof message === "string") return { title: message }
  if (message.notification) {
    return notificationToSileoOptions(message.notification, message)
  }
  return message
}

function hapticForState(state: "success" | "error" | "warning" | "info") {
  if (state === "info") return
  triggerNotification(state === "warning" ? "warning" : state)
}

export function showSileoToast(
  state: "success" | "error" | "warning" | "info" | "action" | "show",
  message: SileoToastOptions | string
): string {
  const options = normalizeMessage(message)
  const payload = toSileoPayload(options)

  if (state === "success" || state === "error" || state === "warning") {
    hapticForState(state)
  }

  switch (state) {
    case "success":
      return sileo.success(payload)
    case "error":
      return sileo.error(payload)
    case "warning":
      return sileo.warning(payload)
    case "info":
      return sileo.info(payload)
    case "action":
      return sileo.action(payload)
    default:
      return sileo.show(payload)
  }
}

export function showSileoRich(
  card: RichToastCardData,
  options?: Omit<SileoToastOptions, "rich" | "engine">
): string {
  return showSileoToast("success", {
    title: options?.title ?? "Booking Confirmed",
    ...options,
    rich: card,
    button: options?.button,
  })
}

function resolvePromiseBranch<T>(
  branch: SileoToastOptions | string | ((value: T) => SileoToastOptions | string),
  value: T
): ReturnType<typeof toSileoPayload> {
  const resolved =
    typeof branch === "function" ? normalizeMessage(branch(value)) : normalizeMessage(branch)
  return toSileoPayload(resolved)
}

export function showSileoPromise<T>(
  promise: Promise<T> | (() => Promise<T>),
  messages: SileoPromiseMessages<T>
): Promise<T> {
  const run = typeof promise === "function" ? promise() : promise
  return sileo.promise(run, {
    loading: toSileoPayload(normalizeMessage(messages.loading)),
    success: (data: T) => resolvePromiseBranch(messages.success, data),
    error: (err: unknown) => resolvePromiseBranch(messages.error, err),
    position: messages.position,
  }) as Promise<T>
}

export { sileo }
