"use client";

import { useId, useState } from "react";

type AddTodoFormProps = {
  existingTags: string[];
  onAdd: (title: string, tags: string[]) => void;
};

export function AddTodoForm({ existingTags, onAdd }: AddTodoFormProps) {
  const [title, setTitle] = useState("");
  const [tagInput, setTagInput] = useState("");
  const datalistId = useId();

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;

    const tags = tagInput
      .split(/[,、\s]+/)
      .map((tag) => tag.trim())
      .filter(Boolean);

    onAdd(trimmedTitle, tags);
    setTitle("");
    setTagInput("");
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-wrap items-stretch gap-3 rounded-2xl border border-line bg-surface p-4"
    >
      <input
        type="text"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="タイトル入力"
        aria-label="ToDoのタイトル"
        className="h-11 min-w-[160px] flex-1 rounded-xl border border-line bg-surface-2 px-4 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none"
      />
      <input
        type="text"
        list={datalistId}
        value={tagInput}
        onChange={(event) => setTagInput(event.target.value)}
        placeholder="タグ入力"
        aria-label="タグ(カンマ区切りで複数可)"
        className="h-11 min-w-[140px] flex-1 rounded-xl border border-line bg-surface-2 px-4 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none sm:flex-none sm:w-48"
      />
      <datalist id={datalistId}>
        {existingTags.map((tag) => (
          <option key={tag} value={tag} />
        ))}
      </datalist>
      <button
        type="submit"
        className="h-11 w-full flex-none rounded-xl bg-accent px-6 text-sm font-semibold text-canvas transition-colors hover:bg-indigo-300 sm:w-auto"
      >
        追加
      </button>
    </form>
  );
}
