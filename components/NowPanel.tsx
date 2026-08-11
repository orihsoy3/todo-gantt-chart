"use client";

import type { TagColor } from "@/lib/colors";
import type { NowPanelItem } from "@/lib/todo-helpers";

type NowPanelProps = {
  items: NowPanelItem[];
  getTagColor: (tag: string) => TagColor;
  onComplete: (todoId: string) => void;
};

export function NowPanel({ items, getTagColor, onComplete }: NowPanelProps) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <h2 className="mb-3 text-sm font-semibold text-muted">今やること</h2>
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface-2 px-4 py-6 text-center text-sm text-muted">
          今の30分に予定されているToDoはありません。タイムラインでマスをクリックして割り当てましょう。
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map(({ todo, endLabel }) => (
            <li
              key={todo.id}
              className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface-2 px-4 py-3"
            >
              <button
                type="button"
                onClick={() => onComplete(todo.id)}
                className="flex h-11 min-w-11 items-center justify-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-400/10 px-3 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-400/20"
              >
                ✓ 完了
              </button>
              <span className="flex-1 text-sm font-medium text-ink">{todo.title}</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {todo.tags.map((tag) => {
                  const color = getTagColor(tag);
                  return (
                    <span
                      key={tag}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${color.badgeBg} ${color.text}`}
                    >
                      {tag}
                    </span>
                  );
                })}
              </div>
              <span className="text-xs text-muted sm:text-sm">〜{endLabel}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
