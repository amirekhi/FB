"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import type { HTMLAttributes, MouseEvent, KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import { ImageViewerDialog } from "@/gradian-ui/form-builder/form-elements/components/ImageViewerDialog";

export interface ConnectedCarouselItem {
  id: string | number;
  stat: string;
  quote: string;
  author?: string;
  role?: string;
  defaultImage: string;
  selectedImage: string;
  alt?: string;
}

export interface ConnectedCarouselProps extends HTMLAttributes<HTMLDivElement> {
  items: ConnectedCarouselItem[];
  autoPlayInterval?: number;
  pauseOnHover?: boolean;
}

/** @deprecated Prefer ConnectedCarouselItem */
export type CarouselItem = ConnectedCarouselItem;
/** @deprecated Prefer ConnectedCarouselProps */
export type CalendlyCarouselProps = ConnectedCarouselProps;

type ScreenTier = "mobile" | "tablet" | "desktop";

const VISIBLE_OFFSETS = [-4, -3, -2, -1, 0, 1, 2, 3, 4] as const;

const TRANSITION_SPRING = {
  type: "spring",
  stiffness: 220,
  damping: 26,
  mass: 0.75,
} as const;

/** Card + connector fill: white in light, slate-900 in dark. */
const SURFACE_BG = "bg-white dark:bg-slate-950";
const SURFACE_FILL = "text-white dark:text-slate-950";

type CarouselLayout = {
  tier: ScreenTier;
  activeW: number;
  activeH: number;
  nearW: number;
  nearH: number;
  farW: number;
  farH: number;
  gap: number;
  showFar: boolean;
};

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

/**
 * Size the stage from the host container — never assume viewport width.
 * Fixed 762/560 cards overflow narrow bento / editor panes.
 */
function resolveCarouselLayout(containerWidth: number): CarouselLayout {
  const w = Math.max(0, containerWidth);

  if (w < 640) {
    const peekW = clamp(Math.round(w * 0.12), 40, 56);
    const gap = 12;
    const activeW = clamp(w - peekW * 2 - gap * 2 - 8, 200, 360);
    // Portrait for stacked quote + image
    const activeH = clamp(Math.round(activeW * 1.35), 340, 480);
    const nearH = clamp(Math.round(activeH * 0.84), 280, 410);
    return {
      tier: "mobile",
      activeW,
      activeH,
      nearW: peekW,
      nearH,
      farW: peekW,
      farH: nearH,
      gap,
      showFar: false,
    };
  }

  if (w < 980) {
    const nearW = clamp(Math.round(w * 0.1), 64, 100);
    const gap = 14;
    const activeW = clamp(w - nearW * 2 - gap * 2 - 16, 280, 560);
    const activeH = clamp(Math.round(activeW * 0.78), 300, 440);
    const nearH = clamp(Math.round(activeH * 0.78), 240, 340);
    return {
      tier: "tablet",
      activeW,
      activeH,
      nearW,
      nearH,
      farW: Math.round(nearW * 0.72),
      farH: Math.round(nearH * 0.6),
      gap,
      showFar: false,
    };
  }

  // Desktop — scale down from the 1240 design when the container is between 980–1240
  const scale = clamp(w / 1240, 0.72, 1);
  const activeW = Math.round(762 * scale);
  const activeH = Math.round(513 * scale);
  const nearW = Math.round(105 * scale);
  const nearH = Math.round(344 * scale);
  const farW = Math.round(74 * scale);
  const farH = Math.round(205 * scale);
  const gap = Math.round(20 * scale);
  return {
    tier: "desktop",
    activeW,
    activeH,
    nearW,
    nearH,
    farW,
    farH,
    gap,
    showFar: true,
  };
}

export function ConnectedCarousel({
  items,
  autoPlayInterval = 6000,
  pauseOnHover = false,
  className,
  ...props
}: ConnectedCarouselProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLSpanElement>(null);
  const animationFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);
  const elapsedRef = useRef<number>(0);

  const [page, setPage] = useState<number>(0);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [containerWidth, setContainerWidth] = useState<number>(1200);
  const [imageViewerOpen, setImageViewerOpen] = useState(false);
  const [isDocumentVisible, setIsDocumentVisible] = useState(true);
  const [isInView, setIsInView] = useState(true);
  const layout = resolveCarouselLayout(containerWidth);

  const total = items.length;
  const activeIndex = total > 0 ? ((page % total) + total) % total : 0;
  const activeItem = total > 0 ? items[activeIndex] : undefined;
  const imageViewerPaused = imageViewerOpen;

  const setProgressBarWidth = useCallback((pct: number) => {
    const el = progressBarRef.current;
    if (!el) return;
    el.style.width = `${Math.max(pct, 12)}%`;
  }, []);

  const resetProgressBar = useCallback(() => {
    elapsedRef.current = 0;
    lastTimeRef.current = null;
    setProgressBarWidth(0);
  }, [setProgressBarWidth]);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    // Layout is derived from this measured width (container, not viewport).
    const applyWidth = (width: number) => {
      setContainerWidth(width);
    };

    applyWidth(node.getBoundingClientRect().width);

    if (typeof ResizeObserver === "undefined") {
      const handleResize = () => applyWidth(node.getBoundingClientRect().width);
      window.addEventListener("resize", handleResize);
      return () => window.removeEventListener("resize", handleResize);
    }

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      applyWidth(entry.contentRect.width);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      setIsDocumentVisible(document.visibilityState === "visible");
    };
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setIsInView(true);
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        setIsInView(Boolean(entry?.isIntersecting));
      },
      { root: null, threshold: 0.05 },
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (total < 2) {
      setProgressBarWidth(0);
      return;
    }

    if (
      (pauseOnHover && isHovered) ||
      imageViewerPaused ||
      !isDocumentVisible ||
      !isInView
    ) {
      lastTimeRef.current = null;
      return;
    }

    const step = (timestamp: number) => {
      if (lastTimeRef.current === null) {
        lastTimeRef.current = timestamp;
      }

      const delta = timestamp - lastTimeRef.current;
      lastTimeRef.current = timestamp;
      elapsedRef.current += delta;

      if (elapsedRef.current >= autoPlayInterval) {
        elapsedRef.current = 0;
        lastTimeRef.current = null;
        setProgressBarWidth(0);
        setPage((curr) => curr + 1);
        return;
      }

      // DOM-only update — avoid React setState every frame (~60 commits/sec).
      setProgressBarWidth(Math.min((elapsedRef.current / autoPlayInterval) * 100, 100));
      animationFrameRef.current = requestAnimationFrame(step);
    };

    animationFrameRef.current = requestAnimationFrame(step);

    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      lastTimeRef.current = null;
    };
  }, [
    page,
    pauseOnHover,
    isHovered,
    autoPlayInterval,
    total,
    imageViewerPaused,
    isDocumentVisible,
    isInView,
    setProgressBarWidth,
  ]);

  const handleOpenFocusedImage = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      if (!activeItem?.selectedImage) return;
      setImageViewerOpen(true);
    },
    [activeItem?.selectedImage],
  );

  const handlePrev = useCallback(() => {
    resetProgressBar();
    setPage((curr) => curr - 1);
  }, [resetProgressBar]);

  const handleNext = useCallback(() => {
    resetProgressBar();
    setPage((curr) => curr + 1);
  }, [resetProgressBar]);

  const handleSelectTab = (event: MouseEvent<HTMLButtonElement>) => {
    const indexStr = event.currentTarget.dataset.index;

    if (indexStr !== undefined) {
      const targetIdx = Number.parseInt(indexStr, 10);
      let diff = targetIdx - activeIndex;

      if (diff > total / 2) {
        diff -= total;
      } else if (diff < -total / 2) {
        diff += total;
      }

      resetProgressBar();
      setPage((curr) => curr + diff);
    }
  };

  const handleSelectCard = (event: MouseEvent<HTMLDivElement>) => {
    const offsetStr = event.currentTarget.dataset.offset;

    if (offsetStr !== undefined) {
      const offset = Number.parseInt(offsetStr, 10);

      if (offset !== 0) {
        resetProgressBar();
        setPage((curr) => curr + offset);
      }
    }
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") {
      handlePrev();
    } else if (event.key === "ArrowRight") {
      handleNext();
    }
  };

  if (total === 0) {
    return null;
  }

  const { activeW, activeH, nearW, nearH, farW, farH, gap, showFar } = layout;
  const stageHeight = Math.ceil(Math.max(activeH, nearH, showFar ? farH : 0) + 8);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="Customer stories"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={cn(
        "@container relative mx-auto flex w-full max-w-[1240px] flex-col items-center select-none outline-none py-4",
        className
      )}
      {...props}
    >
      <div
        id="carousel-view-panel"
        role="tabpanel"
        aria-live="polite"
        className="relative w-full flex items-center justify-center overflow-hidden"
        style={{ height: stageHeight }}
      >
        {VISIBLE_OFFSETS.map((offset) => {
          const virtualIndex = page + offset;
          const itemIndex = ((virtualIndex % total) + total) % total;
          const item = items[itemIndex];
          const isActive = offset === 0;

          const getVariant = () => {
            if (offset === 0) {
              return {
                x: -activeW / 2,
                y: -activeH / 2,
                width: activeW,
                height: activeH,
                opacity: 1,
                zIndex: 0,
                pointerEvents: "auto" as const,
              };
            }

            if (offset === -1) {
              return {
                x: -activeW / 2 - gap - nearW,
                y: -nearH / 2,
                width: nearW,
                height: nearH,
                opacity: 1,
                zIndex: 100,
                pointerEvents: "auto" as const,
              };
            }

            if (offset === 1) {
              return {
                x: activeW / 2 + gap,
                y: -nearH / 2,
                width: nearW,
                height: nearH,
                opacity: 1,
                zIndex: 100,
                pointerEvents: "auto" as const,
              };
            }

            if (showFar && (offset === -2 || offset === 2)) {
              const farGap = gap * 0.85;
              if (offset === -2) {
                return {
                  x: -activeW / 2 - gap - nearW - farGap - farW,
                  y: -farH / 2,
                  width: farW,
                  height: farH,
                  opacity: 1,
                  zIndex: 100,
                  pointerEvents: "auto" as const,
                };
              }
              return {
                x: activeW / 2 + gap + nearW + farGap,
                y: -farH / 2,
                width: farW,
                height: farH,
                opacity: 1,
                zIndex: 100,
                pointerEvents: "auto" as const,
              };
            }

            // Off-stage (parked)
            return {
              x: offset < 0 ? -activeW / 2 - 240 : activeW / 2 + 240,
              y: -farH / 2,
              width: farW,
              height: farH,
              opacity: 0,
              zIndex: 0,
              pointerEvents: "none" as const,
            };
          };

          return (
            <motion.div
              key={virtualIndex}
              data-offset={offset}
              onClick={handleSelectCard}
              initial={false}
              animate={getVariant()}
              transition={TRANSITION_SPRING}
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                willChange: "transform",
              }}
              className={cn(
                "rounded-[28px] @[480px]:rounded-[32px] text-slate-900 dark:text-slate-50 shadow-[0_10px_30px_rgba(95,109,119,0.08),0_4px_12px_rgba(95,109,119,0.06)] dark:shadow-[0_6px_16px_rgba(0,0,0,0.22),0_2px_6px_rgba(0,0,0,0.14)] overflow-visible",
                SURFACE_BG,
                !isActive && "cursor-pointer"
              )}
            >
              {offset === -1 && (
                <div
                  aria-hidden="true"
                  className={cn(
                    "absolute top-0 bottom-0 flex items-center pointer-events-none z-[100]",
                    SURFACE_FILL,
                  )}
                  style={{
                    width: 22,
                    height: 42,
                    margin: "auto 0",
                    left: "calc(100% - 1px)",
                  }}
                >
                  <svg
                    viewBox="0 0 20 37.3338"
                    preserveAspectRatio="none"
                    className="size-full fill-current overflow-visible block"
                  >
                    <path d="M0 0C0 0 1.2422 13.5759 10 13.5759C18.7578 13.5759 20 0 20 0V37.3338C20 37.3338 18.7578 23.7578 10 23.7578C1.2422 23.7578 0 37.3338 0 37.3338V0Z" />
                  </svg>
                </div>
              )}

              {offset === 1 && (
                <div
                  aria-hidden="true"
                  className={cn(
                    "absolute top-0 bottom-0 flex items-center pointer-events-none z-[100]",
                    SURFACE_FILL,
                  )}
                  style={{
                    width: 22,
                    height: 42,
                    margin: "auto 0",
                    right: "calc(100% - 1px)",
                  }}
                >
                  <svg
                    viewBox="0 0 20 37.3338"
                    preserveAspectRatio="none"
                    className="size-full fill-current overflow-visible block"
                  >
                    <path d="M0 0C0 0 1.2422 13.5759 10 13.5759C18.7578 13.5759 20 0 20 0V37.3338C20 37.3338 18.7578 23.7578 10 23.7578C1.2422 23.7578 0 37.3338 0 37.3338V0Z" />
                  </svg>
                </div>
              )}

              {offset === -2 && showFar && (
                <div
                  aria-hidden="true"
                  className={cn(
                    "absolute top-0 bottom-0 flex items-center pointer-events-none z-[100]",
                    SURFACE_FILL,
                  )}
                  style={{
                    width: 18,
                    height: 28,
                    margin: "auto 0",
                    left: "calc(100% - 1px)",
                  }}
                >
                  <svg
                    viewBox="0 0 16 28"
                    preserveAspectRatio="none"
                    className="size-full fill-current overflow-visible block"
                  >
                    <path d="M0 0C0 0 0.993759 10.1818 8 10.1818C15.0062 10.1818 16 0 16 0V28C16 28 15.0062 17.8182 8 17.8182C0.993759 17.8182 0 28 0 28V0Z" />
                  </svg>
                </div>
              )}

              {offset === 2 && showFar && (
                <div
                  aria-hidden="true"
                  className={cn(
                    "absolute top-0 bottom-0 flex items-center pointer-events-none z-[100]",
                    SURFACE_FILL,
                  )}
                  style={{
                    width: 18,
                    height: 28,
                    margin: "auto 0",
                    right: "calc(100% - 1px)",
                  }}
                >
                  <svg
                    viewBox="0 0 16 28"
                    preserveAspectRatio="none"
                    className="size-full fill-current overflow-visible block"
                  >
                    <path d="M0 0C0 0 0.993759 10.1818 8 10.1818C15.0062 10.1818 16 0 16 0V28C16 28 15.0062 17.8182 8 17.8182C0.993759 17.8182 0 28 0 28V0Z" />
                  </svg>
                </div>
              )}

              <div
                className="size-full overflow-hidden relative"
                style={{ borderRadius: "inherit" }}
              >
                <motion.div
                  initial={false}
                  animate={{ opacity: isActive ? 0 : 1 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  className={cn(
                    "absolute inset-0 p-2",
                    isActive && "pointer-events-none"
                  )}
                >
                  <div className="size-full rounded-[20px] @[480px]:rounded-[24px] overflow-hidden bg-muted relative">
                    <Image
                      alt={item.alt || item.author || item.stat}
                      src={item.defaultImage}
                      fill
                      unoptimized
                      draggable={false}
                      style={{ objectFit: "cover" }}
                      className="size-full object-cover"
                    />
                  </div>
                </motion.div>

                <div
                  className="absolute"
                  style={{
                    left: "50%",
                    top: "50%",
                    width: activeW,
                    height: activeH,
                    transform: "translate(-50%, -50%)",
                  }}
                >
                  <motion.div
                    initial={false}
                    animate={{
                      opacity: isActive ? 1 : 0,
                      x: isActive ? 0 : offset < 0 ? -822 : 822,
                    }}
                    transition={TRANSITION_SPRING}
                    className={cn(
                      // Breakpoints match ResizeObserver tiers: mobile <768, tablet <1120, desktop ≥1120
                      // Breakpoints match resolveCarouselLayout tiers: mobile <640, tablet <980, desktop ≥980
                      "size-full flex flex-col @[640px]:flex-row p-4 @[480px]:p-5 @[640px]:p-6 @[980px]:p-7 gap-3 @[480px]:gap-4 @[640px]:gap-6",
                      !isActive && "pointer-events-none"
                    )}
                  >
                    <div className="flex flex-1 min-w-0 flex-col items-center justify-between gap-2 py-1 text-center font-sans @[480px]:gap-3 @[640px]:items-start @[640px]:text-start">
                      <h3
                        title={item.stat}
                        className="w-full text-lg font-bold leading-tight tracking-tight text-foreground @[480px]:text-2xl @[640px]:text-3xl @[980px]:text-4xl"
                      >
                        {item.stat}
                      </h3>

                      <div className="relative my-auto w-full min-w-0 py-1">
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute end-full top-0 hidden select-none pe-1 font-sans text-2xl text-foreground/40 @[480px]:text-3xl @[980px]:text-4xl @[640px]:inline"
                        >
                          “
                        </span>

                        <p className="font-sans text-xs leading-snug text-foreground/85 @[480px]:text-base @[640px]:text-lg">
                          “{item.quote}”
                        </p>
                      </div>

                      {(item.author || item.role) && (
                        <div className="flex w-full max-w-full min-w-0 items-center justify-center overflow-hidden @[640px]:items-start @[640px]:justify-start">
                          <div className="flex max-w-full min-w-0 flex-col items-center @[640px]:items-start">
                            {item.author ? (
                              <span className="w-fit inline-flex items-center justify-center rounded-[4px] font-medium py-1 px-2.5 text-[11px] @[480px]:text-xs bg-secondary text-secondary-foreground shrink-0 select-none">
                                <span className="whitespace-nowrap font-semibold">
                                  {item.author}
                                </span>
                              </span>
                            ) : null}

                            {item.author && item.role ? (
                              <div className="shrink-0 flex items-center justify-center @[640px]:justify-start px-3 h-[6px] -my-[1px] text-secondary relative z-10">
                                <svg
                                  className="block shrink-0 fill-current overflow-visible"
                                  preserveAspectRatio="none"
                                  viewBox="0 -2 14 12"
                                  width="14"
                                  height="10"
                                >
                                  <path d="M0 -2 V0 C0 0 5.09091 0.49688 5.09091 4 C5.09091 7.50312 0 8 0 8 V10 H14 V8 C14 8 8.90909 7.50312 8.90909 4 C8.90909 0.49688 14 0 14 0 V-2 Z" />
                                </svg>
                              </div>
                            ) : null}

                            {item.role ? (
                              <span className="w-fit inline-flex items-center justify-center rounded-[4px] font-medium py-1 px-2.5 text-[10px] @[480px]:text-xs bg-secondary text-muted-foreground max-w-full select-none">
                                <span title={item.role} className="truncate">
                                  {item.role}
                                </span>
                              </span>
                            ) : null}
                          </div>
                        </div>
                      )}
                    </div>

                    {isActive ? (
                      <button
                        type="button"
                        onClick={handleOpenFocusedImage}
                        aria-label={`View image: ${item.alt || item.author || item.stat}`}
                        className="relative shrink-0 overflow-hidden rounded-[18px] @[480px]:rounded-[22px] bg-muted w-full @[640px]:w-[clamp(140px,42%,330px)] flex-1 @[640px]:flex-initial @[640px]:h-full max-h-[200px] @[640px]:max-h-none cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      >
                        <Image
                          alt={item.alt || item.author || item.stat}
                          src={item.selectedImage}
                          fill
                          unoptimized
                          draggable={false}
                          style={{ objectFit: "cover" }}
                          className="size-full object-cover"
                        />
                      </button>
                    ) : (
                      <div className="relative shrink-0 overflow-hidden rounded-[18px] @[480px]:rounded-[22px] bg-muted w-full @[640px]:w-[clamp(140px,42%,330px)] flex-1 @[640px]:flex-initial @[640px]:h-full max-h-[200px] @[640px]:max-h-none">
                        <Image
                          alt={item.alt || item.author || item.stat}
                          src={item.selectedImage}
                          fill
                          unoptimized
                          draggable={false}
                          style={{ objectFit: "cover" }}
                          className="size-full object-cover"
                        />
                      </div>
                    )}
                  </motion.div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {activeItem?.selectedImage ? (
        <ImageViewerDialog
          open={imageViewerOpen}
          onOpenChange={setImageViewerOpen}
          src={activeItem.selectedImage}
          title={activeItem.alt || activeItem.author || activeItem.stat}
          caption={[activeItem.author, activeItem.role].filter(Boolean).join(" · ") || activeItem.stat}
        />
      ) : null}

      <div
        role="tablist"
        aria-label="Use cases"
        className="relative z-10 mt-5 flex flex-wrap items-center justify-center gap-2.5 px-4"
      >
        {items.map((item, idx) => {
          const isSelected = idx === activeIndex;

          return (
            <button
              key={`${item.id}-${idx}`}
              type="button"
              role="tab"
              data-index={idx}
              id={`carousel-tab-${idx}`}
              aria-controls="carousel-view-panel"
              onClick={handleSelectTab}
              aria-selected={isSelected}
              aria-label={`Use case ${idx + 1} of ${total}`}
              tabIndex={isSelected ? 0 : -1}
              className={cn(
                "shrink-0 rounded-full border-0 p-0 cursor-pointer transition-[width,background-color] duration-300 ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                isSelected
                  ? "h-2.5 w-10 overflow-hidden bg-slate-300 dark:bg-slate-600"
                  : "size-2.5 bg-slate-400 hover:bg-slate-500 dark:bg-slate-500 dark:hover:bg-slate-400"
              )}
            >
              {isSelected ? (
                <span
                  ref={progressBarRef}
                  className="block h-full rounded-full bg-blue-600 dark:bg-blue-500"
                  style={{ width: "12%" }}
                />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** @deprecated Prefer ConnectedCarousel */
export const CalendlyCarousel = ConnectedCarousel;
