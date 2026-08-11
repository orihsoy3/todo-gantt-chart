"use client";

import type { TagColor } from "@/lib/colors";
import { LABEL_WIDTH_PX, ROW_HEIGHT_PX } from "@/lib/layout";
import { isSlotOverdue, type TimelineSlot } from "@/lib/time";
import { isSlotFilled } from "@/lib/todo-helpers";
import type { TimeSlotAssignment, Todo } from "@/lib/types";
import { SlotCell } from "./SlotCell";

type TodoRowProps = {
  todo: Todo;
  timeline: TimelineSlot[];
  slots: TimeSlotAssignment[];
  now: Date;
  currentIndex: number;
  getTagColor: (tag: string) => TagColor;
  onToggleSlot: (todoId: string, slotStartIso: string) => void;
  onComplete: (todoId: string) => void;
};

export function TodoRow({
  todo,
  timeline,
  slots,
  now,
  currentIndex,
  getTagColor,
  onToggleSlot,
  onComplete,
}: TodoRowProps) {
  const primaryColor = todo.tags[0] ? getTagColor(todo.tags[0]) : null;

  return (
    <div className="flex">
      <div
        style={{ width: LABEL_WIDTH_PX, height: ROW_HEIGHT_PX }}
        className="sticky left-0 z-10 flex flex-none items-center gap-1 border-b border-r border-line bg-surface-2 px-2"
      >
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink" title={todo.title}>
          {todo.title}
        </span>
        <button
          type="button"
          onClick={() => onComplete(todo.id)}
          aria-label={`${todo.title}を完了にする`}
          title="完了"
          className="flex h-8 w-8 flex-none items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-400/10 text-sm font-bold text-emerald-200 transition-colors hover:bg-emerald-400/20"
        >
          ✓
        </button>
      </div>
      {timeline.map((slot) => {
        const iso = slot.start.toISOString();
        const filled = isSlotFilled(todo.id, iso, slots);
        const overdue = filled && isSlotOverdue(slot.start, now);
        return (
          <SlotCell
            key={iso}
            filled={filled}
            overdue={overdue}
            isHourStart={slot.isHourStart}
            isCurrent={slot.index === currentIndex}
            color={primaryColor}
            label={`${todo.title} ${slot.label}`}
            onToggle={() => onToggleSlot(todo.id, iso)}
          />
        );
      })}
    </div>
  );
}
