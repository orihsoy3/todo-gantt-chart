"use client";

import type { TagColor } from "@/lib/colors";

type TagLegendProps = {
  tags: string[];
  getTagColor: (tag: string) => TagColor;
};

export function TagLegend({ tags, getTagColor }: TagLegendProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-4 py-3 text-xs text-muted sm:px-5">
      {tags.map((tag) => {
        const color = getTagColor(tag);
        return (
          <span key={tag} className="flex items-center gap-2">
            <span className={`h-3 w-3 rounded-sm ${color.swatch}`} />
            {tag}
          </span>
        );
      })}
      <span className="flex items-center gap-2">
        <span className="slot-overdue h-3 w-3 rounded-sm border border-warn/50" />
        時間を過ぎたのに未完了
      </span>
      <span className="flex items-center gap-2">
        <span className="h-3 w-3 rounded-sm border-l-[3px] border-l-unscheduled-mark bg-unscheduled" />
        今日+明日に未割当
      </span>
      <span className="flex items-center gap-2">
        <span className="h-3 w-0 border-l-2 border-dashed border-now" />
        今の時刻の線
      </span>
    </div>
  );
}
