"use client"

import { useEffect, useState, type ReactNode } from "react"
import {
  CheckIcon,
  InfoIcon,
  Loader2Icon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react"
import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps, toast as sonnerToast } from "sonner"
import { useLanguageStore } from "@/stores/language.store"
import { triggerNotification } from "@/gradian-ui/shared/haptic-utils"
import { isRTL, getDefaultLanguage } from "@/gradian-ui/shared/utils/translation-utils"
import {
  APP_TOAST_OFFSET_BOTTOM_VAR,
  APP_TOAST_OFFSET_TOP_VAR,
  resolveMobileToastOffsetBottomRem,
  resolveMobileToastOffsetTopRem,
} from "@/gradian-ui/layout/constants/page-action-toolbar"
import type { Notification } from "@/domains/notifications/types"
import {
  showSileoPromise,
  showSileoRich,
  showSileoToast,
  type RichToastCardData,
  type SileoPromiseMessages,
  type SileoToastOptions,
} from "@/components/ui/rich-toast"

const MOBILE_BREAKPOINT_PX = 767

/** Fallback when main layout has not set `--app-toast-offset-top` yet. */
const DEFAULT_MOBILE_TOAST_TOP_REM = resolveMobileToastOffsetTopRem({
  headerVisible: true,
  actionButtonsVisible: true,
})

/** Fallback when main layout has not set `--app-toast-offset-bottom` yet. */
const DEFAULT_MOBILE_TOAST_BOTTOM = `calc(${resolveMobileToastOffsetBottomRem(true)}rem + env(safe-area-inset-bottom, 0px))`

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT_PX}px)`)
    const update = () => setIsMobile(mq.matches)
    update()
    mq.addEventListener("change", update)
    return () => mq.removeEventListener("change", update)
  }, [])

  return isMobile
}

type SonnerData = Parameters<typeof sonnerToast>[1]
type ToastData = SonnerData & SileoToastOptions

function hasToastDescription(data?: ToastData | SileoToastOptions | null): boolean {
  const description = data?.description
  if (description == null) return false
  if (typeof description === "string") return description.trim().length > 0
  return true
}

/**
 * Prefer Sileo for titled + description toasts (multi-line error bodies, etc.).
 * Opt out with `{ engine: "sonner" }`.
 */
function isSileoEngine(data?: ToastData | SileoToastOptions | null): boolean {
  if (data?.engine === "sonner") return false
  if (data?.engine === "sileo" || Boolean(data?.rich) || Boolean(data?.notification)) {
    return true
  }
  return hasToastDescription(data)
}

function messageRequestsSileo(message: unknown): boolean {
  if (!message || typeof message !== "object" || Array.isArray(message)) return false
  return isSileoEngine(message as SileoToastOptions)
}

function asSileoOptions(
  message: ReactNode | string | SileoToastOptions,
  data?: ToastData
): SileoToastOptions | string {
  if (
    message &&
    typeof message === "object" &&
    !Array.isArray(message) &&
    ("engine" in (message as object) ||
      "rich" in (message as object) ||
      "notification" in (message as object) ||
      "title" in (message as object))
  ) {
    return { ...(message as SileoToastOptions), ...data }
  }
  if (typeof message === "string") {
    return {
      ...data,
      title: message,
      description: data?.description,
    }
  }
  return {
    ...data,
    description: message as ReactNode,
  }
}

function fireSileo(
  state: "success" | "error" | "warning" | "info" | "show",
  message: ReactNode | string | SileoToastOptions,
  data?: ToastData
) {
  return showSileoToast(state, asSileoOptions(message, data))
}

const toast = Object.assign(
  (message: Parameters<typeof sonnerToast>[0], data?: ToastData) => {
    if (isSileoEngine(data)) {
      return fireSileo("show", message as ReactNode | string, data)
    }
    return sonnerToast(message, data)
  },
  {
    ...sonnerToast,
    success: (
      message: Parameters<typeof sonnerToast.success>[0] | SileoToastOptions,
      data?: ToastData
    ) => {
      if (isSileoEngine(data) || messageRequestsSileo(message)) {
        return fireSileo("success", message as ReactNode | string | SileoToastOptions, data)
      }
      triggerNotification("success")
      return sonnerToast.success(message as Parameters<typeof sonnerToast.success>[0], data)
    },
    warning: (
      message: Parameters<typeof sonnerToast.warning>[0] | SileoToastOptions,
      data?: ToastData
    ) => {
      if (isSileoEngine(data) || messageRequestsSileo(message)) {
        return fireSileo("warning", message as ReactNode | string | SileoToastOptions, data)
      }
      triggerNotification("warning")
      return sonnerToast.warning(message as Parameters<typeof sonnerToast.warning>[0], data)
    },
    error: (
      message: Parameters<typeof sonnerToast.error>[0] | SileoToastOptions,
      data?: ToastData
    ) => {
      if (isSileoEngine(data) || messageRequestsSileo(message)) {
        return fireSileo("error", message as ReactNode | string | SileoToastOptions, data)
      }
      triggerNotification("error")
      return sonnerToast.error(message as Parameters<typeof sonnerToast.error>[0], data)
    },
    info: (
      message: Parameters<typeof sonnerToast.info>[0] | SileoToastOptions,
      data?: ToastData
    ) => {
      if (isSileoEngine(data) || messageRequestsSileo(message)) {
        return fireSileo("info", message as ReactNode | string | SileoToastOptions, data)
      }
      return sonnerToast.info(message as Parameters<typeof sonnerToast.info>[0], data)
    },
    message: (
      message: Parameters<typeof sonnerToast.message>[0] | SileoToastOptions,
      data?: ToastData
    ) => {
      if (isSileoEngine(data) || messageRequestsSileo(message)) {
        return fireSileo("show", message as ReactNode | string | SileoToastOptions, data)
      }
      return sonnerToast.message(
        message as Parameters<typeof sonnerToast.message>[0],
        data
      )
    },
    /**
     * Promise toast. Pass `{ engine: "sileo" }` (or `rich` / `notification` on
     * loading/success/error) to use Sileo’s loading → success/error morph,
     * including chart cards in the success description.
     */
    promise: <T,>(
      promise: Promise<T> | (() => Promise<T>),
      messages:
        | Parameters<typeof sonnerToast.promise<T>>[1]
        | (SileoPromiseMessages<T> & { engine?: "sileo" | "sonner" })
    ) => {
      const sileoMessages = messages as SileoPromiseMessages<T> & { engine?: string }
      const useSileo =
        sileoMessages?.engine === "sileo" ||
        (typeof sileoMessages?.loading === "object" &&
          (sileoMessages.loading.engine === "sileo" ||
            Boolean(sileoMessages.loading.rich) ||
            Boolean(sileoMessages.loading.notification)))

      if (useSileo) {
        return showSileoPromise(promise, sileoMessages)
      }

      return sonnerToast.promise(
        promise,
        messages as Parameters<typeof sonnerToast.promise<T>>[1]
      )
    },
    /** Fire a Sileo rich journey / booking card (chart + status + badge). */
    rich: (
      card: RichToastCardData,
      options?: Omit<SileoToastOptions, "rich" | "engine">
    ) => showSileoRich(card, options),
    /**
     * Map a Gradian Notification into a toast.
     * Defaults to Sileo when `engine` is omitted and `rich !== false`.
     */
    notification: (
      notification: Pick<
        Notification,
        | "id"
        | "title"
        | "message"
        | "type"
        | "category"
        | "priority"
        | "actionUrl"
        | "metadata"
      >,
      options?: Partial<SileoToastOptions> & { rich?: boolean | RichToastCardData }
    ) => {
      const engine = options?.engine ?? "sileo"
      if (engine !== "sileo") {
        const tone =
          notification.type === "important"
            ? "error"
            : notification.type === "success"
              ? "success"
              : notification.type === "warning"
                ? "warning"
                : "info"
        return toast[tone](notification.title, {
          description: notification.message,
        })
      }

      const state =
        notification.type === "important"
          ? "error"
          : notification.type === "warning"
            ? "warning"
            : notification.type === "info"
              ? "info"
              : "success"

      const richOpt = options?.rich
      return showSileoToast(state, {
        notification,
        ...options,
        rich:
          richOpt === false
            ? undefined
            : typeof richOpt === "object"
              ? richOpt
              : undefined,
      })
    },
  }
)

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme, resolvedTheme } = useTheme()
  const language = useLanguageStore((s) => s.language)
  const lang = language || getDefaultLanguage()
  const rtl = isRTL(lang)
  const isMobile = useIsMobileViewport()
  // Mobile: bottom-left above footer nav. Desktop: locale end-edge.
  const position = isMobile
    ? "bottom-left"
    : rtl
      ? "bottom-left"
      : "bottom-right"
  const toastTheme = (resolvedTheme ?? theme ?? "light") as ToasterProps["theme"]

  return (
    <Sonner
      theme={toastTheme === "system" ? "light" : toastTheme}
      // Content stays LTR so the icon stays on the left; position still follows locale end-edge.
      dir="ltr"
      position={position}
      offset={{
        bottom: "1rem",
        right: "1rem",
        // Keep hug-width pills clear of the viewport edge (esp. RTL bottom-left).
        left: "1rem",
        top: "1rem",
      }}
      mobileOffset={{
        // Sit above the docked mobile footer (see main layout bottom offset var).
        bottom: `var(${APP_TOAST_OFFSET_BOTTOM_VAR}, ${DEFAULT_MOBILE_TOAST_BOTTOM})`,
        left: "1rem",
        right: "1rem",
        top: `calc(env(safe-area-inset-top, 0px) + var(${APP_TOAST_OFFSET_TOP_VAR}, ${DEFAULT_MOBILE_TOAST_TOP_REM}rem))`,
      }}
      swipeDirections={isMobile ? ["bottom", "left", "right"] : undefined}
      className="toaster group no-print"
      toastOptions={{
        classNames: {
          toast:
            // Sileo-like pill height; width hugs content (max 350px).
            "group toast no-print !w-fit !max-w-[min(350px,calc(100vw-2rem))] !min-h-10 !rounded-full !border-0 " +
            "!px-3 !py-0 gap-2.5 items-center " +
            "group-[.toaster]:bg-popover/95 group-[.toaster]:text-popover-foreground " +
            "group-[.toaster]:shadow-[0_12px_40px_-8px_rgba(0,0,0,0.28)] " +
            "dark:group-[.toaster]:bg-zinc-900/95 dark:group-[.toaster]:text-zinc-50 " +
            "dark:group-[.toaster]:shadow-[0_16px_48px_-10px_rgba(0,0,0,0.55)] " +
            "backdrop-blur-md",
          title:
            "group-[.toast]:text-[13px] group-[.toast]:font-semibold group-[.toast]:tracking-tight group-[.toast]:leading-none",
          description:
            "group-[.toast]:text-xs group-[.toast]:leading-snug group-[.toast]:text-muted-foreground dark:group-[.toast]:text-zinc-400",
          actionButton:
            "group-[.toast]:!rounded-full group-[.toast]:!h-7 group-[.toast]:bg-primary group-[.toast]:text-primary-foreground group-[.toast]:px-3 group-[.toast]:text-xs",
          cancelButton:
            "group-[.toast]:!rounded-full group-[.toast]:!h-7 group-[.toast]:bg-muted group-[.toast]:text-muted-foreground group-[.toast]:px-3 group-[.toast]:text-xs",
          icon:
            // Circular badge — centering enforced in globals.css (Sonner defaults to flex-start).
            "group-[.toast]:!size-6 group-[.toast]:rounded-full group-[.toast]:!inline-flex " +
            "group-[.toast]:!items-center group-[.toast]:!justify-center group-[.toast]:shrink-0 " +
            "group-[.toast]:!p-0 group-[.toast]:[&>svg]:!size-3.5 group-[.toast]:[&>svg]:!m-0",
          success:
            "group-[.toaster]:!bg-emerald-50/95 dark:group-[.toaster]:!bg-emerald-950/90 " +
            "[&_[data-icon]]:!text-emerald-700 dark:[&_[data-icon]]:!text-emerald-300 " +
            "[&_[data-icon]]:bg-emerald-500/20",
          error:
            "group-[.toaster]:!bg-rose-50/95 dark:group-[.toaster]:!bg-rose-950/90 " +
            "[&_[data-icon]]:!text-rose-700 dark:[&_[data-icon]]:!text-rose-300 " +
            "[&_[data-icon]]:bg-rose-500/20",
          warning:
            "group-[.toaster]:!bg-amber-50/95 dark:group-[.toaster]:!bg-amber-950/90 " +
            "[&_[data-icon]]:!text-amber-700 dark:[&_[data-icon]]:!text-amber-300 " +
            "[&_[data-icon]]:bg-amber-500/20",
          info:
            "group-[.toaster]:!bg-sky-50/95 dark:group-[.toaster]:!bg-sky-950/90 " +
            "[&_[data-icon]]:!text-sky-700 dark:[&_[data-icon]]:!text-sky-300 " +
            "[&_[data-icon]]:bg-sky-500/20",
        },
      }}
      icons={{
        success: <CheckIcon strokeWidth={2.5} />,
        info: <InfoIcon strokeWidth={2.5} />,
        warning: <TriangleAlertIcon strokeWidth={2.5} />,
        error: <XIcon strokeWidth={2.5} />,
        loading: <Loader2Icon className="animate-spin" strokeWidth={2.5} />,
      }}
      {...props}
    />
  )
}

export { Toaster, toast }
