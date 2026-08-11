"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TAG_PALETTE, type TagColor } from "./colors";
import type { Todo } from "./types";

/**
 * タグに初めて出会った順番でパレットを巡回的に割り当て、以後は同じ色を保つ。
 * (ToDoが完了して一時的にそのタグが表示から消えても、色の再割り当ては起きない)
 */
export function useTagColorRegistry(todos: Todo[]) {
  const seenRef = useRef<Set<string>>(new Set());
  const [tagOrder, setTagOrder] = useState<string[]>([]);

  useEffect(() => {
    const newTags: string[] = [];
    for (const todo of todos) {
      for (const tag of todo.tags) {
        if (!seenRef.current.has(tag)) {
          seenRef.current.add(tag);
          newTags.push(tag);
        }
      }
    }
    if (newTags.length > 0) {
      // 新しいタグに初めて出会った時だけ登録順リストへ追記する(外部状態への同期)。
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTagOrder((prev) => [...prev, ...newTags]);
    }
  }, [todos]);

  const colorMap = useMemo(() => {
    const map = new Map<string, TagColor>();
    tagOrder.forEach((tag, index) => {
      map.set(tag, TAG_PALETTE[index % TAG_PALETTE.length]);
    });
    return map;
  }, [tagOrder]);

  const getTagColor = useCallback(
    (tag: string): TagColor => colorMap.get(tag) ?? TAG_PALETTE[0],
    [colorMap],
  );

  return { getTagColor };
}
