"use client"

import { useEffect, useState } from "react"
import { Check, Copy } from "lucide-react"
import { cn } from "@/lib/utils"

export type SileoCopyFeedbackController = {
  flash: () => void
  subscribe: (listener: () => void) => () => void
}

/** Per-toast feedback channel so the static button label can animate after click. */
export function createSileoCopyFeedbackController(): SileoCopyFeedbackController {
  const listeners = new Set<() => void>()
  return {
    flash() {
      listeners.forEach((listener) => listener())
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

const COPIED_HOLD_MS = 1600

type SileoCopyButtonLabelProps = {
  controller: SileoCopyFeedbackController
  copyLabel?: string
  copiedLabel?: string
  className?: string
}

/**
 * Minimal CopyContent-style control for Sileo toast actions:
 * icon-only Copy → Check morph (no wide text pill).
 */
export function SileoCopyButtonLabel({
  controller,
  copyLabel = "Copy",
  copiedLabel = "Copied",
  className,
}: SileoCopyButtonLabelProps) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    return controller.subscribe(() => {
      setCopied(true)
    })
  }, [controller])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), COPIED_HOLD_MS)
    return () => window.clearTimeout(timer)
  }, [copied])

  return (
    <span
      className={cn(
        "relative inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center",
        className,
      )}
      title={copied ? copiedLabel : copyLabel}
      aria-label={copied ? copiedLabel : copyLabel}
      aria-live="polite"
    >
      <Copy
        className={cn(
          "absolute inset-0 h-3.5 w-3.5 transition-all duration-200",
          copied ? "scale-0 opacity-0" : "scale-100 opacity-100",
        )}
        strokeWidth={1.75}
        aria-hidden
      />
      <Check
        className={cn(
          "absolute inset-0 h-3.5 w-3.5 text-emerald-500 transition-all duration-200 dark:text-emerald-400",
          copied ? "scale-100 opacity-100" : "scale-0 opacity-0",
        )}
        strokeWidth={1.75}
        aria-hidden
      />
    </span>
  )
}
