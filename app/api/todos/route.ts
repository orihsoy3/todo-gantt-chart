import { unauthorizedUnlessAuthed } from "@/lib/auth/request";
import { errorResponse, jsonResponse } from "@/lib/api-response";
import { parseAppMode } from "@/lib/mode";
import {
  toTimeSlot,
  toTodo,
  type TimeSlotRow,
  type TodoRow,
} from "@/lib/supabase/mappers";
import { fetchAllPages } from "@/lib/supabase/paginate";
import { withSupabaseRetry } from "@/lib/supabase/retry";
import { createServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const TODO_COLUMNS = "id,title,tags,completed_at,created_at,sort_order,mode";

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
  const mode = parseAppMode(searchParams.get("mode"));

  if (!isValidDate(from) || !isValidDate(to) || Date.parse(from) >= Date.parse(to)) {
    return errorResponse("取得期間が不正です");
  }
  if (!mode) return errorResponse("モードが不正です");

  const supabase = createServerClient();
  const fromIso = new Date(from).toISOString();
  const toIso = new Date(to).toISOString();
  const [todosResult, slotsResult] = await Promise.all([
    fetchAllPages<TodoRow>((rangeFrom, rangeTo) =>
      supabase
        .from("todos")
        .select(TODO_COLUMNS)
        .eq("mode", mode)
        .is("completed_at", null)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .range(rangeFrom, rangeTo),
    ),
    fetchAllPages<TimeSlotRow>((rangeFrom, rangeTo) =>
      supabase
        .from("time_slots")
        .select("id,todo_id,slot_start,todos!inner(mode,completed_at)")
        .eq("todos.mode", mode)
        .is("todos.completed_at", null)
        .gte("slot_start", fromIso)
        .lt("slot_start", toIso)
        .order("slot_start", { ascending: true })
        .order("id", { ascending: true })
        .range(rangeFrom, rangeTo),
    ),
  ]);

  if (todosResult.error) {
    return errorResponse(todosResult.error.message, 500);
  }
  if (slotsResult.error) {
    return errorResponse(slotsResult.error.message, 500);
  }
  if (!todosResult.data || !slotsResult.data) {
    return errorResponse("データ取得に失敗しました", 500);
  }

  try {
    const todos = todosResult.data.map(toTodo);
    const activeIds = new Set(todos.map((todo) => todo.id));
    const slots = slotsResult.data
      .filter((slot) => activeIds.has(slot.todo_id))
      .map(toTimeSlot);

    return jsonResponse({ todos, slots });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Todoの変換に失敗しました";
    return errorResponse(message, 500);
  }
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
  const mode = parseAppMode(body.mode);

  if (!title) return errorResponse("タイトルを入力してください");
  if (title.length > 500) return errorResponse("タイトルが長すぎます");
  if (!mode) return errorResponse("モードが不正です");

  const supabase = createServerClient();
  const { data: lastTodo, error: orderError } = await withSupabaseRetry(() =>
    supabase
      .from("todos")
      .select("sort_order")
      .eq("mode", mode)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle(),
  );

  if (orderError) return errorResponse(orderError.message, 500);

  // 同時追加で同じ最大値+1にならないよう、小数でずらす
  const sortOrder =
    (typeof lastTodo?.sort_order === "number" ? lastTodo.sort_order : 0) + 1 + Math.random();
  const { data, error } = await withSupabaseRetry(() =>
    supabase
      .from("todos")
      .insert({
        title,
        tags: Array.from(new Set(tags.filter(Boolean))),
        sort_order: sortOrder,
        mode,
      })
      .select(TODO_COLUMNS)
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

  const mode = parseAppMode(body.mode);
  if (!mode) return errorResponse("モードが不正です");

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
        .eq("mode", mode)
        .select(TODO_COLUMNS)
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

    const ids = items.map((item) => item.id);
    const { data: existing, error: existingError } = await withSupabaseRetry(() =>
      supabase.from("todos").select("id").eq("mode", mode).in("id", ids),
    );
    if (existingError) return errorResponse(existingError.message, 500);
    if ((existing ?? []).length !== ids.length) {
      return errorResponse("Todoが見つかりません", 404);
    }

    const results = await Promise.all(
      items.map((item) =>
        withSupabaseRetry(() =>
          supabase
            .from("todos")
            .update({ sort_order: item.sortOrder })
            .eq("id", item.id)
            .eq("mode", mode),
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

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const mode = parseAppMode(searchParams.get("mode"));
  if (!id) return errorResponse("Todo IDが必要です");
  if (!mode) return errorResponse("モードが不正です");

  const { data, error } = await withSupabaseRetry(() =>
    createServerClient().from("todos").delete().eq("id", id).eq("mode", mode).select("id"),
  );
  if (error) return errorResponse(error.message, 500);
  if (!data?.length) return errorResponse("Todoが見つかりません", 404);

  return jsonResponse({ ok: true });
}
