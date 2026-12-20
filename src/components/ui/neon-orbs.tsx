'use client'

import {
  AURORA_PANEL_WASH_DARK,
  AURORA_PANEL_WASH_LIGHT,
} from '@/gradian-ui/shared/constants/aurora-theme'

interface NeonOrbsProps {
  /** Decorative headline. Omit for default; pass "" to hide (avoids LCP on auth). */
  title?: string;
  /** Decorative subtitle. Omit for default; pass "" to hide. */
  subtitle?: string;
}

export function NeonOrbs({
  title,
  subtitle,
}: NeonOrbsProps) {
  const displayTitle = title === undefined ? "BEYOND LIMITS" : title
  const displaySubtitle = subtitle === undefined ? "by Gradian.me" : subtitle
  const showText = Boolean(displayTitle || displaySubtitle)

  return (
    <div className="absolute inset-4 flex items-center justify-center overflow-hidden rounded-[2.5rem] border border-slate-200/70 bg-white/40 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.10)] backdrop-blur-xl transition-colors duration-500 dark:border-white/10 dark:bg-[#141416]/75 dark:shadow-[0_8px_30px_-12px_rgba(0,0,0,0.40)]">
      {/* Mood-board aurora — violet-led, amber tip */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-90 dark:hidden"
        style={{ background: AURORA_PANEL_WASH_LIGHT }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 hidden dark:block"
        style={{ background: AURORA_PANEL_WASH_DARK }}
      />
      {/* Top-left orb */}
      <div
        aria-hidden
        className="absolute"
        style={{
          top: "-40%",
          left: "-20%",
          width: "80vw",
          height: "80vw",
          maxWidth: "800px",
          maxHeight: "800px",
        }}
      >
        <div className="w-full h-full rounded-full relative orb-light">
          <div className="beam-container beam-spin-8">
            <div className="beam-light" />
          </div>
        </div>
      </div>

      {/* Bottom-center orb */}
      <div
        aria-hidden
        className="absolute"
        style={{
          bottom: "-50%",
          left: "50%",
          transform: "translateX(-50%)",
          width: "100vw",
          height: "100vw",
          maxWidth: "1000px",
          maxHeight: "1000px",
        }}
      >
        <div className="w-full h-full rounded-full relative orb-light">
          <div className="beam-container beam-spin-10-reverse">
            <div className="beam-light" />
          </div>
        </div>
      </div>

      {/* Top-right orb */}
      <div
        aria-hidden
        className="absolute"
        style={{
          top: "-30%",
          right: "-25%",
          width: "70vw",
          height: "70vw",
          maxWidth: "700px",
          maxHeight: "700px",
        }}
      >
        <div className="w-full h-full rounded-full relative orb-light">
          <div className="beam-container beam-spin-6">
            <div className="beam-light" />
          </div>
        </div>
      </div>

      {/* Bottom-right orb */}
      <div
        aria-hidden
        className="absolute"
        style={{
          bottom: "-35%",
          right: "-15%",
          width: "75vw",
          height: "75vw",
          maxWidth: "750px",
          maxHeight: "750px",
        }}
      >
        <div className="w-full h-full rounded-full relative orb-light">
          <div className="beam-container beam-spin-7-reverse">
            <div className="beam-light" />
          </div>
        </div>
      </div>

      {showText && (
        <div dir="ltr" className="relative z-10 text-center text-slate-800 dark:text-slate-50 transition-colors duration-500 w-full max-w-full px-4">
          {displayTitle ? (
            <div className="w-full max-w-full overflow-hidden flex justify-center">
              <h1
                className="font-extralight tracking-[0.2em] mb-4 whitespace-nowrap"
                style={{
                  fontSize: "clamp(2rem, 2vw + 1rem, 4.5rem)",
                  maxWidth: "100%",
                }}
              >
                {displayTitle}
              </h1>
            </div>
          ) : null}
          {displaySubtitle ? (
            <p className="text-lg md:text-xl font-light tracking-widest text-slate-500/70 dark:text-slate-300/55">
              {displaySubtitle}
            </p>
          ) : null}
        </div>
      )}
    </div>
  )
}
