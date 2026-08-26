"use client";

import { useMemo, useState } from "react";

type AddTodoFormProps = {
  existingTags: string[];
  onAdd: (title: string, tags: string[]) => Promise<void>;
  isSaving: boolean;
};

function parseTags(value: string): string[] {
  return value
    .split(/[,、\s]+/)
    .map((tag) => tag.trim())
    .filter(Boolean);
}

/** 入力中の末尾トークン(カンマ区切りの最後の断片)を返す。 */
function getActiveTagToken(value: string): string {
  if (/[,、\s]$/.test(value)) return "";
  const parts = value.split(/[,、\s]+/);
  return (parts[parts.length - 1] ?? "").trim();
}

export function AddTodoForm({ existingTags, onAdd, isSaving }: AddTodoFormProps) {
  const [title, setTitle] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [showTagSuggestions, setShowTagSuggestions] = useState(false);

  const tagSuggestions = useMemo(() => {
    const activeToken = getActiveTagToken(tagInput);
    const committed = /[,、\s]$/.test(tagInput)
      ? parseTags(tagInput)
      : parseTags(tagInput).slice(0, -1);
    const selected = new Set(committed);
    const query = activeToken.toLowerCase();

    return existingTags
      .filter((tag) => !selected.has(tag))
      .filter((tag) => (query ? tag.toLowerCase().includes(query) : true))
      .slice(0, 8);
  }, [existingTags, tagInput]);

  const applyTagSuggestion = (tag: string) => {
    const activeToken = getActiveTagToken(tagInput);
    const endsWithSeparator = /[,、\s]$/.test(tagInput);
    const base = endsWithSeparator
      ? tagInput
      : tagInput.slice(0, tagInput.length - activeToken.length);
    const prefix = base.trimEnd();
    setTagInput(prefix ? `${prefix} ${tag} ` : `${tag} `);
    setShowTagSuggestions(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;

    const tags = parseTags(tagInput);

    try {
      await onAdd(trimmedTitle, tags);
      setTitle("");
      setTagInput("");
      setShowTagSuggestions(false);
    } catch {
      // Dashboard側にエラーを表示し、入力内容は再試行できるよう残す。
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-wrap items-stretch gap-3 rounded-2xl border border-line bg-surface p-4"
    >
      <input
        type="text"
        value={title}
        disabled={isSaving}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="ToDo入力"
        aria-label="ToDoのタイトル"
        className="h-11 min-w-[160px] flex-1 rounded-xl border border-line bg-surface-2 px-4 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none"
      />
      <div className="relative z-[60] min-w-[140px] flex-1 sm:flex-none sm:w-48">
        <input
          type="text"
          value={tagInput}
          disabled={isSaving}
          onChange={(event) => {
            setTagInput(event.target.value);
            setShowTagSuggestions(true);
          }}
          onFocus={() => setShowTagSuggestions(true)}
          onBlur={() => {
            // クリックで候補を選べるよう、フォーカス喪失を少し遅らせる。
            window.setTimeout(() => setShowTagSuggestions(false), 120);
          }}
          placeholder="タグ入力"
          aria-label="タグ(カンマ区切りで複数可)"
          aria-autocomplete="list"
          aria-expanded={showTagSuggestions && tagSuggestions.length > 0}
          className="h-11 w-full rounded-xl border border-line bg-surface-2 px-4 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none"
        />
        {showTagSuggestions && tagSuggestions.length > 0 && (
          <ul
            role="listbox"
            aria-label="タグの候補"
            className="absolute bottom-full left-0 z-[70] mb-2 max-h-48 w-full overflow-auto rounded-xl border border-line bg-surface py-1 shadow-lg shadow-black/10"
          >
            {tagSuggestions.map((tag) => (
              <li key={tag}>
                <button
                  type="button"
                  role="option"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => applyTagSuggestion(tag)}
                  className="flex w-full px-3 py-2 text-left text-sm text-ink hover:bg-accent/15"
                >
                  {tag}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <button
        type="submit"
        disabled={isSaving}
        className="h-11 w-full flex-none rounded-xl bg-accent px-6 text-sm font-semibold text-on-accent transition-colors hover:bg-accent-hover disabled:cursor-wait disabled:opacity-60 sm:w-auto"
      >
        {isSaving ? "保存中…" : "追加"}
      </button>
    </form>
  );
}
