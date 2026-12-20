"use client";

import React from "react";
import { toast } from "@/components/ui/sonner";
import { cn } from "@/gradian-ui/shared/utils";
import { DownloadElementButton } from "@/gradian-ui/printout";
import { TicketCardProvider } from "./ticket-card-context";

export type TicketCardOrientation = "portrait" | "landscape";

/** CSS mask cutout: notch radius and vertical position (e.g. "50%" or "120px"). */
const NOTCH_RADIUS_PX = 16;
const NOTCH_Y_DEFAULT = "50%";

export interface TicketCardWrapperProps extends React.HTMLAttributes<HTMLDivElement> {
  /** When true, punch left/right circular notches via CSS mask for ticket strip effect. Disable in modals if it clashes. */
  showCutouts?: boolean;
  /** Tailwind class for the cut-out circles so they match the background behind the ticket (e.g. "bg-white dark:bg-slate-800"). Unused when using mask cutouts; kept for API compatibility. */
  cutoutClassName?: string;
  /** When true, show the download (save) action on the inline-end side. Hidden when printing. */
  showPrintButton?: boolean;
  /** Portrait (default) = taller/narrower; landscape = wider ticket, optimised horizontally. */
  orientation?: TicketCardOrientation;
}

function setRef<T>(ref: React.Ref<T> | null | undefined, value: T | null) {
  if (typeof ref === "function") ref(value);
  else if (ref) (ref as React.MutableRefObject<T | null>).current = value;
}

/**
 * Inline mask style that punches two circles out of the card edges.
 * Layers: [left circle, right circle, full fill]; composite excludes circles from full so mask is visible everywhere except the notches.
 */
function getCutoutMaskStyle(): React.CSSProperties {
  const notch = `${NOTCH_RADIUS_PX}px`;
  const ny = NOTCH_Y_DEFAULT;
  const leftRadial = `radial-gradient(circle ${notch} at 0 ${ny}, black 99%, transparent 100%)`;
  const rightRadial = `radial-gradient(circle ${notch} at 100% ${ny}, black 99%, transparent 100%)`;
  const full = "linear-gradient(black, black)";
  const maskImage = `${leftRadial}, ${rightRadial}, ${full}`;
  return {
    WebkitMaskImage: maskImage,
    WebkitMaskComposite: "destination-out, destination-out",
    maskImage,
    maskComposite: "exclude, exclude",
  } as React.CSSProperties;
}

const TicketCardWrapper = React.forwardRef<HTMLDivElement, TicketCardWrapperProps>(
  (
    {
      className,
      showCutouts = true,
      cutoutClassName = "bg-background",
      showPrintButton = true,
      orientation = "portrait",
      children,
      style,
      ...props
    },
    ref
  ) => {
    const internalRef = React.useRef<HTMLDivElement>(null);

    const setRefs = React.useCallback(
      (el: HTMLDivElement | null) => {
        (internalRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
        setRef(ref, el);
      },
      [ref]
    );

    const maskStyle = showCutouts ? getCutoutMaskStyle() : undefined;
    const combinedStyle = style ?? maskStyle ? { ...style, ...maskStyle } : undefined;
    return (
      <div
        ref={setRefs}
        className={cn(
          "relative w-full min-w-0 max-w-full overflow-hidden rounded-3xl font-sans print:shadow-none",
          orientation === "portrait" ? "max-w-sm" : "max-w-2xl",
          "border border-slate-200/80 dark:border-slate-700/70",
          "bg-gradient-to-b from-slate-50 via-white to-slate-50/80",
          "dark:from-slate-950 dark:via-slate-950 dark:to-slate-900",
          "text-slate-900 dark:text-slate-100",
          "shadow-[0_1px_0_rgba(255,255,255,0.6)_inset] dark:shadow-[0_1px_0_rgba(255,255,255,0.04)_inset]",
          "animate-in fade-in-0 zoom-in-95 duration-300",
          className
        )}
        style={combinedStyle}
        data-orientation={orientation}
        data-cutouts={showCutouts ? "mask" : "none"}
        {...props}
      >
        <TicketCardProvider showActions={showPrintButton}>
          {showPrintButton && (
            <div className="absolute top-2 end-2 z-10 flex items-center gap-2 print:hidden">
              <DownloadElementButton
                elementRef={internalRef}
                exportType="canvas"
                size="icon"
                variant="secondary"
                className="h-8 w-8 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800/90 hover:bg-slate-100 dark:hover:bg-slate-700"
                onError={(err) => toast.error("Download failed", { description: err.message })}
              />
            </div>
          )}
          {showCutouts && (
            <>
              <div
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 rounded-full border border-slate-200 dark:border-slate-700 bg-transparent"
                aria-hidden
                style={{
                  width: NOTCH_RADIUS_PX * 2,
                  height: NOTCH_RADIUS_PX * 2,
                  left: -NOTCH_RADIUS_PX,
                }}
              />
              <div
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 rounded-full border border-slate-200 dark:border-slate-700 bg-transparent"
                aria-hidden
                style={{
                  width: NOTCH_RADIUS_PX * 2,
                  height: NOTCH_RADIUS_PX * 2,
                  right: -NOTCH_RADIUS_PX,
                }}
              />
            </>
          )}
          {children}
        </TicketCardProvider>
      </div>
    );
  }
);

TicketCardWrapper.displayName = "TicketCardWrapper";

export { TicketCardWrapper };
