-- 既存行は default 'on' により仕事用(ON)へ移行する。
alter table public.todos
  add column mode text not null default 'on';

alter table public.todos
  add constraint todos_mode_check check (mode in ('on', 'off'));

create index todos_mode_sort_order_idx on public.todos (mode, sort_order);
