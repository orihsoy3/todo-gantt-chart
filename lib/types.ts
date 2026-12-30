import type { AppMode } from "./mode";

export type Todo = {
  id: string;
  title: string;
  tags: string[];
  /** 論理削除(完了)日時。nullなら未完了。 */
  completedAt: string | null;
  createdAt: string;
  /** GanttBoard上の表示順。小さい値ほど上に表示する。 */
  sortOrder: number;
  /** 仕事用(ON) / プライベート用(OFF)。 */
  mode: AppMode;
};

export type TimeSlotAssignment = {
  id: string;
  todoId: string;
  /** タイムラインスロットの開始時刻(ISO文字列) */
  slotStart: string;
};
