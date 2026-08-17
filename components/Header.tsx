"use client";

import { formatDateTimeLabel } from "@/lib/time";

type HeaderProps = {
  now: Date;
  onScrollToNow: () => void;
};

export function Header({ now, onScrollToNow }: HeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-5 py-4">
      <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">ToDo ガントチャート</h1>
      <div className="flex items-center gap-3">
        <time className="text-sm text-muted sm:text-base" dateTime={now.toISOString()}>
          {formatDateTimeLabel(now)}
        </time>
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
