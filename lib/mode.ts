export const APP_MODES = ["on", "off"] as const;

export type AppMode = (typeof APP_MODES)[number];

export const DEFAULT_APP_MODE: AppMode = "on";

export const APP_MODE_STORAGE_KEY = "todo-gantt-chart.mode";

export function isAppMode(value: unknown): value is AppMode {
  return value === "on" || value === "off";
}

export function parseAppMode(value: unknown): AppMode | null {
  return isAppMode(value) ? value : null;
}

export function oppositeAppMode(mode: AppMode): AppMode {
  return mode === "on" ? "off" : "on";
}

export function readStoredAppMode(): AppMode {
  if (typeof window === "undefined") return DEFAULT_APP_MODE;
  try {
    return parseAppMode(window.localStorage.getItem(APP_MODE_STORAGE_KEY)) ?? DEFAULT_APP_MODE;
  } catch {
    return DEFAULT_APP_MODE;
  }
}

export function writeStoredAppMode(mode: AppMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(APP_MODE_STORAGE_KEY, mode);
  } catch {
    // プライベートモード等で保存できなくても、画面上の切替は継続する
  }
}
