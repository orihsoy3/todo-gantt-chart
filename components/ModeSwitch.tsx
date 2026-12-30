"use client";

import type { AppMode } from "@/lib/mode";

type ModeSwitchProps = {
  mode: AppMode;
  /** 読み込み中は切り替えを受け付けない。 */
  busy: boolean;
  onToggle: () => void;
};

const SEGMENTS: Array<{ value: AppMode; label: string; activeText: string }> = [
  { value: "on", label: "ON", activeText: "text-blue-800" },
  { value: "off", label: "OFF", activeText: "text-green-800" },
];

export function ModeSwitch({ mode, busy, onToggle }: ModeSwitchProps) {
  return (
    <div
      role="group"
      aria-label="モード切り替え"
      className="relative grid h-11 w-[104px] flex-none grid-cols-2 rounded-full bg-canvas-soft ring-1 ring-inset ring-line"
    >
      <span
        aria-hidden
        className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full shadow-sm ring-1 ring-inset transition-[translate,background-color,box-shadow] duration-300 ease-out motion-reduce:transition-none ${
          mode === "on" ? "translate-x-0 bg-blue-100 ring-blue-300" : "translate-x-full bg-green-100 ring-green-300"
        }`}
      />
      {SEGMENTS.map((segment) => {
        const selected = segment.value === mode;
        return (
          <button
            key={segment.value}
            type="button"
            aria-pressed={selected}
            aria-disabled={busy}
            onClick={() => {
              if (!selected && !busy) onToggle();
            }}
            className={`relative h-11 rounded-full text-sm transition-colors ${
              selected ? `font-bold ${segment.activeText}` : "font-medium text-muted hover:text-ink"
            }`}
          >
            {segment.label}
          </button>
        );
      })}
    </div>
  );
}
