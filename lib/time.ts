/**
 * 画面土台フェーズ向けの簡易タイムライン計算。
 *
 * 注意: ここではブラウザのローカルタイムゾーンをそのまま使用している。
 * Asia/Tokyo固定・日付境界のユニットテストを伴う本実装は
 * 別タスク(time-utils)で`lib/time.ts`を拡張・置き換える想定。
 */

export const SLOT_MINUTES = 30;
export const SLOTS_PER_DAY = (24 * 60) / SLOT_MINUTES;
/** 今日+明日 = 96スロット */
export const TOTAL_SLOTS = SLOTS_PER_DAY * 2;

export type TimelineSlot = {
  index: number;
  start: Date;
  isHourStart: boolean;
  isNewDay: boolean;
  label: string;
};

export function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function formatTime(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

const WEEKDAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"];

export function formatDateTimeLabel(date: Date): string {
  const weekday = WEEKDAY_LABELS[date.getDay()];
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}/${m}/${d}(${weekday}) ${formatTime(date)}`;
}

export function buildTimeline(now: Date): TimelineSlot[] {
  const base = startOfDay(now);
  return Array.from({ length: TOTAL_SLOTS }, (_, index) => {
    const start = new Date(base.getTime() + index * SLOT_MINUTES * 60_000);
    return {
      index,
      start,
      isHourStart: start.getMinutes() === 0,
      isNewDay: index === SLOTS_PER_DAY,
      label: formatTime(start),
    };
  });
}

export function getCurrentSlotIndex(timeline: TimelineSlot[], now: Date): number {
  const nowMs = now.getTime();
  for (let i = timeline.length - 1; i >= 0; i--) {
    if (timeline[i].start.getTime() <= nowMs) return i;
  }
  return 0;
}

export function slotEnd(start: Date): Date {
  return new Date(start.getTime() + SLOT_MINUTES * 60_000);
}

export function isSlotOverdue(slotStart: Date, now: Date): boolean {
  return slotEnd(slotStart).getTime() <= now.getTime();
}

export function toSlotKey(date: Date): string {
  return date.toISOString();
}
