import { unauthorizedUnlessAuthed } from "@/lib/auth/request";
import { errorResponse, jsonResponse } from "@/lib/api-response";
import {
  toTimeSlot,
  toTodo,
  type TimeSlotRow,
  type TodoRow,
} from "@/lib/supabase/mappers";
import { withSupabaseRetry } from "@/lib/supabase/retry";
import { createServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isValidDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

export async function GET(request: Request) {
  const unauthorized = await unauthorizedUnlessAuthed(request);
  if (unauthorized) return unauthorized;

  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  if (!isValidDate(from) || !isValidDate(to) || Date.parse(from) >= Date.parse(to)) {
    return errorResponse("取得期間が不正です");
  }

  const supabase = createServerClient();
  const [todosResult, slotsResult] = await Promise.all([
    withSupabaseRetry(() =>
      supabase
        .from("todos")
        .select("id,title,tags,completed_at,created_at,sort_order")
        .is("completed_at", null)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
    ),
    withSupabaseRetry(() =>
      supabase
        .from("time_slots")
        .select("id,todo_id,slot_start")
        .gte("slot_start", new Date(from).toISOString())
        .lt("slot_start", new Date(to).toISOString()),
    ),
  ]);

  if (todosResult.error) {
    return errorResponse(todosResult.error.message, 500);
  }
  if (slotsResult.error) {
    return errorResponse(slotsResult.error.message, 500);
  }

  const todos = (todosResult.data as TodoRow[]).map(toTodo);
  const activeIds = new Set(todos.map((todo) => todo.id));
  const slots = (slotsResult.data as TimeSlotRow[])
    .filter((slot) => activeIds.has(slot.todo_id))
    .map(toTimeSlot);

  return jsonResponse({ todos, slots });
}

export async function POST(request: Request) {
  const unauthorized = await unauthorizedUnlessAuthed(request);
  if (unauthorized) return unauthorized;

  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return errorResponse("リクエストが不正です");

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const tags = Array.isArray(body.tags)
    ? body.tags.filter((tag): tag is string => typeof tag === "string").map((tag) => tag.trim())
    : [];

  if (!title) return errorResponse("タイトルを入力してください");
  if (title.length > 500) return errorResponse("タイトルが長すぎます");

  const supabase = createServerClient();
  const { data: lastTodo, error: orderError } = await withSupabaseRetry(() =>
    supabase.from("todos").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle(),
  );

  if (orderError) return errorResponse(orderError.message, 500);

  // 同時追加で同じ最大値+1にならないよう、小数でずらす
  const sortOrder =
    (typeof lastTodo?.sort_order === "number" ? lastTodo.sort_order : 0) + 1 + Math.random();
  const { data, error } = await withSupabaseRetry(() =>
    supabase
      .from("todos")
      .insert({ title, tags: Array.from(new Set(tags.filter(Boolean))), sort_order: sortOrder })
      .select("id,title,tags,completed_at,created_at,sort_order")
      .single(),
  );

  if (error) return errorResponse(error.message, 500);
  return jsonResponse(toTodo(data as TodoRow), { status: 201 });
}

export async function PATCH(request: Request) {
  const unauthorized = await unauthorizedUnlessAuthed(request);
  if (unauthorized) return unauthorized;

  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return errorResponse("リクエストが不正です");

  const supabase = createServerClient();

  if (body.action === "completion") {
    if (typeof body.id !== "string") return errorResponse("Todo IDが不正です");
    if (body.completedAt !== null && !isValidDate(body.completedAt)) {
      return errorResponse("完了日時が不正です");
    }

    const completedAt = body.completedAt ? new Date(body.completedAt).toISOString() : null;
    const { data, error } = await withSupabaseRetry(() =>
      supabase
        .from("todos")
        .update({ completed_at: completedAt })
        .eq("id", body.id)
        .select("id,title,tags,completed_at,created_at,sort_order")
        .single(),
    );

    if (error) return errorResponse(error.message, error.code === "PGRST116" ? 404 : 500);
    return jsonResponse(toTodo(data as TodoRow));
  }

  if (body.action === "reorder" && Array.isArray(body.items)) {
    const items = body.items.filter(
      (item): item is { id: string; sortOrder: number } =>
        isRecord(item) && typeof item.id === "string" && typeof item.sortOrder === "number",
    );
    if (items.length !== body.items.length || new Set(items.map((item) => item.id)).size !== items.length) {
      return errorResponse("並び替えデータが不正です");
    }

    const results = await Promise.all(
      items.map((item) =>
        withSupabaseRetry(() =>
          supabase.from("todos").update({ sort_order: item.sortOrder }).eq("id", item.id),
        ),
      ),
    );
    const failed = results.find((result) => result.error);
    if (failed?.error) return errorResponse(failed.error.message, 500);
    return jsonResponse({ ok: true });
  }

  return errorResponse("更新内容が不正です");
}

export async function DELETE(request: Request) {
  const unauthorized = await unauthorizedUnlessAuthed(request);
  if (unauthorized) return unauthorized;

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return errorResponse("Todo IDが必要です");

  const { error } = await withSupabaseRetry(() =>
    createServerClient().from("todos").delete().eq("id", id),
  );
  if (error) return errorResponse(error.message, 500);

  return jsonResponse({ ok: true });
}
