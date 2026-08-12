import type { TimeSlotAssignment, Todo } from "@/lib/types";

export type TodoRow = {
  id: string;
  title: string;
  tags: string[];
  completed_at: string | null;
  created_at: string;
  sort_order: number;
};

export type TimeSlotRow = {
  id: string;
  todo_id: string;
  slot_start: string;
};

export function toTodo(row: TodoRow): Todo {
  return {
    id: row.id,
    title: row.title,
    tags: row.tags,
    completedAt: row.completed_at ? new Date(row.completed_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
    sortOrder: row.sort_order,
  };
}

export function toTimeSlot(row: TimeSlotRow): TimeSlotAssignment {
  return {
    id: row.id,
    todoId: row.todo_id,
    slotStart: new Date(row.slot_start).toISOString(),
  };
}
