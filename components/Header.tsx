"use client";

import type { AppMode } from "@/lib/mode";
import { formatDateTimeLabel } from "@/lib/time";
import { ModeSwitch } from "./ModeSwitch";

type HeaderProps = {
  now: Date;
  mode: AppMode;
  isModeBusy: boolean;
  onScrollToNow: () => void;
  onToggleMode: () => void;
};

export function Header({ now, mode, isModeBusy, onScrollToNow, onToggleMode }: HeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-5 py-4">
      <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">ToDo ガントチャート</h1>
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <time className="whitespace-nowrap text-sm text-muted sm:text-base" dateTime={now.toISOString()}>
          {formatDateTimeLabel(now)}
        </time>
        <ModeSwitch mode={mode} busy={isModeBusy} onToggle={onToggleMode} />
        <button
          type="button"
          onClick={onScrollToNow}
          className="flex h-11 min-w-11 items-center justify-center rounded-full border border-accent/40 bg-accent/10 px-4 text-sm font-semibold text-accent transition-colors hover:bg-accent/15"
        >
          今
        </button>
      </div>
    </header>
  );
}
