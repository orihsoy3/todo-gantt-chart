"use client";

import {
  closestCenter,
  DndContext,
  DragOverlay,
  MeasuringFrequency,
  MeasuringStrategy,
  PointerSensor,
  useSensor,
  useSensors,
  type ClientRect,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from "react";
import type { TagColor } from "@/lib/colors";
import { LABEL_WIDTH_PX, ROW_HEIGHT_PX, SLOT_WIDTH_PX, GANTT_VIEWPORT_ROWS } from "@/lib/layout";
import type { TimelineSlot } from "@/lib/time";
import { getUsedTags } from "@/lib/todo-helpers";
import type { TimeSlotAssignment, Todo } from "@/lib/types";
import { useReorderListAutoScroll } from "@/lib/use-reorder-list-autoscroll";
import { TagLegend } from "./TagLegend";
import { TodoRow } from "./TodoRow";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";

export type GanttBoardHandle = {
  scrollToNow: () => void;
  revealTodo: (todoId: string) => void;
};

/**
 * 「今」ボタン押下時、現在時刻の線を表示領域のどの位置に置くか(0=左端、1=右端)。
 * 過去より未来を多めに見せたいので、中央(0.5)よりやや左寄りにする。
 */
const NOW_LINE_POSITION_RATIO = 0.35;

function measureGanttRowLabel(element: HTMLElement): ClientRect {
  const label = element.firstElementChild as HTMLElement | null;
  const rect = (label ?? element).getBoundingClientRect();
  return {
    width: rect.width,
    height: rect.height,
    top: rect.top,
    left: rect.left,
    right: rect.right,
    bottom: rect.bottom,
  };
}

const GANTT_DND_MEASURING = {
  draggable: {
    measure: measureGanttRowLabel,
  },
  droppable: {
    strategy: MeasuringStrategy.WhileDragging,
    frequency: MeasuringFrequency.Optimized,
    measure: measureGanttRowLabel,
  },
};

type GanttBoardProps = {
  todos: Todo[];
  highlightedTodoId: string | null;
  timeline: TimelineSlot[];
  slots: TimeSlotAssignment[];
  now: Date;
  currentIndex: number;
  getTagColor: (tag: string) => TagColor;
  onToggleSlot: (todoId: string, slotStartIso: string) => void;
  onComplete: (todoId: string) => void;
  onReorder: (newOrder: Todo[]) => void;
  onMoveBlock: (todoId: string, oldSlotIsos: string[], newSlotIsos: string[]) => void;
};

function TimeAxisRow({
  timeline,
  stickyClass,
  axis,
}: {
  timeline: TimelineSlot[];
  stickyClass: string;
  axis: "top" | "bottom";
}) {
  return (
    <div data-gantt-axis={axis} className={`flex bg-surface shadow-sm ${stickyClass}`}>
      <div
        style={{ width: LABEL_WIDTH_PX, height: ROW_HEIGHT_PX }}
        className="sticky left-0 z-[60] flex-none border-b border-r border-line bg-surface"
      />
      {timeline.map((slot) => (
        <div
          key={slot.start.toISOString()}
          style={{ width: SLOT_WIDTH_PX, height: ROW_HEIGHT_PX }}
          className={`flex flex-none items-center justify-center border-b border-line bg-surface text-[11px] text-muted ${
            slot.isHourStart ? "border-l-2 border-l-line-strong font-medium text-ink" : ""
          } ${slot.isNewDay ? "bg-sky-50 text-accent" : ""}`}
        >
          {slot.isHourStart ? slot.label : ""}
        </div>
      ))}
    </div>
  );
}

export const GanttBoard = forwardRef<GanttBoardHandle, GanttBoardProps>(function GanttBoard(
  {
    todos,
    highlightedTodoId,
    timeline,
    slots,
    now,
    currentIndex,
    getTagColor,
    onToggleSlot,
    onComplete,
    onReorder,
    onMoveBlock,
  },
  ref,
) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const usedTags = useMemo(() => getUsedTags(todos), [todos]);
  const sensors = useSensors(
    // Pointer 1本。TouchSensorを重ねるとマウス/タッチの二重発火で掴み始めが遅れる
    useSensor(PointerSensor),
  );

  const [activeTodoId, setActiveTodoId] = useState<string | null>(null);
  const isReorderingRows = activeTodoId !== null;
  const pointerYRef = useRef<number | null>(null);
  useReorderListAutoScroll(scrollRef, isReorderingRows, pointerYRef);
  const activeTodo = useMemo(
    () => todos.find((todo) => todo.id === activeTodoId) ?? null,
    [activeTodoId, todos],
  );

  const readClientY = (event: Event) => {
    if ("clientY" in event && typeof event.clientY === "number") return event.clientY;
    if ("touches" in event) {
      const touch = (event as TouchEvent).touches[0] ?? (event as TouchEvent).changedTouches[0];
      if (touch) return touch.clientY;
    }
    return null;
  };

  const handleDragStart = (event: DragStartEvent) => {
    pointerYRef.current = readClientY(event.activatorEvent);
    setActiveTodoId(String(event.active.id));
  };

  const stopReordering = () => {
    pointerYRef.current = null;
    setActiveTodoId(null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    stopReordering();
    if (!over || active.id === over.id) return;
    const oldIndex = todos.findIndex((todo) => todo.id === active.id);
    const newIndex = todos.findIndex((todo) => todo.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    onReorder(arrayMove(todos, oldIndex, newIndex));
  };

  const getNowScrollLeft = (el: HTMLDivElement) => {
    // 左側はsticky列(LABEL_WIDTH_PX)に隠れて時間軸が見えないため、
    // 実際にスロットが見える幅(usableWidth)を基準に位置を計算する。
    const usableWidth = Math.max(el.clientWidth - LABEL_WIDTH_PX, SLOT_WIDTH_PX);
    const target = (currentIndex + 0.5) * SLOT_WIDTH_PX - usableWidth * NOW_LINE_POSITION_RATIO;
    return Math.max(0, target);
  };

  useImperativeHandle(ref, () => ({
    scrollToNow: () => {
      const el = scrollRef.current;
      if (!el) return;
      el.scrollTo({ left: getNowScrollLeft(el), behavior: "smooth" });
    },
    revealTodo: (todoId: string) => {
      const el = scrollRef.current;
      if (!el) return;
      const row = Array.from(el.querySelectorAll<HTMLElement>("[data-todo-id]")).find(
        (candidate) => candidate.dataset.todoId === todoId,
      );
      if (!row) return;

      const rowRect = row.getBoundingClientRect();
      const containerRect = el.getBoundingClientRect();
      const targetTop = Math.max(
        0,
        el.scrollTop + rowRect.top - containerRect.top - ROW_HEIGHT_PX,
      );
      el.scrollTo({ left: getNowScrollLeft(el), top: targetTop, behavior: "smooth" });
    },
  }));

  const currentSlot = timeline[currentIndex];
  const progress = currentSlot
    ? (now.getTime() - currentSlot.start.getTime()) / (30 * 60_000)
    : 0;
  const nowLinePx = (currentIndex + progress) * SLOT_WIDTH_PX;

  return (
    <section className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex items-center justify-between gap-3 px-4 pt-3 text-xs text-muted sm:px-5">
        <span>
          タイムライン(30分刻み・今日+明日)。塗りマスを長押しするとまとめてスライドできます(スマホも長押し)
        </span>
        <span className="flex flex-none items-center gap-1">
          横にスクロールできます
          <span aria-hidden>→</span>
        </span>
      </div>
      <div
        ref={scrollRef}
        className={`scrollbar-thin mt-2 isolate overflow-x-auto overflow-y-auto ${
          isReorderingRows ? "gantt-reorder-lock" : ""
        }`}
        style={{ maxHeight: GANTT_VIEWPORT_ROWS * ROW_HEIGHT_PX }}
      >
        <div className="relative w-max">
          <TimeAxisRow axis="top" timeline={timeline} stickyClass="sticky top-0 z-50" />

          <div className="relative">
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              modifiers={[restrictToVerticalAxis]}
              measuring={GANTT_DND_MEASURING}
              onDragStart={handleDragStart}
              onDragAbort={stopReordering}
              onDragCancel={stopReordering}
              onDragEnd={handleDragEnd}
              autoScroll={false}
            >
              <SortableContext
                items={todos.map((todo) => todo.id)}
                strategy={verticalListSortingStrategy}
              >
                {todos.map((todo) => (
                  <TodoRow
                    key={todo.id}
                    todo={todo}
                    isHighlighted={todo.id === highlightedTodoId}
                    timeline={timeline}
                    slots={slots}
                    now={now}
                    currentIndex={currentIndex}
                    getTagColor={getTagColor}
                    onToggleSlot={onToggleSlot}
                    onComplete={onComplete}
                    onMoveBlock={onMoveBlock}
                  />
                ))}
              </SortableContext>
              <DragOverlay dropAnimation={null} zIndex={80}>
                {activeTodo ? (
                  <TodoRowDragOverlay todo={activeTodo} getTagColor={getTagColor} />
                ) : null}
              </DragOverlay>
            </DndContext>
            <div
              className="pointer-events-none absolute inset-y-0 z-[1] overflow-hidden"
              style={{ left: LABEL_WIDTH_PX, right: 0 }}
              aria-hidden
            >
              <div
                className="absolute top-0 bottom-0 border-l-2 border-dashed border-now"
                style={{ left: nowLinePx }}
              />
            </div>
          </div>

          <TimeAxisRow axis="bottom" timeline={timeline} stickyClass="sticky bottom-0 z-50" />
        </div>
      </div>
      <TagLegend tags={usedTags} getTagColor={getTagColor} />
    </section>
  );
});
