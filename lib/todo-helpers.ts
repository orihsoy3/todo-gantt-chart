import { formatTime, slotEnd, type TimelineSlot } from "./time";
import type { TimeSlotAssignment, Todo } from "./types";

export function getActiveTodos(todos: Todo[]): Todo[] {
  return todos
    .filter((todo) => todo.completedAt === null)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getUsedTags(todos: Todo[]): string[] {
  const seen = new Set<string>();
  for (const todo of todos) {
    for (const tag of todo.tags) seen.add(tag);
  }
  return Array.from(seen);
}

export function isSameSlotStart(a: string, b: string): boolean {
  return Date.parse(a) === Date.parse(b);
}

export function isSlotFilled(
  todoId: string,
  slotStartIso: string,
  slots: TimeSlotAssignment[],
): boolean {
  return slots.some(
    (slot) => slot.todoId === todoId && isSameSlotStart(slot.slotStart, slotStartIso),
  );
}

/** 今日+明日ウィンドウ内に、1マスでも割り当てがあるか。 */
export function todoHasSlotsInWindow(todoId: string, slots: TimeSlotAssignment[]): boolean {
  return slots.some((slot) => slot.todoId === todoId);
}

export type FilledBlock = { startIndex: number; endIndex: number };

/**
 * 指定したスロットindexがそのToDoで埋まっていれば、そこから連続する
 * 塗りつぶしブロックの開始/終了indexを返す(長押しでの一括スライド用)。
 * 埋まっていなければnull。
 */
export function findFilledBlock(
  todoId: string,
  slotIndex: number,
  slots: TimeSlotAssignment[],
  timeline: TimelineSlot[],
): FilledBlock | null {
  const target = timeline[slotIndex];
  if (!target || !isSlotFilled(todoId, target.start.toISOString(), slots)) return null;

  let startIndex = slotIndex;
  while (
    startIndex - 1 >= 0 &&
    isSlotFilled(todoId, timeline[startIndex - 1].start.toISOString(), slots)
  ) {
    startIndex -= 1;
  }

  let endIndex = slotIndex;
  while (
    endIndex + 1 < timeline.length &&
    isSlotFilled(todoId, timeline[endIndex + 1].start.toISOString(), slots)
  ) {
    endIndex += 1;
  }

  return { startIndex, endIndex };
}

/**
 * 現在のスロットにこのToDoの予定があれば、そこから連続している
 * スロットの終了時刻(表示用の「〜HH:MM」)を返す。
 */
export function getCurrentBlockEndLabel(
  todoId: string,
  slots: TimeSlotAssignment[],
  timeline: TimelineSlot[],
  currentIndex: number,
): string | null {
  const current = timeline[currentIndex];
  if (!current) return null;
  if (!isSlotFilled(todoId, current.start.toISOString(), slots)) return null;

  let endIndex = currentIndex;
  while (
    endIndex + 1 < timeline.length &&
    isSlotFilled(todoId, timeline[endIndex + 1].start.toISOString(), slots)
  ) {
    endIndex += 1;
  }
  return formatTime(slotEnd(timeline[endIndex].start));
}

export type NowPanelItem = {
  todo: Todo;
  endLabel: string;
};

export function getNowPanelItems(
  todos: Todo[],
  slots: TimeSlotAssignment[],
  timeline: TimelineSlot[],
  currentIndex: number,
): NowPanelItem[] {
  const items: NowPanelItem[] = [];
  for (const todo of getActiveTodos(todos)) {
    const endLabel = getCurrentBlockEndLabel(todo.id, slots, timeline, currentIndex);
    if (endLabel) items.push({ todo, endLabel });
  }
  return items;
}
