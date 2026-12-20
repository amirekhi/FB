"use client"

import { useEffect } from "react"
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes"
import type { ComponentProps } from "react"

type ThemeProviderProps = ComponentProps<typeof NextThemesProvider>

/** localStorage key for next-themes (keep in sync with the layout bootstrap script). */
export const THEME_STORAGE_KEY = "theme"

/**
 * One-shot migration: legacy `system` (or empty) → `light` when system theme is disabled.
 * Avoids a continuous effect that can race the mode toggle and snap dark back to light.
 */
function ThemeStorageMigrate() {
  const { theme, setTheme } = useTheme()

  useEffect(() => {
    let stored: string | null = null
    try {
      stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    } catch {
      stored = null
    }

    if (stored === "system") {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, "light")
      } catch {
        // ignore
      }
      if (theme === "system") {
        setTheme("light")
      }
      return
    }

    if (theme === "system") {
      setTheme("light")
    }
    // Run once after mount; do not depend on theme/setTheme or toggle races re-fire this.
     
  }, [])

  return null
}

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return (
    <NextThemesProvider
      storageKey={THEME_STORAGE_KEY}
      themes={["light", "dark"]}
      {...props}
    >
      <ThemeStorageMigrate />
      {children}
    </NextThemesProvider>
  )
}
