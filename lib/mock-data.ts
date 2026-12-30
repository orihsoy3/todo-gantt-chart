import { buildTimeline, getCurrentSlotIndex, TOTAL_SLOTS } from "./time";
import type { TimeSlotAssignment, Todo } from "./types";

export const TAG_PRESETS = ["仕事", "会議", "プライベート"];

export type MockData = {
  todos: Todo[];
  slots: TimeSlotAssignment[];
};

/**
 * 画面確認用の仮データ。バックエンドが無いため、現在時刻からの相対位置で
 * スロットを組み立て、いつ開いても「現在」「過ぎたのに未完了」「未来の予定」が
 * 一通り確認できるようにしている。
 */
export function createMockData(now: Date): MockData {
  const timeline = buildTimeline(now);
  const currentIndex = getCurrentSlotIndex(timeline, now);

  const at = (offset: number) => {
    const clamped = Math.min(Math.max(currentIndex + offset, 0), TOTAL_SLOTS - 1);
    return timeline[clamped].start.toISOString();
  };

  const todos: Todo[] = [
    {
      id: "todo-1",
      title: "資料作成",
      tags: ["仕事"],
      completedAt: null,
      createdAt: new Date(now.getTime() - 26 * 3_600_000).toISOString(),
      sortOrder: 1,
      mode: "on",
    },
    {
      id: "todo-2",
      title: "MTG準備",
      tags: ["会議"],
      completedAt: null,
      createdAt: new Date(now.getTime() - 5 * 3_600_000).toISOString(),
      sortOrder: 2,
      mode: "on",
    },
    {
      id: "todo-3",
      title: "ジム",
      tags: ["プライベート", "健康"],
      completedAt: null,
      createdAt: new Date(now.getTime() - 3 * 3_600_000).toISOString(),
      sortOrder: 3,
      mode: "on",
    },
    {
      id: "todo-4",
      title: "資料レビュー",
      tags: ["仕事"],
      completedAt: null,
      createdAt: now.toISOString(),
      sortOrder: 4,
      mode: "on",
    },
  ];

  let seq = 0;
  const nextId = () => `slot-${++seq}`;
  const assign = (todoId: string, offsets: number[]): TimeSlotAssignment[] =>
    offsets.map((offset) => ({ id: nextId(), todoId, slotStart: at(offset) }));

  const slots: TimeSlotAssignment[] = [
    // 資料作成: 少し前から現在まで連続して作業中
    ...assign("todo-1", [-3, -2, -1, 0]),
    // MTG準備: 過ぎたのに未完了(警告表示の確認用)+ この後の予定
    ...assign("todo-2", [-2]),
    ...assign("todo-2", [2, 3]),
    // ジム: 少し先にまとまった予定
    ...assign("todo-3", [6, 7]),
    // 資料レビュー: 現在〜直後(NowPanel確認用)
    ...assign("todo-4", [0, 1]),
  ];

  return { todos, slots };
}
