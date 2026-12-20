"use client";

import React from "react";
import { cn } from "@/gradian-ui/shared/utils";
import { useTicketCardContext } from "./ticket-card-context";

export interface TicketCardHeaderProps {
  /** Icon to show in the header (e.g. CheckCircle from lucide-react). */
  icon?: React.ReactNode;
  /** Optional logo/content shown before title in compact row layout. */
  logo?: React.ReactNode;
  /** Optional content shown under title (e.g. GS1 badge). */
  titleMeta?: React.ReactNode;
  /** Optional badge/content shown at the end side of header. */
  badge?: React.ReactNode;
  /** Tailwind class for icon container/color (e.g. "text-primary", "bg-emerald-500/10"). */
  iconColor?: string;
  /** Main title. Omit to hide the heading (icon / titleMeta / badge still render). */
  title?: string;
  /** Optional description below the title. */
  description?: string;
  className?: string;
}

export function TicketCardHeader({
  icon,
  logo,
  titleMeta,
  badge,
  iconColor = "text-primary bg-primary/10",
  title,
  description,
  className,
}: TicketCardHeaderProps) {
  const { showActions } = useTicketCardContext();
  const hasTitleBlock = Boolean(title || titleMeta || description);

  return (
    <div
      className={cn(
        "border-b border-slate-200/70 p-3 dark:border-slate-700/60 sm:p-4",
        showActions && "pe-28",
        className
      )}
      data-ticket-card-header
      aria-labelledby={title ? "ticket-card-title" : undefined}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
          {logo && (
            <div className="flex shrink-0 items-center justify-center">
              {logo}
            </div>
          )}
          {icon && (
            <div
              className={cn(
                "shrink-0 rounded-2xl p-2 animate-in zoom-in-50 duration-300 sm:p-2.5",
                iconColor
              )}
            >
              <div className="[&>svg]:h-5 [&>svg]:w-5 sm:[&>svg]:h-6 sm:[&>svg]:w-6">
                {icon}
              </div>
            </div>
          )}
          {hasTitleBlock && (
            <div className="min-w-0 flex-1 text-start">
              {title ? (
                <h2
                  id="ticket-card-title"
                  className="text-start text-base font-semibold leading-tight text-foreground sm:text-lg"
                >
                  {title}
                </h2>
              ) : null}
              {titleMeta && <div className={cn(title ? "mt-1" : undefined)}>{titleMeta}</div>}
              {description && (
                <p className="mt-1 text-start text-xs text-muted-foreground sm:text-sm">{description}</p>
              )}
            </div>
          )}
        </div>
        {badge && (
          <div className="ms-2 flex max-w-[36%] shrink-0 items-center justify-end sm:ms-3 sm:max-w-[28%]">
            {badge}
          </div>
        )}
      </div>
    </div>
  );
}
