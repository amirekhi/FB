"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Copy, Check } from "lucide-react";

export interface CouponRevealButtonProps
  extends React.ComponentPropsWithoutRef<"button"> {
  frontText?: string;
  backText?: string;
  couponCode?: string;
  /** Shown after a successful copy (pass a translated string). */
  copiedText?: string;
  onReveal?: () => void;
}

const CouponRevealButton = React.forwardRef<
  HTMLButtonElement,
  CouponRevealButtonProps
>(
  (
    {
      frontText = "Reveal Coupon Code",
      backText = "Here's your coupon code!",
      couponCode = "GRADIAN20",
      copiedText = "Copied to Clipboard!",
      onReveal,
      className,
      onClick,
      disabled,
      ...props
    },
    ref,
  ) => {
    const containerRef = React.useRef<HTMLButtonElement>(null);
    React.useImperativeHandle(ref, () => containerRef.current!);

    const ids = React.useId().replace(/:/g, "");
    const [width, setWidth] = React.useState(240);
    const [isHovered, setIsHovered] = React.useState(false);
    const [isPeeled, setIsPeeled] = React.useState(false);
    const [copied, setCopied] = React.useState(false);

    React.useEffect(() => {
      if (!containerRef.current) return;
      const resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          setWidth(entry.contentRect.width);
        }
      });
      resizeObserver.observe(containerRef.current);
      return () => resizeObserver.disconnect();
    }, []);

    // peelX = top-right of the unpeeled scratch cover (px)
    const peelX = isPeeled ? -56 : isHovered ? width - 56 : width - 28;

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (disabled) return;
      if (!isPeeled) {
        setIsPeeled(true);
        onReveal?.();
      } else {
        void navigator.clipboard.writeText(couponCode).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        });
      }
      onClick?.(e);
    };

    return (
      <button
        ref={containerRef}
        type="button"
        disabled={disabled}
        onClick={handleClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={cn(
          "group relative h-14 w-full max-w-70 select-none overflow-visible outline-none",
          "transition-transform duration-200 active:scale-[0.985]",
          "focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          "disabled:pointer-events-none disabled:opacity-50",
          className,
        )}
        {...props}
      >
        {/* Ticket body (revealed layer) */}
        <div
          className={cn(
            "absolute inset-0 overflow-hidden rounded-md border transition-colors duration-300",
            "shadow-[0_8px_24px_-12px_hsl(var(--primary)/0.45),inset_0_1px_0_rgba(255,255,255,0.55)]",
            copied
              ? "border-emerald-400/70 bg-gradient-to-b from-emerald-50 to-emerald-100/80 text-emerald-700 dark:border-emerald-500/40 dark:from-emerald-950/50 dark:to-emerald-900/30 dark:text-emerald-300"
              : "border-[hsl(var(--primary)/0.28)] bg-gradient-to-b from-white via-[hsl(var(--primary)/0.04)] to-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))] dark:from-white/[0.06] dark:via-[hsl(var(--primary)/0.12)] dark:to-[hsl(var(--primary)/0.18)]",
          )}
          style={{
            // Side notch cutouts — classic ticket silhouette
            maskImage:
              "radial-gradient(circle at 0 50%, transparent 7px, #000 7.5px), radial-gradient(circle at 100% 50%, transparent 7px, #000 7.5px)",
            maskComposite: "intersect",
            WebkitMaskImage:
              "radial-gradient(circle at 0 50%, transparent 7px, #000 7.5px), radial-gradient(circle at 100% 50%, transparent 7px, #000 7.5px)",
            WebkitMaskComposite: "source-in",
          }}
        >
          {/* Soft paper grain */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.35] mix-blend-multiply dark:opacity-20 dark:mix-blend-soft-light"
            style={{
              backgroundImage:
                "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.45'/%3E%3C/svg%3E\")",
            }}
          />

          {/* Perforation stitch line */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-2 start-3 w-px border-s border-dashed border-[hsl(var(--primary)/0.28)] dark:border-white/20"
          />

          <div className="relative z-[1] flex h-full w-full items-center justify-center px-5 text-center">
            <div
              className={cn(
                "absolute inset-0 flex items-center justify-center gap-1.5 transition-all duration-200",
                isPeeled || isHovered ? "opacity-100" : "opacity-0",
              )}
            >
              {copied ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-medium tracking-wide opacity-90">
                  <Check className="h-3 w-3 stroke-[2.5]" />
                  {copiedText}
                </span>
              ) : (
                <>
                  <span
                    className={cn(
                      "rounded-sm border border-dashed border-[hsl(var(--primary)/0.35)] px-2.5 py-0.5",
                      "font-mono text-[11px] font-semibold tracking-[0.18em]",
                      "bg-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]",
                      "dark:border-white/25 dark:bg-black/25",
                    )}
                  >
                    {couponCode}
                  </span>
                  <Copy className="h-3 w-3 opacity-55" />
                </>
              )}
            </div>
            <span
              className={cn(
                "absolute inset-0 flex items-center justify-center px-5 text-[11px] font-medium tracking-wide opacity-70 transition-opacity duration-200",
                isPeeled || isHovered ? "opacity-0" : "opacity-70",
              )}
            >
              {backText}
            </span>
          </div>
        </div>

        {/* Scratch-off foil cover */}
        <div
          aria-hidden="true"
          style={{
            clipPath: `polygon(0px 0px, ${peelX}px 0px, ${peelX - 28}px 100%, 0px 100%)`,
            transition: "clip-path 420ms cubic-bezier(0.22, 1, 0.36, 1)",
            maskImage:
              "radial-gradient(circle at 0 50%, transparent 7px, #000 7.5px), radial-gradient(circle at 100% 50%, transparent 7px, #000 7.5px)",
            maskComposite: "intersect",
            WebkitMaskImage:
              "radial-gradient(circle at 0 50%, transparent 7px, #000 7.5px), radial-gradient(circle at 100% 50%, transparent 7px, #000 7.5px)",
            WebkitMaskComposite: "source-in",
          }}
          className={cn(
            "pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden rounded-md",
            "text-[hsl(var(--primary-foreground))] shadow-[0_10px_28px_-14px_hsl(var(--primary)/0.7)]",
            "motion-reduce:transition-none",
          )}
        >
          {/* Metallic foil base */}
          <div
            className="absolute inset-0"
            style={{
              background: `
                linear-gradient(
                  125deg,
                  hsl(var(--primary) / 0.92) 0%,
                  hsl(var(--primary)) 28%,
                  color-mix(in oklab, hsl(var(--primary)) 70%, white) 46%,
                  hsl(var(--primary)) 62%,
                  color-mix(in oklab, hsl(var(--primary)) 78%, black) 100%
                )
              `,
            }}
          />
          {/* Specular sweep */}
          <div
            className="absolute inset-0 opacity-70"
            style={{
              background:
                "linear-gradient(105deg, transparent 18%, rgba(255,255,255,0.38) 36%, transparent 48%, transparent 62%, rgba(255,255,255,0.16) 78%, transparent 90%)",
            }}
          />
          {/* Scratch grit */}
          <div
            className="absolute inset-0 opacity-40 mix-blend-overlay"
            style={{
              backgroundImage:
                "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='1.1' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E\")",
            }}
          />
          {/* Micro diagonal hatch like lottery foil */}
          <div
            className="absolute inset-0 opacity-[0.18]"
            style={{
              backgroundImage:
                "repeating-linear-gradient(-32deg, rgba(255,255,255,0.35) 0 1px, transparent 1px 5px)",
            }}
          />

          <span className="relative z-[1] truncate px-7 text-center text-[12px] font-semibold tracking-wide drop-shadow-[0_1px_1px_rgba(0,0,0,0.25)]">
            {frontText}
          </span>
        </div>

        {/* Turning corner flap */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute -top-1 origin-bottom-left",
            "motion-reduce:transition-none",
          )}
          style={{
            height: 60,
            width: 52,
            left: isPeeled ? -40 : peelX - 40,
            opacity: isPeeled ? 0 : 1,
            transform: `scale(${isPeeled ? 0.8 : isHovered ? 1.05 : 1})`,
            transition:
              "left 420ms cubic-bezier(0.22, 1, 0.36, 1), transform 420ms cubic-bezier(0.22, 1, 0.36, 1), opacity 250ms ease-out",
          }}
        >
          <svg
            width="52"
            height="60"
            viewBox="0 0 52 60"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="drop-shadow-[-3px_5px_8px_rgba(0,0,0,0.28)]"
          >
            <path
              d="M 38 3 L 10 54 L 30 60 Z"
              fill={`url(#peelGradient-${ids})`}
            />
            <path
              d="M 38 3 L 10 54"
              stroke={`url(#peelEdge-${ids})`}
              strokeWidth="1.2"
              opacity="0.55"
            />
            <defs>
              <linearGradient
                id={`peelGradient-${ids}`}
                x1="38"
                y1="3"
                x2="16"
                y2="58"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.35" />
                <stop offset="35%" stopColor="hsl(var(--primary))" stopOpacity="0.75" />
                <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="1" />
              </linearGradient>
              <linearGradient
                id={`peelEdge-${ids}`}
                x1="38"
                y1="3"
                x2="10"
                y2="54"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#fff" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#fff" stopOpacity="0.05" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </button>
    );
  },
);

CouponRevealButton.displayName = "CouponRevealButton";

export { CouponRevealButton };
