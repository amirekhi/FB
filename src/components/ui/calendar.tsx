"use client";

import * as React from "react";
import { useMemo } from "react";
import type { VariantProps } from "class-variance-authority";
import { DayPicker, getDefaultClassNames } from "react-day-picker";
import type { CalendarWeek, DayButtonProps } from "react-day-picker";
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import "react-day-picker/style.css";

const defaultClassNames = getDefaultClassNames();

export type CalendarProps = React.ComponentProps<typeof DayPicker> & {
  buttonVariant?: VariantProps<typeof buttonVariants>["variant"];
};

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  fixedWeeks = true,
  captionLayout = "label",
  buttonVariant = "ghost",
  formatters,
  components,
  locale,
  dir,
  numberOfMonths = 1,
  dateLib,
  ...props
}: CalendarProps) {
  const isMultiMonth = numberOfMonths >= 2;

  /** Native <button> + buttonVariants: avoids Radix Slot + heavy <Button> per day cell (major interaction cost). */
  const CalendarDayButton = React.useMemo(() => {
    function DayButtonImpl({ className, day, modifiers, ...rest }: DayButtonProps) {
      const isSelectedSingle =
        modifiers.selected &&
        !modifiers.range_start &&
        !modifiers.range_end &&
        !modifiers.range_middle;
      const isToday = modifiers.today ?? false;
      const isOutside = Boolean(modifiers.outside);
      // Today chrome must not override a selected day.
      const showTodayStyle =
        isToday &&
        !isSelectedSingle &&
        !isOutside &&
        !modifiers.range_start &&
        !modifiers.range_end &&
        !modifiers.range_middle;

      return (
        <button
          type="button"
          data-day={day.date.toISOString()}
          data-selected-single={isSelectedSingle}
          data-outside={isOutside || undefined}
          data-range-start={modifiers.range_start}
          data-range-end={modifiers.range_end}
          data-range-middle={modifiers.range_middle}
          className={cn(
            buttonVariants({ variant: buttonVariant, size: "icon" }),
            "aspect-square size-auto w-full min-w-0 font-normal text-sm rounded-full",
            "hover:bg-slate-100 dark:hover:bg-slate-700",
            "focus:!ring-0 focus:!border-0 focus-visible:!ring-0 focus-visible:!border-0",
            "data-[selected-single=true]:!rounded-full data-[selected-single=true]:!bg-slate-900 data-[selected-single=true]:!text-white data-[selected-single=true]:!ring-0 data-[selected-single=true]:!border-0 data-[selected-single=true]:font-medium",
            "data-[selected-single=true]:hover:!bg-slate-800 data-[selected-single=true]:dark:!bg-slate-100 data-[selected-single=true]:dark:!text-slate-900 data-[selected-single=true]:dark:hover:!bg-white",
            "data-[range-middle=true]:bg-slate-100 data-[range-middle=true]:text-slate-800 dark:data-[range-middle=true]:bg-slate-700/50 dark:data-[range-middle=true]:text-slate-100",
            // Logical radius so range caps flip correctly in RTL (start = inline-start, end = inline-end).
            "data-[range-start=true]:!rounded-s-full data-[range-start=true]:!rounded-e-none data-[range-start=true]:!bg-slate-900 data-[range-start=true]:!text-white data-[range-start=true]:!ring-0 data-[range-start=true]:!border-0",
            "data-[range-start=true]:hover:!bg-slate-800 data-[range-start=true]:dark:!bg-slate-100 data-[range-start=true]:dark:!text-slate-900 data-[range-start=true]:dark:hover:!bg-white",
            "data-[range-end=true]:!rounded-e-full data-[range-end=true]:!rounded-s-none data-[range-end=true]:!bg-slate-900 data-[range-end=true]:!text-white data-[range-end=true]:!ring-0 data-[range-end=true]:!border-0",
            "data-[range-end=true]:hover:!bg-slate-800 data-[range-end=true]:dark:!bg-slate-100 data-[range-end=true]:dark:!text-slate-900 data-[range-end=true]:dark:hover:!bg-white",
            "data-[range-start=true]:data-[range-end=true]:!rounded-full",
            "data-[range-middle=true]:rounded-none",
            // Prev/next month days — lighter than in-month dates (button text was overriding cell `outside`).
            isOutside &&
              !isSelectedSingle &&
              !modifiers.range_start &&
              !modifiers.range_end &&
              !modifiers.range_middle &&
              "!text-slate-400 dark:!text-slate-500 opacity-70 hover:!text-slate-500 dark:hover:!text-slate-400",
            showTodayStyle &&
              "!rounded-full font-semibold text-slate-800 dark:text-slate-100 ring-2 ring-slate-300 dark:ring-slate-500 bg-slate-50 dark:bg-slate-700/40 hover:bg-slate-100 dark:hover:bg-slate-700/60",
            defaultClassNames.day,
            className
          )}
          {...rest}
        />
      );
    }
    return DayButtonImpl;
  }, [buttonVariant]);

  /** Keep a 6-row grid; trailing weeks with no in-month days render as empty cells. */
  const CalendarPaddingWeek = React.useMemo(() => {
    function WeekImpl({
      week,
      className: weekClassName,
      ...weekProps
    }: React.HTMLAttributes<HTMLTableRowElement> & { week: CalendarWeek }) {
      const isEmptyPaddingWeek =
        week.days.length > 0 && week.days.every((day) => day.outside);
      return (
        <tr
          className={cn(
            weekClassName,
            isEmptyPaddingWeek && "pointer-events-none [&>td]:invisible"
          )}
          {...weekProps}
        />
      );
    }
    return WeekImpl;
  }, []);

  const mergedFormatters = useMemo(
    () => ({
      ...formatters,
      formatMonthDropdown: (month: Date, dateLibArg?: typeof dateLib) => {
        const lib = dateLibArg ?? dateLib;
        if (lib?.format) return lib.format(month, "LLLL");
        return month.toLocaleString(locale?.code ?? "default", { month: "long" });
      },
      formatYearDropdown: (year: Date, dateLibArg?: typeof dateLib) => {
        const lib = dateLibArg ?? dateLib;
        if (lib?.format) return lib.format(year, "yyyy");
        return String(year.getFullYear());
      },
    }),
    [dateLib, locale?.code, formatters]
  );

  return (
    <DayPicker
      {...props}
      showOutsideDays={showOutsideDays}
      fixedWeeks={fixedWeeks}
      dir={dir}
      locale={locale}
      numberOfMonths={numberOfMonths}
      {...(dateLib && { dateLib, numerals: props.numerals ?? "arabext" })}
      className={cn(
        "rounded-lg !bg-white dark:!bg-slate-800 p-2 [--rdp-day_button-border-radius:9999px] [--rdp-selected-border:2px_solid_transparent]",
        // Multi-month pickers need taller cells so two months don’t feel cramped.
        isMultiMonth
          ? "[--rdp-day-width:2.5rem] [--rdp-day-height:2.5rem] [--rdp-day_button-width:2.5rem] [--rdp-day_button-height:2.5rem] [--rdp-months-gap:2.25rem]"
          : "[--rdp-day-width:2.25rem] [--rdp-day-height:2.25rem] [--rdp-day_button-width:2.25rem] [--rdp-day_button-height:2.25rem]",
        "rtl:[.rdp-button_next>svg]:rotate-180",
        "rtl:[.rdp-button_previous>svg]:rotate-180",
        className
      )}
      captionLayout={captionLayout}
      formatters={mergedFormatters}
      classNames={{
        root: cn("w-fit !bg-white dark:!bg-slate-800 [--rdp-day_button-border-radius:9999px]", defaultClassNames.root),
        months: cn(
          "flex gap-1.5 relative",
          isMultiMonth ? "flex-row flex-nowrap" : "flex-col sm:flex-row",
          defaultClassNames.months
        ),
        month: cn(
          "flex flex-col gap-1",
          isMultiMonth ? "min-w-[12rem] flex-1" : "w-full",
          defaultClassNames.month
        ),
        nav: cn(
          "flex items-center gap-1 w-full absolute top-0 inset-x-0 justify-between",
          defaultClassNames.nav
        ),
        button_previous: cn(
          defaultClassNames.button_previous,
          "relative z-10 size-7 rounded p-0 aria-disabled:opacity-50"
        ),
        button_next: cn(
          defaultClassNames.button_next,
          "relative z-10 size-7 rounded p-0 aria-disabled:opacity-50"
        ),
        month_caption: cn(
          // Center each month title in its pane; outer padding clears absolute nav buttons.
          "flex items-center justify-center h-8 w-full px-8 gap-2 text-center",
          defaultClassNames.month_caption
        ),
        dropdowns: cn(
          "w-full flex items-center justify-center gap-2 flex-wrap",
          defaultClassNames.dropdowns
        ),
        dropdown_root: cn(
          defaultClassNames.dropdown_root,
          // Transparent shell when a custom Dropdown (form Select) is used — Select owns LanguageSelector-like chrome.
          "relative flex items-center justify-center min-h-0 min-w-0 p-0 border-0 bg-transparent shadow-none cursor-pointer",
          // Native <select> fallback (no custom Dropdown): match form Select / LanguageSelector radius.
          "has-[select]:min-h-8 has-[select]:min-w-[4.5rem] has-[select]:gap-1.5 has-[select]:px-3 has-[select]:py-1.5 has-[select]:rounded-full has-[select]:border has-[select]:border-slate-300 has-[select]:bg-white dark:has-[select]:border-slate-600 dark:has-[select]:bg-slate-800 has-[select]:shadow-none has-[select]:text-sm has-[select]:hover:bg-slate-50 dark:has-[select]:hover:bg-slate-700"
        ),
        dropdown: cn(
          "absolute inset-0 opacity-0 cursor-pointer w-full text-slate-900 [color-scheme:light] dark:text-slate-100 dark:[color-scheme:dark]",
          defaultClassNames.dropdown
        ),
        caption_label: cn(
          defaultClassNames.caption_label,
          // Do not stretch full-width — that start-aligns label text and breaks dual-month centering.
          "select-none font-medium text-sm text-slate-900 dark:text-slate-50 pointer-events-none text-center"
        ),
        chevron: cn(
          defaultClassNames.chevron,
          "size-4 shrink-0 fill-transparent text-slate-500 dark:text-slate-400 pointer-events-none"
        ),
        month_grid: cn("w-full border-collapse", defaultClassNames.month_grid),
        weekdays: cn("flex", defaultClassNames.weekdays),
        weekday: cn(
          "text-muted-foreground rounded flex-1 font-normal text-xs select-none",
          defaultClassNames.weekday
        ),
        week: cn("flex w-full mt-0.5", defaultClassNames.week),
        week_number_header: cn(
          "select-none w-5",
          defaultClassNames.week_number_header
        ),
        week_number: cn(
          "text-xs select-none text-muted-foreground",
          defaultClassNames.week_number
        ),
        day: cn(
          "relative w-full h-full p-0 text-center aspect-square select-none",
          defaultClassNames.day
        ),
        range_start: cn(
          "rounded-s-full rounded-e-none bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900 !ring-0 !border-0",
          "[&.rdp-range_end]:rounded-full",
          defaultClassNames.range_start
        ),
        range_middle: cn(
          "rounded-none bg-slate-100 text-slate-800 dark:bg-slate-700/50 dark:text-slate-100",
          defaultClassNames.range_middle
        ),
        range_end: cn(
          "rounded-e-full rounded-s-none bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900 !ring-0 !border-0",
          "[&.rdp-range_start]:rounded-full",
          defaultClassNames.range_end
        ),
        today: cn("rounded-full", defaultClassNames.today),
        outside: cn(
          "text-slate-400 dark:text-slate-500 opacity-70 aria-selected:text-slate-400 dark:aria-selected:text-slate-500",
          defaultClassNames.outside
        ),
        disabled: cn(
          "text-muted-foreground opacity-50",
          defaultClassNames.disabled
        ),
        hidden: cn("invisible", defaultClassNames.hidden),
        ...classNames,
      }}
      components={{
        Chevron: ({ className: chevronClassName, orientation, ...rest }) => {
          const iconClass = cn("size-4 fill-transparent", chevronClassName);
          if (orientation === "left") {
            return <ChevronLeftIcon className={iconClass} {...rest} />;
          }
          if (orientation === "right") {
            return <ChevronRightIcon className={iconClass} {...rest} />;
          }
          if (orientation === "down") {
            return <ChevronDownIcon className={iconClass} {...rest} />;
          }
          return (
            <ChevronDownIcon
              className={cn("size-4 rotate-180 fill-transparent", chevronClassName)}
              {...rest}
            />
          );
        },
        DayButton: CalendarDayButton,
        WeekNumber: ({ children, ...rest }) => (
          <td {...rest}>
            <div className="flex size-8 items-center justify-center text-center">
              {children}
            </div>
          </td>
        ),
        ...components,
        Week: CalendarPaddingWeek,
      }}
    />
  );
}

Calendar.displayName = "Calendar";

export { Calendar };
