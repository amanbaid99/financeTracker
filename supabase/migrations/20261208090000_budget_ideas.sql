-- Budget ideas: what-if copies of the budget to play with. The real budget
-- (budget_ratio_plans) only changes when you press Use this budget.
create table public.budget_ideas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  budget jsonb not null check (jsonb_typeof(budget) = 'object' and octet_length(budget::text) <= 50000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index budget_ideas_user_id_idx on public.budget_ideas (user_id, created_at);
alter table public.budget_ideas enable row level security;
revoke all on public.budget_ideas from public, anon;
grant select, insert, update, delete on public.budget_ideas to authenticated, service_role;
create policy "Read own budget ideas" on public.budget_ideas for select to authenticated using (user_id = (select auth.uid()));
create policy "Create own budget ideas" on public.budget_ideas for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Update own budget ideas" on public.budget_ideas for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Delete own budget ideas" on public.budget_ideas for delete to authenticated using (user_id = (select auth.uid()));
