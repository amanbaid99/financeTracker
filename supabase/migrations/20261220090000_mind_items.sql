-- On my mind: money wants and worries written down to get them out of your
-- head. Nothing here touches goals or the budget until you make one a goal.
create table public.mind_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  text text not null check (char_length(btrim(text)) between 1 and 200),
  kind text not null default 'want' check (kind in ('want', 'worry')),
  -- A rough price for a want, in whole rupees. Blank when you don't know.
  price bigint check (price is null or (price > 0 and price <= 1000000000)),
  -- For a worry: what would settle it.
  fix text check (fix is null or char_length(fix) <= 300),
  status text not null default 'open' check (status in ('open', 'handled', 'goal')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index mind_items_user_id_idx on public.mind_items (user_id, created_at);
alter table public.mind_items enable row level security;
revoke all on public.mind_items from public, anon;
grant select, insert, update, delete on public.mind_items to authenticated, service_role;
create policy "Read own mind items" on public.mind_items for select to authenticated using (user_id = (select auth.uid()));
create policy "Create own mind items" on public.mind_items for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Update own mind items" on public.mind_items for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Delete own mind items" on public.mind_items for delete to authenticated using (user_id = (select auth.uid()));
