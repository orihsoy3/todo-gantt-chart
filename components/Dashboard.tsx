"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TAG_PRESETS, createMockData } from "@/lib/mock-data";
import { buildTimeline, getCurrentSlotIndex } from "@/lib/time";
import { getActiveTodos, getNowPanelItems } from "@/lib/todo-helpers";
import type { TimeSlotAssignment, Todo } from "@/lib/types";
import { useTagColorRegistry } from "@/lib/use-tag-color-registry";
import { AddTodoForm } from "./AddTodoForm";
import { GanttBoard, type GanttBoardHandle } from "./GanttBoard";
import { Header } from "./Header";
import { NowPanel } from "./NowPanel";
import { UndoToast } from "./UndoToast";

/** Undoトーストの表示時間(7〜10秒の範囲。詳細な調整値は運用しながら決める) */
const UNDO_DURATION_MS = 8_000;

type PendingUndo = {
  todoId: string;
  title: string;
  timeoutId: ReturnType<typeof setTimeout>;
};

export function Dashboard() {
  // "now"はサーバー/クライアントで値がズレるとhydration不整合になるため、
  // マウント前はnullのままにし、クライアントでのマウント後に確定させる。
  const [now, setNow] = useState<Date | null>(null);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [slots, setSlots] = useState<TimeSlotAssignment[]>([]);
  const [existingTags, setExistingTags] = useState<string[]>(TAG_PRESETS);
  const [pendingUndo, setPendingUndo] = useState<PendingUndo | null>(null);
  const [highlightedTodoId, setHighlightedTodoId] = useState<string | null>(null);

  const boardRef = useRef<GanttBoardHandle>(null);
  const slotIdSeq = useRef(0);
  const { getTagColor } = useTagColorRegistry(todos);

  useEffect(() => {
    // "now"に依存する初期状態はサーバー/クライアントで値がズレるため、
    // あえてマウント後に確定させてhydration不整合を避けている(意図的なパターン)。
    const initialNow = new Date();
    const initialData = createMockData(initialNow);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(initialNow);
    setTodos(initialData.todos);
    setSlots(initialData.slots);

    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (now) boardRef.current?.scrollToNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now === null]);

  useEffect(() => {
    if (!highlightedTodoId) return;

    const frameId = requestAnimationFrame(() => {
      boardRef.current?.revealTodo(highlightedTodoId);
    });
    const timeoutId = setTimeout(() => setHighlightedTodoId(null), 1_800);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(timeoutId);
    };
  }, [highlightedTodoId]);

  useEffect(() => {
    return () => {
      if (pendingUndo) clearTimeout(pendingUndo.timeoutId);
    };
  }, [pendingUndo]);

  const timeline = useMemo(() => (now ? buildTimeline(now) : []), [now]);
  const currentIndex = useMemo(
    () => (now ? getCurrentSlotIndex(timeline, now) : 0),
    [timeline, now],
  );
  const activeTodos = useMemo(() => getActiveTodos(todos), [todos]);
  const nowItems = useMemo(
    () => getNowPanelItems(todos, slots, timeline, currentIndex),
    [todos, slots, timeline, currentIndex],
  );

  const handleToggleSlot = useCallback((todoId: string, slotStartIso: string) => {
    setSlots((prev) => {
      const exists = prev.some(
        (slot) => slot.todoId === todoId && slot.slotStart === slotStartIso,
      );
      if (exists) {
        return prev.filter(
          (slot) => !(slot.todoId === todoId && slot.slotStart === slotStartIso),
        );
      }
      slotIdSeq.current += 1;
      return [
        ...prev,
        { id: `slot-new-${slotIdSeq.current}`, todoId, slotStart: slotStartIso },
      ];
    });
  }, []);

  const handleAddTodo = useCallback((title: string, tags: string[]) => {
    const id = `todo-${Date.now()}`;
    setTodos((prev) => {
      const nextSortOrder = prev.reduce((max, todo) => Math.max(max, todo.sortOrder), 0) + 1;
      const newTodo: Todo = {
        id,
        title,
        tags,
        completedAt: null,
        createdAt: new Date().toISOString(),
        sortOrder: nextSortOrder,
      };
      return [...prev, newTodo];
    });
    setHighlightedTodoId(id);
    if (tags.length > 0) {
      setExistingTags((prev) => Array.from(new Set([...prev, ...tags])));
    }
  }, []);

  const handleComplete = useCallback(
    (todoId: string) => {
      const target = todos.find((item) => item.id === todoId);
      if (!target) return;

      setTodos((prev) =>
        prev.map((item) =>
          item.id === todoId ? { ...item, completedAt: new Date().toISOString() } : item,
        ),
      );

      setPendingUndo((prevPending) => {
        if (prevPending) clearTimeout(prevPending.timeoutId);
        const timeoutId = setTimeout(() => {
          setPendingUndo((current) => (current?.todoId === todoId ? null : current));
        }, UNDO_DURATION_MS);
        return { todoId, title: target.title, timeoutId };
      });
    },
    [todos],
  );

  const handleUndo = useCallback(() => {
    setPendingUndo((current) => {
      if (!current) return current;
      clearTimeout(current.timeoutId);
      setTodos((prev) =>
        prev.map((item) => (item.id === current.todoId ? { ...item, completedAt: null } : item)),
      );
      return null;
    });
  }, []);

  const handleReorderActiveTodos = useCallback((newActiveOrder: Todo[]) => {
    const availableSortOrders = newActiveOrder
      .map((todo) => todo.sortOrder)
      .sort((a, b) => a - b);
    const nextSortOrderById = new Map(
      newActiveOrder.map((todo, index) => [todo.id, availableSortOrders[index]]),
    );

    setTodos((prev) => {
      return prev.map((todo) => {
        const sortOrder = nextSortOrderById.get(todo.id);
        return sortOrder === undefined ? todo : { ...todo, sortOrder };
      });
    });
  }, []);

  const handleMoveBlock = useCallback(
    (todoId: string, oldSlotIsos: string[], newSlotIsos: string[]) => {
      setSlots((prev) => {
        const oldSet = new Set(oldSlotIsos);
        const kept = prev.filter((slot) => !(slot.todoId === todoId && oldSet.has(slot.slotStart)));
        const moved = newSlotIsos.map((iso) => {
          slotIdSeq.current += 1;
          return { id: `slot-moved-${slotIdSeq.current}`, todoId, slotStart: iso };
        });
        return [...kept, ...moved];
      });
    },
    [],
  );

  if (!now) {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-3 sm:p-6">
        <div className="h-16 animate-pulse rounded-2xl border border-line bg-surface" />
        <div className="h-16 animate-pulse rounded-2xl border border-line bg-surface" />
        <div className="h-28 animate-pulse rounded-2xl border border-line bg-surface" />
        <div className="h-96 animate-pulse rounded-2xl border border-line bg-surface" />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-3 sm:p-6">
      <Header now={now} onScrollToNow={() => boardRef.current?.scrollToNow()} />
      <NowPanel items={nowItems} getTagColor={getTagColor} onComplete={handleComplete} />
      <GanttBoard
        ref={boardRef}
        todos={activeTodos}
        highlightedTodoId={highlightedTodoId}
        timeline={timeline}
        slots={slots}
        now={now}
        currentIndex={currentIndex}
        getTagColor={getTagColor}
        onToggleSlot={handleToggleSlot}
        onComplete={handleComplete}
        onReorder={handleReorderActiveTodos}
        onMoveBlock={handleMoveBlock}
      />
      <AddTodoForm existingTags={existingTags} onAdd={handleAddTodo} />
      {pendingUndo && <UndoToast title={pendingUndo.title} onUndo={handleUndo} />}
    </div>
  );
}
