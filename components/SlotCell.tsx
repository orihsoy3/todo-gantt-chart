"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import type { TagColor } from "@/lib/colors";
import { ROW_HEIGHT_PX, SLOT_WIDTH_PX } from "@/lib/layout";

export type SlotDragVisual = "source" | "ghost" | null;

/** タグ未設定のToDoでも塗りが分かるよう、淡いアクセントで埋める */
const UNTAGGED_FILL = "bg-sky-100";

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
  let fillClass = "bg-white hover:bg-surface-2";
  if (filled && overdue) {
    fillClass = "slot-overdue";
  } else if (filled && color) {
    fillClass = `${color.cell} ${color.border} border`;
  } else if (filled) {
    fillClass = `${UNTAGGED_FILL} border border-sky-200`;
  }

  let dragClass = "";
  if (dragVisual === "source") {
    dragClass = "opacity-30";
  } else if (dragVisual === "ghost") {
    dragClass = "bg-sky-200/70 ring-2 ring-inset ring-now";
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
        filled ? "slot-cell-filled" : ""
      } ${dragVisual ? "slot-cell-dragging" : ""} ${
        isHourStart ? "border-l-2 border-l-line-strong" : ""
      } ${fillClass} ${dragClass} ${isCurrent ? "ring-1 ring-inset ring-now/80" : ""}`}
    />
  );
}
