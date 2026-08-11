"use client";

import type { TagColor } from "@/lib/colors";
import { ROW_HEIGHT_PX, SLOT_WIDTH_PX } from "@/lib/layout";

type SlotCellProps = {
  filled: boolean;
  overdue: boolean;
  isHourStart: boolean;
  isCurrent: boolean;
  color: TagColor | null;
  label: string;
  onToggle: () => void;
};

export function SlotCell({
  filled,
  overdue,
  isHourStart,
  isCurrent,
  color,
  label,
  onToggle,
}: SlotCellProps) {
  let fillClass = "bg-canvas-soft/60 hover:bg-surface-2";
  if (filled && overdue) {
    fillClass = "slot-overdue";
  } else if (filled && color) {
    fillClass = color.cell;
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={filled}
      aria-label={label}
      style={{ width: SLOT_WIDTH_PX, height: ROW_HEIGHT_PX }}
      className={`flex-none border-b border-r border-line transition-colors ${
        isHourStart ? "border-l border-l-line" : ""
      } ${fillClass} ${isCurrent ? "ring-1 ring-inset ring-sky-400/70" : ""}`}
    />
  );
}
