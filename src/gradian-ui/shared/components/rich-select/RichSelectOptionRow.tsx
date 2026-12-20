import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type RichSelectOptionRowVariant = "option" | "value";

export type RichSelectOptionRowProps = {
  /** Left adornment (status LED, icon, …). */
  leading?: ReactNode;
  /** Primary label. */
  title: ReactNode;
  /** Secondary line (id, mono metadata). Shown for `option`; hidden on `value` unless `showSubtitleInValue`. */
  subtitle?: ReactNode;
  /** Right adornment (badge, chips). */
  trailing?: ReactNode;
  /**
   * `option` — two-line dropdown row.
   * `value` — compact single-line trigger content.
   */
  variant?: RichSelectOptionRowVariant;
  /** When `variant="value"`, still show subtitle (defaults false). */
  showSubtitleInValue?: boolean;
  className?: string;
  titleClassName?: string;
  subtitleClassName?: string;
};

/**
 * Presentational rich option / value layout for searchable selects.
 * Domain-agnostic — pass any leading/title/subtitle/trailing content.
 */
export function RichSelectOptionRow({
  leading,
  title,
  subtitle,
  trailing,
  variant = "option",
  showSubtitleInValue = false,
  className,
  titleClassName,
  subtitleClassName,
}: RichSelectOptionRowProps) {
  const showSubtitle =
    Boolean(subtitle) && (variant === "option" || showSubtitleInValue);

  if (variant === "value") {
    return (
      <span className={cn("flex min-w-0 items-center gap-2.5", className)}>
        {leading}
        <span
          className={cn(
            "min-w-0 truncate font-medium text-foreground",
            titleClassName,
          )}
        >
          {title}
        </span>
        {showSubtitle ? (
          <span
            className={cn(
              "hidden min-w-0 truncate font-mono text-[11px] text-slate-500 sm:inline dark:text-zinc-400",
              subtitleClassName,
            )}
          >
            {subtitle}
          </span>
        ) : null}
        {trailing}
      </span>
    );
  }

  const hasLeading = leading != null;
  const hasTrailing = trailing != null;

  return (
    <span
      className={cn(
        "grid min-w-0 items-center gap-3",
        hasLeading && hasTrailing && "grid-cols-[auto_minmax(0,1fr)_auto]",
        hasLeading && !hasTrailing && "grid-cols-[auto_minmax(0,1fr)]",
        !hasLeading && hasTrailing && "grid-cols-[minmax(0,1fr)_auto]",
        !hasLeading && !hasTrailing && "grid-cols-[minmax(0,1fr)]",
        className,
      )}
    >
      {hasLeading ? leading : null}
      <span className="min-w-0">
        <span
          className={cn(
            "block truncate font-medium text-slate-900 dark:text-zinc-50",
            titleClassName,
          )}
        >
          {title}
        </span>
        {showSubtitle ? (
          <span
            className={cn(
              "mt-0.5 block truncate font-mono text-[11px] text-slate-500 dark:text-zinc-400",
              subtitleClassName,
            )}
          >
            {subtitle}
          </span>
        ) : null}
      </span>
      {hasTrailing ? trailing : null}
    </span>
  );
}
