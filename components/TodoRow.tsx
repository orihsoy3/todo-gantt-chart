"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { type PointerEvent as ReactPointerEvent, useRef, useState } from "react";
import type { TagColor } from "@/lib/colors";
import { LABEL_WIDTH_PX, ROW_HEIGHT_PX, SLOT_WIDTH_PX } from "@/lib/layout";
import { isSlotOverdue, type TimelineSlot } from "@/lib/time";
import { findFilledBlock, isSlotFilled, todoHasSlotsInWindow } from "@/lib/todo-helpers";
import type { TimeSlotAssignment, Todo } from "@/lib/types";
import { SlotCell, type SlotDragVisual } from "./SlotCell";

type TodoRowProps = {
  todo: Todo;
  isHighlighted: boolean;
  timeline: TimelineSlot[];
  slots: TimeSlotAssignment[];
  now: Date;
  currentIndex: number;
  getTagColor: (tag: string) => TagColor;
  onToggleSlot: (todoId: string, slotStartIso: string) => void;
  onComplete: (todoId: string) => void;
  onMoveBlock: (todoId: string, oldSlotIsos: string[], newSlotIsos: string[]) => void;
};

/** 長押しでブロック移動モードへ入るまでの保持時間(ms) */
const LONG_PRESS_MS = 420;
/** マウス: この距離以上動いたら長押しキャンセル(横スクロール等の意図) */
const MOVE_CANCEL_MOUSE_PX = 8;
/** タッチ: 指のブレを許しつつ、明確なスワイプはキャンセル */
const MOVE_CANCEL_TOUCH_PX = 14;

type PressInfo = {
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  blockStart: number;
  blockLength: number;
  activated: boolean;
  timer: ReturnType<typeof setTimeout>;
};

type DragState = {
  blockStart: number;
  blockLength: number;
  offsetSlots: number;
  pointerId: number;
};

function DragHandleIcon() {
  return (
    <svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor" aria-hidden>
      <circle cx="2" cy="2" r="1.5" />
      <circle cx="8" cy="2" r="1.5" />
      <circle cx="2" cy="8" r="1.5" />
      <circle cx="8" cy="8" r="1.5" />
      <circle cx="2" cy="14" r="1.5" />
      <circle cx="8" cy="14" r="1.5" />
    </svg>
  );
}

export function TodoRow({
  todo,
  isHighlighted,
  timeline,
  slots,
  now,
  currentIndex,
  getTagColor,
  onToggleSlot,
  onComplete,
  onMoveBlock,
}: TodoRowProps) {
  const primaryTag = todo.tags[0] ?? null;
  const primaryColor = primaryTag ? getTagColor(primaryTag) : null;
  const hasSchedule = todoHasSlotsInWindow(todo.id, slots);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: todo.id,
  });

  const [dragState, setDragState] = useState<DragState | null>(null);
  const pressRef = useRef<PressInfo | null>(null);
  const suppressClickRef = useRef(false);

  const rowStyle = {
    transform: CSS.Translate.toString(transform),
    // 掴んでいる行だけ即追従。他の行は transition でぬるっと隙間を空ける
    transition: isDragging ? undefined : transition,
    // 時間軸(z-50)より低くし、上下スクロール時に時刻行の下へ潜らせる
    zIndex: isDragging ? 40 : undefined,
  };

  function clearPress() {
    if (pressRef.current) clearTimeout(pressRef.current.timer);
    pressRef.current = null;
  }

  function handleSlotPointerDown(index: number, event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const block = findFilledBlock(todo.id, index, slots, timeline);
    if (!block) return;

    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startY = event.clientY;
    const targetEl = event.currentTarget;
    const blockStart = block.startIndex;
    const blockLength = block.endIndex - block.startIndex + 1;

    const timer = setTimeout(() => {
      if (!pressRef.current || pressRef.current.pointerId !== pointerId) return;
      pressRef.current.activated = true;
      try {
        targetEl.setPointerCapture(pointerId);
      } catch {
        // 対象がすでに外れている等は無視する
      }
      // 振動フィードバック(対応端末のみ)
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(12);
        } catch {
          // ignore
        }
      }
      setDragState({ blockStart, blockLength, offsetSlots: 0, pointerId });
    }, LONG_PRESS_MS);

    pressRef.current = {
      pointerId,
      pointerType: event.pointerType,
      startX,
      startY,
      blockStart,
      blockLength,
      activated: false,
      timer,
    };
  }

  function handleSlotPointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const press = pressRef.current;
    if (!press || press.pointerId !== event.pointerId) return;

    const deltaX = event.clientX - press.startX;
    const deltaY = event.clientY - press.startY;
    const cancelPx =
      press.pointerType === "touch" || press.pointerType === "pen"
        ? MOVE_CANCEL_TOUCH_PX
        : MOVE_CANCEL_MOUSE_PX;

    if (!press.activated) {
      if (Math.abs(deltaX) > cancelPx || Math.abs(deltaY) > cancelPx) {
        clearPress();
      }
      return;
    }

    event.preventDefault();
    const rawOffset = Math.round(deltaX / SLOT_WIDTH_PX);
    const maxStart = timeline.length - press.blockLength;
    const clampedStart = Math.min(Math.max(press.blockStart + rawOffset, 0), maxStart);
    const offsetSlots = clampedStart - press.blockStart;
    setDragState((prev) => (prev && prev.pointerId === event.pointerId ? { ...prev, offsetSlots } : prev));
  }

  function commitDrag(pointerId: number) {
    const current = dragState;
    if (!current || current.pointerId !== pointerId) return;
    if (current.offsetSlots !== 0) {
      const oldIsos = timeline
        .slice(current.blockStart, current.blockStart + current.blockLength)
        .map((slot) => slot.start.toISOString());
      const newStart = current.blockStart + current.offsetSlots;
      const newIsos = timeline
        .slice(newStart, newStart + current.blockLength)
        .map((slot) => slot.start.toISOString());
      onMoveBlock(todo.id, oldIsos, newIsos);
    }
    setDragState(null);
  }

  function handleSlotPointerUp(event: ReactPointerEvent<HTMLButtonElement>) {
    const press = pressRef.current;
    if (!press || press.pointerId !== event.pointerId) return;
    if (press.activated) {
      suppressClickRef.current = true;
      commitDrag(press.pointerId);
    }
    clearPress();
  }

  function handleSlotPointerCancel(event: ReactPointerEvent<HTMLButtonElement>) {
    const press = pressRef.current;
    if (press && press.pointerId === event.pointerId) {
      clearPress();
      setDragState((current) => (current && current.pointerId === event.pointerId ? null : current));
    }
  }

  function handleToggle(iso: string) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    onToggleSlot(todo.id, iso);
  }

  const labelBg = isHighlighted
    ? "bg-accent/10"
    : !hasSchedule
      ? "bg-unscheduled"
      : "bg-surface";
  const unscheduledMark = !hasSchedule && !isHighlighted ? "border-l-[3px] border-l-unscheduled-mark" : "";

  return (
    <div
      ref={setNodeRef}
      data-todo-id={todo.id}
      data-dragging={isDragging ? "true" : undefined}
      style={rowStyle}
      className={`relative flex transition-shadow duration-500 ${
        isDragging ? "opacity-90" : ""
      } ${isHighlighted ? "z-[5] ring-2 ring-inset ring-accent/70" : ""}`}
    >
      <div
        style={{ width: LABEL_WIDTH_PX, height: ROW_HEIGHT_PX }}
        className={`sticky left-0 z-10 flex flex-none items-center gap-1.5 border-b border-r border-line px-2 transition-colors duration-500 ${labelBg} ${unscheduledMark}`}
      >
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`${todo.title}を並べ替え`}
          title="ドラッグして並べ替え"
          className="flex h-8 w-5 flex-none touch-none cursor-grab items-center justify-center text-muted transition-colors hover:text-ink active:cursor-grabbing"
        >
          <DragHandleIcon />
        </button>
        {primaryColor ? (
          <span
            className={`h-2.5 w-2.5 flex-none rounded-full ${primaryColor.swatch}`}
            title={primaryTag ?? undefined}
            aria-hidden
          />
        ) : (
          <span className="h-2.5 w-2.5 flex-none rounded-full bg-line-strong" aria-hidden />
        )}
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink" title={todo.title}>
          {todo.title}
        </span>
        <button
          type="button"
          onClick={() => onComplete(todo.id)}
          aria-label={`${todo.title}を完了にする`}
          title="完了"
          className="flex h-8 w-8 flex-none items-center justify-center rounded-full border border-success/40 bg-success-soft text-sm font-bold text-success transition-colors hover:bg-emerald-100"
        >
          ✓
        </button>
      </div>
      {timeline.map((slot) => {
        const iso = slot.start.toISOString();
        const filled = isSlotFilled(todo.id, iso, slots);
        const overdue = filled && isSlotOverdue(slot.start, now);

        let dragVisual: SlotDragVisual = null;
        if (dragState) {
          const isSource =
            slot.index >= dragState.blockStart &&
            slot.index < dragState.blockStart + dragState.blockLength;
          if (dragState.offsetSlots === 0) {
            if (isSource) dragVisual = "source";
          } else {
            const ghostStart = dragState.blockStart + dragState.offsetSlots;
            const isGhost = slot.index >= ghostStart && slot.index < ghostStart + dragState.blockLength;
            if (isGhost) dragVisual = "ghost";
            else if (isSource) dragVisual = "source";
          }
        }

        return (
          <SlotCell
            key={iso}
            filled={filled}
            overdue={overdue}
            isHourStart={slot.isHourStart}
            isCurrent={slot.index === currentIndex}
            color={primaryColor}
            label={`${todo.title} ${slot.label}`}
            dragVisual={dragVisual}
            onToggle={() => handleToggle(iso)}
            onSlotPointerDown={(event) => handleSlotPointerDown(slot.index, event)}
            onSlotPointerMove={handleSlotPointerMove}
            onSlotPointerUp={handleSlotPointerUp}
            onSlotPointerCancel={handleSlotPointerCancel}
          />
        );
      })}
    </div>
  );
}
