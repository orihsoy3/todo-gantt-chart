"use client";

import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import type { TagColor } from "@/lib/colors";
import { LABEL_WIDTH_PX, ROW_HEIGHT_PX, SLOT_WIDTH_PX } from "@/lib/layout";
import type { TimelineSlot } from "@/lib/time";
import { getUsedTags } from "@/lib/todo-helpers";
import type { TimeSlotAssignment, Todo } from "@/lib/types";
import { TagLegend } from "./TagLegend";
import { TodoRow } from "./TodoRow";

export type GanttBoardHandle = {
  scrollToNow: () => void;
};

type GanttBoardProps = {
  todos: Todo[];
  timeline: TimelineSlot[];
  slots: TimeSlotAssignment[];
  now: Date;
  currentIndex: number;
  getTagColor: (tag: string) => TagColor;
  onToggleSlot: (todoId: string, slotStartIso: string) => void;
  onComplete: (todoId: string) => void;
};

export const GanttBoard = forwardRef<GanttBoardHandle, GanttBoardProps>(function GanttBoard(
  { todos, timeline, slots, now, currentIndex, getTagColor, onToggleSlot, onComplete },
  ref,
) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const usedTags = useMemo(() => getUsedTags(todos), [todos]);

  useImperativeHandle(ref, () => ({
    scrollToNow: () => {
      const el = scrollRef.current;
      if (!el) return;
      const target =
        currentIndex * SLOT_WIDTH_PX - el.clientWidth / 2 + SLOT_WIDTH_PX / 2;
      el.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
    },
  }));

  const currentSlot = timeline[currentIndex];
  const progress = currentSlot
    ? (now.getTime() - currentSlot.start.getTime()) / (30 * 60_000)
    : 0;
  const nowLinePx = (currentIndex + progress) * SLOT_WIDTH_PX;

  return (
    <section className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex items-center justify-between px-4 pt-3 text-xs text-muted sm:px-5">
        <span>タイムライン(30分刻み・今日+明日)</span>
        <span className="flex items-center gap-1">
          横にスクロールできます
          <span aria-hidden>→</span>
        </span>
      </div>
      <div
        ref={scrollRef}
        className="scrollbar-thin mt-2 overflow-x-auto overflow-y-auto"
        style={{ maxHeight: 12 * ROW_HEIGHT_PX }}
      >
        <div className="relative w-max">
          {/* ヘッダー行: 時刻ラベル(sticky top) */}
          <div className="sticky top-0 z-20 flex bg-surface-2">
            <div
              style={{ width: LABEL_WIDTH_PX, height: ROW_HEIGHT_PX }}
              className="sticky left-0 z-30 flex-none border-b border-r border-line bg-surface-2"
            />
            {timeline.map((slot) => (
              <div
                key={slot.start.toISOString()}
                style={{ width: SLOT_WIDTH_PX, height: ROW_HEIGHT_PX }}
                className={`flex flex-none items-center justify-center border-b border-line text-[11px] text-muted ${
                  slot.isHourStart ? "border-l border-l-line font-medium text-ink" : ""
                } ${slot.isNewDay ? "bg-accent/10 text-indigo-200" : ""}`}
              >
                {slot.isHourStart ? slot.label : ""}
              </div>
            ))}
          </div>

          {/* ToDo行 */}
          <div className="relative">
            {todos.map((todo) => (
              <TodoRow
                key={todo.id}
                todo={todo}
                timeline={timeline}
                slots={slots}
                now={now}
                currentIndex={currentIndex}
                getTagColor={getTagColor}
                onToggleSlot={onToggleSlot}
                onComplete={onComplete}
              />
            ))}
            {/* 現在時刻の線 */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 z-10 border-l-2 border-dashed border-sky-400"
              style={{ left: LABEL_WIDTH_PX + nowLinePx }}
              aria-hidden
            />
          </div>
        </div>
      </div>
      <TagLegend tags={usedTags} getTagColor={getTagColor} />
    </section>
  );
});
