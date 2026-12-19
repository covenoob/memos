import { Tooltip } from "@usememos/ui";
import { memo, useMemo } from "react";
import { type ChineseHoliday, formatLunarDate } from "@/lib/chinese-calendar";
import { cn } from "@/lib/utils";
import { getChipClassName } from "./cellStyles";
import type { CalendarDayCell } from "./types";

export interface CalendarCellProps {
  day: CalendarDayCell;
  maxCount: number;
  tooltipText: string;
  holiday?: ChineseHoliday;
  onClick?: (date: string) => void;
}

/** The cell spans its whole column and takes the pointer; the chip inside it carries the fill. */
const CELL_CLASSES = "group/day flex w-full items-center justify-center select-none";

export const CalendarCell = memo(({ day, maxCount, tooltipText, holiday, onClick }: CalendarCellProps) => {
  const isInteractive = Boolean(onClick);
  const lunarLabel = useMemo(() => (day.isCurrentMonth ? formatLunarDate(day.date) : ""), [day.date, day.isCurrentMonth]);

  if (!day.isCurrentMonth) {
    return (
      <div className={cn(CELL_CLASSES, "cursor-default")}>
        <span className={getChipClassName(day, maxCount, false)}>{day.label}</span>
      </div>
    );
  }

  const holidayLabel = holiday ? `${holiday.name}（${holiday.isOffDay ? "休" : "班"}）` : undefined;
  const calendarDetail = lunarLabel ? (holidayLabel ? `农历${lunarLabel} · ${holidayLabel}` : `农历${lunarLabel}`) : holidayLabel;

  const button = (
    <button
      type="button"
      onClick={() => onClick?.(day.date)}
      tabIndex={isInteractive ? 0 : -1}
      aria-label={day.isSelected ? `${tooltipText} (selected)` : tooltipText}
      aria-current={day.isToday ? "date" : undefined}
      aria-disabled={!isInteractive}
      className={cn(CELL_CLASSES, "p-0 focus-visible:outline-none", isInteractive ? "cursor-pointer" : "cursor-default")}
    >
      <span className={cn(getChipClassName(day, maxCount, isInteractive), "relative")}>
        {day.label}
        {holiday?.isOffDay && (
          <span aria-hidden="true" className="pointer-events-none absolute -top-0.5 -end-0.5 size-1.5 rounded-full bg-mu-danger" />
        )}
      </span>
    </button>
  );

  return (
    <Tooltip.Root>
      <Tooltip.Trigger render={button} />
      <Tooltip.Popup side="top">
        <div className="flex flex-col gap-0.5 text-left">
          <span>{tooltipText}</span>
          {calendarDetail && <span className="opacity-80">{calendarDetail}</span>}
        </div>
      </Tooltip.Popup>
    </Tooltip.Root>
  );
});

CalendarCell.displayName = "CalendarCell";
