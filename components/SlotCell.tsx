"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import type { TagColor } from "@/lib/colors";
import { ROW_HEIGHT_PX, SLOT_WIDTH_PX } from "@/lib/layout";

export type SlotDragVisual = "source" | "ghost" | null;

type SlotCellProps = {
  filled: boolean;
  overdue: boolean;
  isHourStart: boolean;
  isCurrent: boolean;
  color: TagColor | null;
  label: string;
  dragVisual?: SlotDragVisual;
  onToggle: () => void;
  onSlotPointerDown?: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onSlotPointerMove?: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onSlotPointerUp?: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onSlotPointerCancel?: (event: ReactPointerEvent<HTMLButtonElement>) => void;
};

export function SlotCell({
  filled,
  overdue,
  isHourStart,
  isCurrent,
  color,
  label,
  dragVisual = null,
  onToggle,
  onSlotPointerDown,
  onSlotPointerMove,
  onSlotPointerUp,
  onSlotPointerCancel,
}: SlotCellProps) {
  let fillClass = "bg-canvas-soft/60 hover:bg-surface-2";
  if (filled && overdue) {
    fillClass = "slot-overdue";
  } else if (filled && color) {
    fillClass = color.cell;
  }

  let dragClass = "";
  if (dragVisual === "source") {
    dragClass = "opacity-30";
  } else if (dragVisual === "ghost") {
    dragClass = "bg-sky-400/40 ring-2 ring-inset ring-sky-200";
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      onPointerDown={onSlotPointerDown}
      onPointerMove={onSlotPointerMove}
      onPointerUp={onSlotPointerUp}
      onPointerCancel={onSlotPointerCancel}
      aria-pressed={filled}
      aria-label={label}
      style={{ width: SLOT_WIDTH_PX, height: ROW_HEIGHT_PX }}
      className={`slot-cell flex-none border-b border-r border-line transition-colors ${
        isHourStart ? "border-l border-l-line" : ""
      } ${fillClass} ${dragClass} ${isCurrent ? "ring-1 ring-inset ring-sky-400/70" : ""}`}
    />
  );
}
