"use client"

import { useEffect, useMemo, useState } from "react"
import { useTheme } from "next-themes"
import { Toaster as SileoToasterRoot } from "sileo"
import "sileo/styles.css"
import { useLanguageStore } from "@/stores/language.store"
import { isRTL, getDefaultLanguage } from "@/gradian-ui/shared/utils/translation-utils"
import {
  APP_TOAST_OFFSET_BOTTOM_VAR,
  resolveMobileToastOffsetBottomRem,
} from "@/gradian-ui/layout/constants/page-action-toolbar"

const MOBILE_BREAKPOINT_PX = 767

const DEFAULT_MOBILE_TOAST_BOTTOM = `calc(${resolveMobileToastOffsetBottomRem(true)}rem + env(safe-area-inset-bottom, 0px))`

/** App charcoal pill (light UI) — matches raised shell `#111113`. */
const FILL_ON_LIGHT = "#111113"
/** Soft zinc pill (dark UI) — one step above pure white for calm contrast. */
const FILL_ON_DARK = "#f4f4f5"

/** Soft radius — aligns with app `--r-lg` / 1.25rem card family, not a full capsule. */
const TOAST_ROUNDNESS = 20

const DESCRIPTION_WRAP = "whitespace-pre-wrap break-words"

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

function resolveToastTheme(
  resolvedTheme: string | undefined,
  theme: string | undefined,
): "light" | "dark" | "system" {
  if (resolvedTheme === "dark" || resolvedTheme === "light") return resolvedTheme
  if (theme === "dark" || theme === "light" || theme === "system") return theme
  return "system"
}

/**
 * Physics-based Sileo toaster.
 * Used when `toast.*(…, { engine: "sileo" })` or when a `description` is passed
 * (title + body). Mounted alongside Sonner.
 *
 * Visual defaults: 90–95% neutral charcoal pills, quiet state badges, soft radius —
 * same stack as app shell / FormModal / dashboard tiles.
 */
export function SileoToaster() {
  const { theme, resolvedTheme } = useTheme()
  const language = useLanguageStore((s) => s.language)
  const lang = language || getDefaultLanguage()
  const rtl = isRTL(lang)
  const isMobile = useIsMobileViewport()
  // Mobile: bottom-left above the docked footer nav. Desktop: locale end-edge.
  const position = isMobile ? "bottom-left" : rtl ? "bottom-left" : "bottom-right"
  const toastTheme = resolveToastTheme(resolvedTheme, theme)

  const isDarkSurface =
    resolvedTheme === "dark" ||
    (resolvedTheme !== "light" && toastTheme === "dark")

  const defaultOptions = useMemo(
    () => ({
      // Library default was 16; 20 reads as the app’s soft card family.
      roundness: TOAST_ROUNDNESS,
      fill: isDarkSurface ? FILL_ON_DARK : FILL_ON_LIGHT,
      styles: isDarkSurface
        ? {
            title: "text-[0.8125rem] font-medium tracking-tight text-zinc-900!",
            description: `text-[0.75rem] leading-relaxed text-zinc-600! ${DESCRIPTION_WRAP}`,
            badge: "bg-black/[0.06]!",
            button:
              "rounded-xl bg-zinc-900/90! text-zinc-50! hover:bg-zinc-800!",
          }
        : {
            title: "text-[0.8125rem] font-medium tracking-tight text-white!",
            description: `text-[0.75rem] leading-relaxed text-white/70! ${DESCRIPTION_WRAP}`,
            badge: "bg-white/10!",
            button:
              "rounded-xl bg-white/12! text-white! hover:bg-white/18!",
          },
      // Gentle autopilot — expand soon, collapse without bounce.
      autopilot: { expand: 220, collapse: 2600 },
    }),
    [isDarkSurface],
  )

  return (
    <SileoToasterRoot
      theme={toastTheme}
      position={position}
      offset={
        isMobile
          ? {
              bottom: `var(${APP_TOAST_OFFSET_BOTTOM_VAR}, ${DEFAULT_MOBILE_TOAST_BOTTOM})`,
              // Keep pills clear of the viewport edge (stock Sileo is left/right: 0).
              left: 16,
              right: 16,
            }
          : {
              top: 16,
              bottom: 16,
              left: 16,
              right: 16,
            }
      }
      options={defaultOptions}
    />
  )
}
