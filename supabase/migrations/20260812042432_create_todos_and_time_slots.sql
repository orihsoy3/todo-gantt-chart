create table public.todos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  tags text[] not null default '{}',
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  sort_order double precision not null
);

create index todos_sort_order_idx on public.todos (sort_order);

create table public.time_slots (
  id uuid primary key default gen_random_uuid(),
  todo_id uuid not null references public.todos (id) on delete cascade,
  slot_start timestamptz not null,
  constraint time_slots_todo_id_slot_start_key unique (todo_id, slot_start)
);

create index time_slots_slot_start_idx on public.time_slots (slot_start);

alter table public.todos enable row level security;
alter table public.time_slots enable row level security;

create policy "Anonymous users can read todos"
  on public.todos
  for select
  to anon
  using (true);

create policy "Anonymous users can read time slots"
  on public.time_slots
  for select
  to anon
  using (true);

revoke all on table public.todos from anon, authenticated;
revoke all on table public.time_slots from anon, authenticated;
grant select on table public.todos to anon;
grant select on table public.time_slots to anon;
grant all on table public.todos to service_role;
grant all on table public.time_slots to service_role;

alter table public.todos replica identity full;
alter table public.time_slots replica identity full;

alter publication supabase_realtime add table public.todos;
alter publication supabase_realtime add table public.time_slots;
