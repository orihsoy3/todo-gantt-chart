"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TAG_PRESETS } from "@/lib/mock-data";
import {
  createTimeSlot,
  createTodo,
  loadDashboard,
  moveTimeSlots,
  removeTimeSlot,
  saveTodoOrder,
  setTodoCompletion,
} from "@/lib/persistence-api";
import { DASHBOARD_MAX_WIDTH_PX } from "@/lib/layout";
import { buildTimeline, getCurrentSlotIndex } from "@/lib/time";
import { getActiveTodos, getNowPanelItems, isSameSlotStart } from "@/lib/todo-helpers";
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

function getErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "Supabaseとの通信に失敗しました";
  if (/JWT issued at future/i.test(message)) {
    return "サーバー時刻のずれで一時的にデータ取得に失敗しました。再試行してください。";
  }
  return message;
}

export function Dashboard() {
  // "now"はサーバー/クライアントで値がズレるとhydration不整合になるため、
  // マウント前はnullのままにし、クライアントでのマウント後に確定させる。
  const [now, setNow] = useState<Date | null>(null);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [slots, setSlots] = useState<TimeSlotAssignment[]>([]);
  const [pendingUndo, setPendingUndo] = useState<PendingUndo | null>(null);
  const [highlightedTodoId, setHighlightedTodoId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const boardRef = useRef<GanttBoardHandle>(null);
  const slotIdSeq = useRef(0);
  const { getTagColor } = useTagColorRegistry(todos);

  const refreshData = useCallback(async (at: Date) => {
    const loadTimeline = buildTimeline(at);
    const firstSlot = loadTimeline[0];
    const lastSlot = loadTimeline[loadTimeline.length - 1];
    if (!firstSlot || !lastSlot) return;

    const data = await loadDashboard(
      firstSlot.start.toISOString(),
      new Date(lastSlot.start.getTime() + 30 * 60_000).toISOString(),
    );
    setTodos(data.todos);
    setSlots(data.slots);
    setHasLoaded(true);
    setErrorMessage(null);
  }, []);

  const handleRetryLoad = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await refreshData(new Date());
    } catch (error: unknown) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [refreshData]);

  useEffect(() => {
    // "now"に依存する初期状態はサーバー/クライアントで値がズレるため、
    // あえてマウント後に確定させてhydration不整合を避けている(意図的なパターン)。
    const initialNow = new Date();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(initialNow);
    let active = true;
    refreshData(initialNow)
      .catch((error: unknown) => {
        if (active) setErrorMessage(getErrorMessage(error));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [refreshData]);

  useEffect(() => {
    if (now && !isLoading) {
      const frameId = requestAnimationFrame(() => boardRef.current?.scrollToNow());
      return () => cancelAnimationFrame(frameId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, now === null]);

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
  const existingTags = useMemo(() => {
    // 新しく追加・使用したタグをサジェスト先頭へ。新しいToDoほど先に走査する。
    const recentFirst = [...todos]
      .sort((a, b) => {
        const byCreated = Date.parse(b.createdAt) - Date.parse(a.createdAt);
        return byCreated !== 0 ? byCreated : b.sortOrder - a.sortOrder;
      })
      .flatMap((todo) => todo.tags);
    return Array.from(new Set([...recentFirst, ...TAG_PRESETS]));
  }, [todos]);
  const nowItems = useMemo(
    () => getNowPanelItems(todos, slots, timeline, currentIndex),
    [todos, slots, timeline, currentIndex],
  );

  const handleToggleSlot = useCallback(
    async (todoId: string, slotStartIso: string) => {
      setErrorMessage(null);
      const existing = slots.find(
        (slot) => slot.todoId === todoId && isSameSlotStart(slot.slotStart, slotStartIso),
      );

      if (existing) {
        setSlots((prev) => prev.filter((slot) => slot.id !== existing.id));
        try {
          await removeTimeSlot(todoId, slotStartIso);
        } catch (error) {
          setSlots((prev) =>
            prev.some((slot) => slot.id === existing.id) ? prev : [...prev, existing],
          );
          setErrorMessage(getErrorMessage(error));
        }
        return;
      }

      slotIdSeq.current += 1;
      const temporaryId = `slot-pending-${slotIdSeq.current}`;
      const temporarySlot = { id: temporaryId, todoId, slotStart: slotStartIso };
      setSlots((prev) => [...prev, temporarySlot]);
      try {
        const saved = await createTimeSlot(todoId, slotStartIso);
        setSlots((prev) => prev.map((slot) => (slot.id === temporaryId ? saved : slot)));
      } catch (error) {
        setSlots((prev) => prev.filter((slot) => slot.id !== temporaryId));
        setErrorMessage(getErrorMessage(error));
      }
    },
    [slots],
  );

  const handleAddTodo = useCallback(async (title: string, tags: string[]) => {
    setIsAdding(true);
    try {
      const saved = await createTodo(title, tags);
      // 初回読み込み失敗後に追加だけ成功すると、DB上の既存行が見えないままになる。
      // 追加後は必ずサーバー状態へ同期する。
      try {
        await refreshData(new Date());
      } catch {
        setTodos((prev) => (prev.some((todo) => todo.id === saved.id) ? prev : [...prev, saved]));
      }
      setHighlightedTodoId(saved.id);
      setErrorMessage(null);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
      throw error;
    } finally {
      setIsAdding(false);
    }
  }, [refreshData]);

  const handleComplete = useCallback(
    async (todoId: string) => {
      const target = todos.find((item) => item.id === todoId);
      if (!target) return;

      setErrorMessage(null);
      const completedAt = new Date().toISOString();
      setTodos((prev) =>
        prev.map((item) =>
          item.id === todoId ? { ...item, completedAt } : item,
        ),
      );

      try {
        const saved = await setTodoCompletion(todoId, completedAt);
        setTodos((prev) => prev.map((item) => (item.id === todoId ? saved : item)));
      } catch (error) {
        setTodos((prev) => prev.map((item) => (item.id === todoId ? target : item)));
        setErrorMessage(getErrorMessage(error));
        return;
      }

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

  const handleUndo = useCallback(async () => {
    if (!pendingUndo) return;
    const { todoId, timeoutId } = pendingUndo;
    clearTimeout(timeoutId);
    setPendingUndo(null);
    setErrorMessage(null);
    setTodos((prev) =>
      prev.map((item) => (item.id === todoId ? { ...item, completedAt: null } : item)),
    );

    try {
      const saved = await setTodoCompletion(todoId, null);
      setTodos((prev) => prev.map((item) => (item.id === todoId ? saved : item)));
    } catch (error) {
      setTodos((prev) =>
        prev.map((item) =>
          item.id === todoId ? { ...item, completedAt: new Date().toISOString() } : item,
        ),
      );
      setErrorMessage(getErrorMessage(error));
    }
  }, [pendingUndo]);

  const handleReorderActiveTodos = useCallback(
    async (newActiveOrder: Todo[]) => {
      const availableSortOrders = newActiveOrder
        .map((todo) => todo.sortOrder)
        .sort((a, b) => a - b);
      const nextSortOrderById = new Map(
        newActiveOrder.map((todo, index) => [todo.id, availableSortOrders[index]]),
      );
      const reordered = todos.map((todo) => {
        const sortOrder = nextSortOrderById.get(todo.id);
        return sortOrder === undefined ? todo : { ...todo, sortOrder };
      });

      setErrorMessage(null);
      setTodos(reordered);
      try {
        await saveTodoOrder(
          newActiveOrder.map((todo) => ({
            id: todo.id,
            sortOrder: nextSortOrderById.get(todo.id) ?? todo.sortOrder,
          })),
        );
      } catch (error) {
        setErrorMessage(getErrorMessage(error));
        await refreshData(new Date()).catch(() => setTodos(todos));
      }
    },
    [refreshData, todos],
  );

  const handleMoveBlock = useCallback(
    async (todoId: string, oldSlotIsos: string[], newSlotIsos: string[]) => {
      const beforeMove = slots;
      const kept = slots.filter(
        (slot) =>
          !(
            slot.todoId === todoId &&
            oldSlotIsos.some((iso) => isSameSlotStart(slot.slotStart, iso))
          ),
      );
      const moved = newSlotIsos.map((iso) => {
        slotIdSeq.current += 1;
        return { id: `slot-moving-${slotIdSeq.current}`, todoId, slotStart: iso };
      });

      setErrorMessage(null);
      setSlots([...kept, ...moved]);
      try {
        const saved = await moveTimeSlots(todoId, oldSlotIsos, newSlotIsos);
        const movingIds = new Set(moved.map((slot) => slot.id));
        setSlots((prev) => [...prev.filter((slot) => !movingIds.has(slot.id)), ...saved]);
      } catch (error) {
        setSlots(beforeMove);
        setErrorMessage(getErrorMessage(error));
      }
    },
    [slots],
  );

  if (!now || isLoading) {
    return (
      <div
        className="mx-auto flex w-full flex-col gap-4 p-3 sm:p-6"
        style={{ maxWidth: DASHBOARD_MAX_WIDTH_PX }}
      >
        <div className="h-16 animate-pulse rounded-2xl border border-line bg-surface" />
        <div className="h-16 animate-pulse rounded-2xl border border-line bg-surface" />
        <div className="h-28 animate-pulse rounded-2xl border border-line bg-surface" />
        <div className="h-96 animate-pulse rounded-2xl border border-line bg-surface" />
      </div>
    );
  }

  return (
    <div
      className="mx-auto flex w-full flex-col gap-4 p-3 sm:p-6"
      style={{ maxWidth: DASHBOARD_MAX_WIDTH_PX }}
    >
      <Header now={now} onScrollToNow={() => boardRef.current?.scrollToNow()} />
      {errorMessage && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
            <span>{errorMessage}</span>
            {!hasLoaded && (
              <button
                type="button"
                onClick={() => void handleRetryLoad()}
                className="rounded-lg border border-red-300 px-3 py-1 text-xs font-medium text-red-800 hover:bg-red-100"
              >
                再読み込み
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label="エラーを閉じる"
            className="flex h-8 w-8 flex-none items-center justify-center rounded-lg hover:bg-red-100"
          >
            ×
          </button>
        </div>
      )}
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
      <AddTodoForm existingTags={existingTags} onAdd={handleAddTodo} isSaving={isAdding} />
      {pendingUndo && <UndoToast title={pendingUndo.title} onUndo={handleUndo} />}
    </div>
  );
}
