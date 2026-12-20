"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import { ChevronDown, Loader2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import useMeasure from "react-use-measure";
import { useLanguageStore } from "@/stores/language.store";
import { isRTL } from "@/gradian-ui/shared/utils/translation-utils";

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

const SIZES = {
  sm: { height: 36, padX: 14, padOuter: 16, font: 13, chevron: 16, toggle: 34, spinner: 16 },
  // Aligns with form toolbar square/circle controls (`Button` h-10).
  // padOuter clears the pill curve so icon + label are not clipped.
  md: { height: 40, padX: 14, padOuter: 18, font: 13, chevron: 17, toggle: 38, spinner: 17 },
  lg: { height: 48, padX: 18, padOuter: 22, font: 14, chevron: 19, toggle: 46, spinner: 19 },
} as const;

// Solid matches app primary actions (slate pill + soft lift). Soft / outline
// stay quieter. Seam uses logical inline-start so RTL flips with `dir`.
const VARIANTS = {
  solid: {
    segment:
      "bg-slate-800 text-white shadow-sm hover:bg-slate-900 hover:shadow-md dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white dark:focus-visible:ring-slate-400",
    main: "",
    toggle: "border-s border-white/20 dark:border-slate-900/15",
    open: "bg-slate-900 shadow-md dark:bg-white",
  },
  soft: {
    segment: "bg-muted text-foreground hover:bg-neutral-200/70 dark:hover:bg-neutral-800",
    main: "",
    toggle: "border-s border-black/8 dark:border-white/8",
    open: "bg-neutral-200/70 dark:bg-neutral-800",
  },
  outline: {
    segment: "bg-background text-foreground shadow-[inset_0_0_0_1px_var(--border)] hover:bg-muted",
    main: "",
    toggle: "-ms-px",
    open: "bg-muted",
  },
} as const;

/** Keep the menu quietly rounded even when the button itself is a full pill. */
const DEFAULT_MENU_RADIUS = 18;

export type SplitButtonOption = {
  label: string;
  /** Leading icon in the menu (and optional cue). */
  icon?: ReactNode;
};

function normalizeOptions(options: Array<string | SplitButtonOption>): SplitButtonOption[] {
  return options.map((option) =>
    typeof option === "string" ? { label: option } : option,
  );
}

export type SplitButtonProps = {
  /** The actions the main button can run. The chosen one becomes its label. */
  options?: Array<string | SplitButtonOption>;
  /** Index of the option chosen at first. */
  defaultIndex?: number;
  /** Corner radius in px for the button segments. */
  radius?: number;
  /**
   * Corner radius for the dropdown menu (and menu items).
   * Independent of `radius` so pill buttons do not bubble the popover.
   */
  menuRadius?: number;
  /** Delay between menu items as they unfold, in seconds. */
  stagger?: number;
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  /** Which edge of the button the menu lines up with (logical start/end). */
  align?: "start" | "end";
  /** Open the menu below the button, or above it (e.g. in a footer). */
  side?: "bottom" | "top";
  /** Called with the chosen option when the main button is pressed. */
  onAction?: (option: string, index: number) => void;
  /** Called when a menu item is chosen. */
  onSelect?: (option: string, index: number) => void;
  /**
   * `replace` (default): menu pick becomes the main label.
   * `sticky`: main label stays on `defaultIndex`; menu picks only fire `onSelect`.
   */
  selectionMode?: "replace" | "sticky";
  /** Swaps the leading icon for a spinner; the label stays visible. */
  loading?: boolean;
  /** Disables both segments. */
  disabled?: boolean;
  className?: string;
};

export function SplitButton({
  options: optionsProp = ["Merge pull request", "Squash and merge", "Rebase and merge"],
  defaultIndex = 0,
  radius = 12,
  menuRadius = DEFAULT_MENU_RADIUS,
  stagger = 0.03,
  variant = "solid",
  size = "md",
  align = "end",
  side = "bottom",
  onAction,
  onSelect,
  selectionMode = "replace",
  loading = false,
  disabled = false,
  className,
}: SplitButtonProps) {
  const language = useLanguageStore((s) => s.language) ?? "en";
  const rtl = isRTL(language);
  const sticky = selectionMode === "sticky";
  const options = normalizeOptions(optionsProp);
  const [index, setIndex] = useState(defaultIndex);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const menuId = useId();
  const [labelRef, { width }] = useMeasure();

  const safeIndex = Math.min(
    sticky ? defaultIndex : index,
    Math.max(options.length - 1, 0),
  );
  const current = options[safeIndex]?.label ?? "";
  const currentIcon = options[safeIndex]?.icon;
  const menuCorner = Math.max(4, menuRadius);
  const itemCorner = Math.max(4, menuCorner - 2);
  const blocked = disabled || loading;

  const mainBorderRadius = rtl
    ? `0 ${radius}px ${radius}px 0`
    : `${radius}px 0 0 ${radius}px`;
  const toggleBorderRadius = rtl
    ? `${radius}px 0 0 ${radius}px`
    : `0 ${radius}px ${radius}px 0`;
  const menuOriginX = align === "end" ? (rtl ? "left" : "right") : rtl ? "right" : "left";

  useEffect(() => {
    if (!open) return;
    itemRefs.current[safeIndex]?.focus();
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, safeIndex]);

  useEffect(() => {
    if (blocked) setOpen(false);
  }, [blocked]);

  const close = () => {
    setOpen(false);
    toggleRef.current?.focus();
  };

  const choose = (i: number) => {
    const label = options[i]?.label ?? "";
    if (sticky) {
      onSelect?.(label, i);
      close();
      return;
    }
    if (i !== safeIndex) onSelect?.(label, i);
    setIndex(i);
    close();
  };

  const onMenuKeyDown = (e: KeyboardEvent) => {
    const items = itemRefs.current.filter(Boolean) as HTMLButtonElement[];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const focus = (i: number) => items[(i + items.length) % items.length]?.focus();
    if (e.key === "ArrowDown") focus(at + 1);
    else if (e.key === "ArrowUp") focus(at - 1);
    else if (e.key === "Home") focus(0);
    else if (e.key === "End") focus(items.length - 1);
    else if (e.key === "Escape" || e.key === "Tab") close();
    else return;
    e.preventDefault();
  };

  const v = VARIANTS[variant];
  const sz = SIZES[size];
  const segment = cn(
    "relative flex items-center outline-none transition-[background-color,box-shadow,color,transform] duration-200 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-slate-400/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    blocked ? "cursor-not-allowed opacity-60" : "cursor-pointer",
    v.segment,
  );
  const up = side === "top";
  const from = up ? 4 : -4;

  return (
    <div
      ref={rootRef}
      dir={rtl ? "rtl" : "ltr"}
      className={cn("relative inline-flex font-semibold tracking-tight", className)}
      style={{ fontSize: sz.font }}
    >
      <motion.button
        type="button"
        disabled={blocked}
        aria-busy={loading || undefined}
        onClick={() => {
          if (blocked) return;
          onAction?.(current, safeIndex);
        }}
        whileTap={blocked ? undefined : { scale: 0.98 }}
        // +2 avoids subpixel clip when measure rounds down under overflow-hidden.
        animate={{ width: width ? Math.ceil(width) + 2 : "auto" }}
        transition={{ duration: 0.22, ease: EASE_OUT }}
        style={{ height: sz.height, borderRadius: mainBorderRadius }}
        className={cn(segment, v.main, "overflow-hidden")}
      >
        <span
          ref={labelRef}
          className="relative flex w-max items-center justify-center gap-2 whitespace-nowrap"
          style={{
            // Outer edge is the pill curve; seam side stays tighter.
            paddingInlineStart: sz.padOuter,
            paddingInlineEnd: sz.padX,
          }}
        >
          {loading ? (
            <Loader2
              size={sz.spinner}
              strokeWidth={2.25}
              className="shrink-0 animate-spin"
              aria-hidden
            />
          ) : currentIcon ? (
            <span
              className="flex shrink-0 items-center justify-center [&_svg]:h-4 [&_svg]:w-4"
              style={{ width: sz.spinner, height: sz.spinner }}
              aria-hidden
            >
              {currentIcon}
            </span>
          ) : null}
          <span className="block leading-none">{current}</span>
        </span>
      </motion.button>

      <motion.button
        ref={toggleRef}
        type="button"
        disabled={blocked}
        aria-label="More options"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => {
          if (blocked) return;
          setOpen((o) => !o);
        }}
        onKeyDown={(e) => {
          if (blocked) return;
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        whileTap={blocked ? undefined : { scale: 0.94 }}
        style={{ height: sz.height, width: sz.toggle, borderRadius: toggleBorderRadius }}
        className={cn(
          segment,
          "justify-center",
          v.toggle,
          open && v.open,
        )}
      >
        <motion.span
          animate={{ rotate: (open ? 180 : 0) + (up ? 180 : 0) }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
          className="flex"
        >
          <ChevronDown size={sz.chevron} strokeWidth={2} />
        </motion.span>
      </motion.button>

      <AnimatePresence>
        {open && !blocked && (
          <motion.div
            id={menuId}
            role="menu"
            aria-label="Choose action"
            onKeyDown={onMenuKeyDown}
            initial={{ opacity: 0, y: from, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: from, scale: 0.98, transition: { duration: 0.12 } }}
            transition={{ duration: 0.16, ease: EASE_OUT }}
            style={{
              borderRadius: menuCorner,
              transformOrigin: `${up ? "bottom" : "top"} ${menuOriginX}`,
            }}
            className={cn(
              "absolute z-20 flex min-w-full w-max flex-col gap-0.5",
              up ? "bottom-full mb-2.5" : "top-full mt-2.5",
              align === "end" ? "end-0" : "start-0",
              "border border-slate-200/90 bg-white/95 p-1.5 shadow-[0_16px_40px_-16px_rgb(15_23_42/0.28),0_4px_12px_-4px_rgb(15_23_42/0.1)] backdrop-blur-sm dark:border-white/10 dark:bg-slate-950/95 dark:shadow-[0_16px_40px_-16px_rgb(0_0_0/0.75)]",
            )}
          >
            {options.map((option, i) => (
              <motion.button
                key={`${option.label}-${i}`}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                type="button"
                role="menuitem"
                tabIndex={-1}
                onClick={() => choose(i)}
                initial={{ opacity: 0, y: from }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, ease: EASE_OUT, delay: 0.03 + i * stagger }}
                style={{ borderRadius: itemCorner }}
                className={cn(
                  "flex min-h-9 cursor-pointer items-center gap-2.5 px-3.5 py-2 text-start text-[13px] font-medium outline-none transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:bg-slate-100 focus-visible:text-slate-900 dark:hover:bg-white/[0.07] dark:hover:text-white dark:focus-visible:bg-white/[0.07] dark:focus-visible:text-white",
                  i === safeIndex
                    ? "bg-slate-50 text-slate-900 dark:bg-white/[0.05] dark:text-white"
                    : "text-slate-600 dark:text-slate-300",
                )}
              >
                {option.icon ? (
                  <span
                    className="flex h-4 w-4 shrink-0 items-center justify-center text-current [&_svg]:h-4 [&_svg]:w-4"
                    aria-hidden
                  >
                    {option.icon}
                  </span>
                ) : null}
                <span className="min-w-0 flex-1">{option.label}</span>
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
