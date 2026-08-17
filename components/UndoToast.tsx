"use client";

type UndoToastProps = {
  title: string;
  onUndo: () => void;
};

export function UndoToast({ title, onUndo }: UndoToastProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4">
      <div className="pointer-events-auto flex items-center gap-4 rounded-full border border-line bg-surface px-5 py-3 shadow-lg shadow-black/10">
        <span className="text-sm text-ink">「{title}」を完了しました</span>
        <button
          type="button"
          onClick={onUndo}
          className="text-sm font-semibold text-accent hover:text-accent-hover"
        >
          元に戻す
        </button>
      </div>
    </div>
  );
}
