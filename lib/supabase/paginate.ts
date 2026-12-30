import { withSupabaseRetry } from "@/lib/supabase/retry";

/** Supabase Data API の max_rows 既定値。これより大きいページは欠落しうる。 */
export const SUPABASE_PAGE_SIZE = 1000;

const MAX_PAGES = 100;

type PageResult<T> = {
  data: T[] | null;
  error: { message: string } | null;
};

/**
 * max_rows を超える結果を、安定した並びのまま全件取得する。
 * 途中ページの失敗や上限超過は成功扱いにせず、呼び出し側へエラーを返す。
 */
export async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<PageResult<T>>,
): Promise<PageResult<T>> {
  const rows: T[] = [];

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const from = page * SUPABASE_PAGE_SIZE;
    const to = from + SUPABASE_PAGE_SIZE - 1;
    const result = await withSupabaseRetry(() => fetchPage(from, to));

    if (result.error) {
      return { data: null, error: result.error };
    }
    if (!result.data) {
      return { data: null, error: { message: "データ取得に失敗しました" } };
    }

    rows.push(...result.data);
    if (result.data.length < SUPABASE_PAGE_SIZE) {
      return { data: rows, error: null };
    }
  }

  return { data: null, error: { message: "取得件数が上限を超えました" } };
}
