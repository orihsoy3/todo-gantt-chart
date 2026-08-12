import type { TimeSlotAssignment, Todo } from "@/lib/types";

type DashboardData = {
  todos: Todo[];
  slots: TimeSlotAssignment[];
};

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    cache: "no-store",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  const body = (await response.json().catch(() => null)) as
    | (T & { error?: string })
    | { error?: string }
    | null;

  if (!response.ok) {
    throw new Error(body?.error ?? "Supabaseへの保存に失敗しました");
  }

  return body as T;
}

export function loadDashboard(from: string, to: string): Promise<DashboardData> {
  const params = new URLSearchParams({ from, to });
  return request<DashboardData>(`/api/todos?${params}`);
}

export function createTodo(title: string, tags: string[]): Promise<Todo> {
  return request<Todo>("/api/todos", {
    method: "POST",
    body: JSON.stringify({ title, tags }),
  });
}

export function setTodoCompletion(id: string, completedAt: string | null): Promise<Todo> {
  return request<Todo>("/api/todos", {
    method: "PATCH",
    body: JSON.stringify({ action: "completion", id, completedAt }),
  });
}

export function saveTodoOrder(items: Array<{ id: string; sortOrder: number }>): Promise<void> {
  return request<void>("/api/todos", {
    method: "PATCH",
    body: JSON.stringify({ action: "reorder", items }),
  });
}

export function removeTodo(id: string): Promise<void> {
  return request<void>(`/api/todos?id=${encodeURIComponent(id)}`, { method: "DELETE" });
}

export function createTimeSlot(
  todoId: string,
  slotStart: string,
): Promise<TimeSlotAssignment> {
  return request<TimeSlotAssignment>("/api/time-slots", {
    method: "POST",
    body: JSON.stringify({ todoId, slotStart }),
  });
}

export function removeTimeSlot(todoId: string, slotStart: string): Promise<void> {
  const params = new URLSearchParams({ todoId, slotStart });
  return request<void>(`/api/time-slots?${params}`, { method: "DELETE" });
}

export function moveTimeSlots(
  todoId: string,
  oldSlotStarts: string[],
  newSlotStarts: string[],
): Promise<TimeSlotAssignment[]> {
  return request<TimeSlotAssignment[]>("/api/time-slots", {
    method: "PATCH",
    body: JSON.stringify({ todoId, oldSlotStarts, newSlotStarts }),
  });
}
