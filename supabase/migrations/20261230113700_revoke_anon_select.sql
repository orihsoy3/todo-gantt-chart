-- 公開用キーによる直接読み取りを防ぐため、anon の SELECT ポリシーと SELECT 権限を取り消す。
-- アプリの読み書きはサーバー側の service_role を使うため、影響を受けない。
-- 本番には SQL Editor で先に実施済み。再実行しても結果は変わらない。
drop policy if exists "Anonymous users can read todos" on public.todos;
drop policy if exists "Anonymous users can read time slots" on public.time_slots;

revoke select on table public.todos from anon;
revoke select on table public.time_slots from anon;
