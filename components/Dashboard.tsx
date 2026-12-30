"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TAG_PRESETS } from "@/lib/mock-data";
import {
  oppositeAppMode,
  readStoredAppMode,
  writeStoredAppMode,
  type AppMode,
} from "@/lib/mode";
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
import {
  activeTodosHaveDuplicateSortOrders,
  getActiveTodos,
  getNowPanelItems,
  isSameSlotStart,
  sortOrderSaveItems,
  withUniqueActiveSortOrders,
} from "@/lib/todo-helpers";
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
  const [mode, setMode] = useState<AppMode | null>(null);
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
  const loadSeq = useRef(0);
  const modeRef = useRef<AppMode | null>(null);
  const { getTagColor } = useTagColorRegistry(todos, mode ?? undefined);

  const refreshData = useCallback(async (at: Date, nextMode: AppMode) => {
    const requestId = ++loadSeq.current;
    const loadTimeline = buildTimeline(at);
    const firstSlot = loadTimeline[0];
    const lastSlot = loadTimeline[loadTimeline.length - 1];
    if (!firstSlot || !lastSlot) return;

    const data = await loadDashboard(
      firstSlot.start.toISOString(),
      new Date(lastSlot.start.getTime() + 30 * 60_000).toISOString(),
      nextMode,
    );
    if (requestId !== loadSeq.current || modeRef.current !== nextMode) return;

    const active = getActiveTodos(data.todos);
    const needsReindex = activeTodosHaveDuplicateSortOrders(data.todos);
    const todos = needsReindex ? withUniqueActiveSortOrders(data.todos, active) : data.todos;
    setTodos(todos);
    setSlots(data.slots);
    setHasLoaded(true);
    setErrorMessage(null);
    if (needsReindex) {
      await saveTodoOrder(sortOrderSaveItems(active), nextMode).catch(() => {
        // 画面上の一意な並びは維持し、保存失敗は次回の並べ替えで再試行する
      });
    }
  }, []);

  const handleRetryLoad = useCallback(async () => {
    if (!modeRef.current) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await refreshData(new Date(), modeRef.current);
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
    const initialMode = readStoredAppMode();
    modeRef.current = initialMode;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(initialNow);
    setMode(initialMode);
    let active = true;
    refreshData(initialNow, initialMode)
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

  const handleToggleMode = useCallback(() => {
    if (!modeRef.current) return;
    const nextMode = oppositeAppMode(modeRef.current);
    modeRef.current = nextMode;
    writeStoredAppMode(nextMode);
    setMode(nextMode);
    setPendingUndo((prevPending) => {
      if (prevPending) clearTimeout(prevPending.timeoutId);
      return null;
    });
    setHighlightedTodoId(null);
    setTodos([]);
    setSlots([]);
    setHasLoaded(false);
    setIsLoading(true);
    setErrorMessage(null);
    refreshData(new Date(), nextMode)
      .catch((error: unknown) => {
        if (modeRef.current === nextMode) setErrorMessage(getErrorMessage(error));
      })
      .finally(() => {
        if (modeRef.current === nextMode) setIsLoading(false);
      });
  }, [refreshData]);

  const handleToggleSlot = useCallback(
    async (todoId: string, slotStartIso: string) => {
      const currentMode = modeRef.current;
      if (!currentMode) return;

      setErrorMessage(null);
      const existing = slots.find(
        (slot) => slot.todoId === todoId && isSameSlotStart(slot.slotStart, slotStartIso),
      );

      if (existing) {
        setSlots((prev) => prev.filter((slot) => slot.id !== existing.id));
        try {
          await removeTimeSlot(todoId, slotStartIso, currentMode);
        } catch (error) {
          if (modeRef.current !== currentMode) return;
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
        const saved = await createTimeSlot(todoId, slotStartIso, currentMode);
        if (modeRef.current !== currentMode) return;
        setSlots((prev) => prev.map((slot) => (slot.id === temporaryId ? saved : slot)));
      } catch (error) {
        if (modeRef.current !== currentMode) return;
        setSlots((prev) => prev.filter((slot) => slot.id !== temporaryId));
        setErrorMessage(getErrorMessage(error));
      }
    },
    [slots],
  );

  const handleAddTodo = useCallback(async (title: string, tags: string[]) => {
    const currentMode = modeRef.current;
    if (!currentMode) return;

    setIsAdding(true);
    try {
      const saved = await createTodo(title, tags, currentMode);
      if (modeRef.current !== currentMode) return;
      // 初回読み込み失敗後に追加だけ成功すると、DB上の既存行が見えないままになる。
      // 追加後は必ずサーバー状態へ同期する。
      try {
        await refreshData(new Date(), currentMode);
      } catch {
        if (modeRef.current !== currentMode) return;
        setTodos((prev) => (prev.some((todo) => todo.id === saved.id) ? prev : [...prev, saved]));
      }
      if (modeRef.current !== currentMode) return;
      setHighlightedTodoId(saved.id);
      setErrorMessage(null);
    } catch (error) {
      if (modeRef.current === currentMode) setErrorMessage(getErrorMessage(error));
      throw error;
    } finally {
      setIsAdding(false);
    }
  }, [refreshData]);

  const handleComplete = useCallback(
    async (todoId: string) => {
      const currentMode = modeRef.current;
      if (!currentMode) return;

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
        const saved = await setTodoCompletion(todoId, completedAt, currentMode);
        if (modeRef.current !== currentMode) return;
        setTodos((prev) => prev.map((item) => (item.id === todoId ? saved : item)));
      } catch (error) {
        if (modeRef.current !== currentMode) return;
        setTodos((prev) => prev.map((item) => (item.id === todoId ? target : item)));
        setErrorMessage(getErrorMessage(error));
        return;
      }

      if (modeRef.current !== currentMode) return;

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
    const currentMode = modeRef.current;
    if (!pendingUndo || !currentMode) return;
    const { todoId, timeoutId } = pendingUndo;
    clearTimeout(timeoutId);
    setPendingUndo(null);
    setErrorMessage(null);
    setTodos((prev) =>
      prev.map((item) => (item.id === todoId ? { ...item, completedAt: null } : item)),
    );

    try {
      const saved = await setTodoCompletion(todoId, null, currentMode);
      if (modeRef.current !== currentMode) return;
      setTodos((prev) => prev.map((item) => (item.id === todoId ? saved : item)));
    } catch (error) {
      if (modeRef.current !== currentMode) return;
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
      const currentMode = modeRef.current;
      if (!currentMode) return;

      const reordered = withUniqueActiveSortOrders(todos, newActiveOrder);

      setErrorMessage(null);
      setTodos(reordered);
      try {
        await saveTodoOrder(sortOrderSaveItems(newActiveOrder), currentMode);
      } catch (error) {
        if (modeRef.current !== currentMode) return;
        setErrorMessage(getErrorMessage(error));
        await refreshData(new Date(), currentMode).catch(() => setTodos(todos));
      }
    },
    [refreshData, todos],
  );

  const handleMoveBlock = useCallback(
    async (todoId: string, oldSlotIsos: string[], newSlotIsos: string[]) => {
      const currentMode = modeRef.current;
      if (!currentMode) return;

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
        const saved = await moveTimeSlots(todoId, oldSlotIsos, newSlotIsos, currentMode);
        if (modeRef.current !== currentMode) return;
        const movingIds = new Set(moved.map((slot) => slot.id));
        setSlots((prev) => [...prev.filter((slot) => !movingIds.has(slot.id)), ...saved]);
      } catch (error) {
        if (modeRef.current !== currentMode) return;
        setSlots(beforeMove);
        setErrorMessage(getErrorMessage(error));
      }
    },
    [slots],
  );

  const loadingBlocks = (
    <>
      <div className="h-16 animate-pulse rounded-2xl border border-line bg-surface" />
      <div className="h-28 animate-pulse rounded-2xl border border-line bg-surface" />
      <div className="h-96 animate-pulse rounded-2xl border border-line bg-surface" />
    </>
  );

  if (!now || !mode) {
    return (
      <div
        className="mx-auto flex w-full flex-col gap-4 p-3 sm:p-6"
        style={{ maxWidth: DASHBOARD_MAX_WIDTH_PX }}
      >
        <div className="h-16 animate-pulse rounded-2xl border border-line bg-surface" />
        {loadingBlocks}
      </div>
    );
  }

  // 読み込み中もヘッダーは残す(外すとモードスイッチの移動アニメーションが途切れる)
  const header = (
    <Header
      now={now}
      mode={mode}
      isModeBusy={isLoading}
      onScrollToNow={() => boardRef.current?.scrollToNow()}
      onToggleMode={handleToggleMode}
    />
  );

  if (isLoading) {
    return (
      <div
        data-mode={mode}
        className="mx-auto flex w-full flex-col gap-4 p-3 sm:p-6"
        style={{ maxWidth: DASHBOARD_MAX_WIDTH_PX }}
      >
        {header}
        {loadingBlocks}
      </div>
    );
  }

  return (
    <div
      data-mode={mode}
      className="mx-auto flex w-full flex-col gap-4 p-3 sm:p-6"
      style={{ maxWidth: DASHBOARD_MAX_WIDTH_PX }}
    >
      {header}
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
