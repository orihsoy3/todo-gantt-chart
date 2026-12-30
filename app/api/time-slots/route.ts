import { unauthorizedUnlessAuthed } from "@/lib/auth/request";
import { errorResponse, jsonResponse } from "@/lib/api-response";
import { parseAppMode, type AppMode } from "@/lib/mode";
import {
  toTimeSlot,
  type TimeSlotRow,
} from "@/lib/supabase/mappers";
import { withSupabaseRetry } from "@/lib/supabase/retry";
import { createServerClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function normalizeDate(value: unknown): string | null {
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) return null;
  return new Date(value).toISOString();
}

function normalizeDates(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const dates = value.map(normalizeDate);
  if (dates.some((date) => date === null)) return null;
  return dates as string[];
}

async function todoBelongsToMode(
  supabase: SupabaseClient,
  todoId: string,
  mode: AppMode,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const { data, error } = await withSupabaseRetry(() =>
    supabase.from("todos").select("id").eq("id", todoId).eq("mode", mode).maybeSingle(),
  );
  if (error) return { ok: false, status: 500, message: error.message };
  if (!data) return { ok: false, status: 404, message: "Todoが見つかりません" };
  return { ok: true };
}

export async function POST(request: Request) {
  const unauthorized = await unauthorizedUnlessAuthed(request);
  if (unauthorized) return unauthorized;

  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body) || typeof body.todoId !== "string") {
    return errorResponse("リクエストが不正です");
  }

  const slotStart = normalizeDate(body.slotStart);
  const mode = parseAppMode(body.mode);
  if (!slotStart) return errorResponse("スロット日時が不正です");
  if (!mode) return errorResponse("モードが不正です");

  const supabase = createServerClient();
  const ownership = await todoBelongsToMode(supabase, body.todoId, mode);
  if (!ownership.ok) return errorResponse(ownership.message, ownership.status);

  const { data, error } = await withSupabaseRetry(() =>
    supabase
      .from("time_slots")
      .insert({ todo_id: body.todoId, slot_start: slotStart })
      .select("id,todo_id,slot_start")
      .single(),
  );

  if (error) {
    return errorResponse(
      error.code === "23505" ? "このマスはすでに登録されています" : error.message,
      error.code === "23503" ? 404 : 500,
    );
  }

  return jsonResponse(toTimeSlot(data as TimeSlotRow), { status: 201 });
}

export async function DELETE(request: Request) {
  const unauthorized = await unauthorizedUnlessAuthed(request);
  if (unauthorized) return unauthorized;

  const { searchParams } = new URL(request.url);
  const todoId = searchParams.get("todoId");
  const slotStart = normalizeDate(searchParams.get("slotStart"));
  const mode = parseAppMode(searchParams.get("mode"));
  if (!todoId || !slotStart) return errorResponse("削除対象が不正です");
  if (!mode) return errorResponse("モードが不正です");

  const supabase = createServerClient();
  const ownership = await todoBelongsToMode(supabase, todoId, mode);
  if (!ownership.ok) return errorResponse(ownership.message, ownership.status);

  const { error } = await withSupabaseRetry(() =>
    supabase.from("time_slots").delete().eq("todo_id", todoId).eq("slot_start", slotStart),
  );

  if (error) return errorResponse(error.message, 500);
  return jsonResponse({ ok: true });
}

export async function PATCH(request: Request) {
  const unauthorized = await unauthorizedUnlessAuthed(request);
  if (unauthorized) return unauthorized;

  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body) || typeof body.todoId !== "string") {
    return errorResponse("リクエストが不正です");
  }

  const oldSlotStarts = normalizeDates(body.oldSlotStarts);
  const newSlotStarts = normalizeDates(body.newSlotStarts);
  const mode = parseAppMode(body.mode);
  if (
    !oldSlotStarts ||
    !newSlotStarts ||
    oldSlotStarts.length === 0 ||
    oldSlotStarts.length !== newSlotStarts.length
  ) {
    return errorResponse("移動対象のスロットが不正です");
  }
  if (!mode) return errorResponse("モードが不正です");

  const supabase = createServerClient();
  const ownership = await todoBelongsToMode(supabase, body.todoId, mode);
  if (!ownership.ok) return errorResponse(ownership.message, ownership.status);

  const { error: deleteError } = await withSupabaseRetry(() =>
    supabase.from("time_slots").delete().eq("todo_id", body.todoId).in("slot_start", oldSlotStarts),
  );

  if (deleteError) return errorResponse(deleteError.message, 500);

  const { data, error: insertError } = await withSupabaseRetry(() =>
    supabase
      .from("time_slots")
      .insert(newSlotStarts.map((slotStart) => ({ todo_id: body.todoId, slot_start: slotStart })))
      .select("id,todo_id,slot_start"),
  );

  if (insertError) {
    const { error: restoreError } = await withSupabaseRetry(() =>
      supabase
        .from("time_slots")
        .insert(oldSlotStarts.map((slotStart) => ({ todo_id: body.todoId, slot_start: slotStart }))),
    );
    const detail = restoreError
      ? `${insertError.message}（元の配置の復元にも失敗しました: ${restoreError.message}）`
      : insertError.message;
    return errorResponse(detail, 500);
  }

  return jsonResponse((data as TimeSlotRow[]).map(toTimeSlot));
}
