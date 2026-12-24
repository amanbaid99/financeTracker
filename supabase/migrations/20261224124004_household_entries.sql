-- Household and the account with Mom (owner, 24 Dec 2026). One row per log:
--   opening   what was owed to Mom when this started (not a spend)
--   spent     a household expense the owner paid; `counts` says whether it
--             goes against what's owed with Mom or is only tracked
--   mom_paid  something Mom paid for: owed to her
--   to_mom    money given to Mom (cash or paying her back)
--   deducted  taken off Mom's monthly money, settling what she owed
-- The balance (Mom owes you, when positive) is worked out in
-- lib/household.ts. Replaces the loan that was called Mom.

create table public.household_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('opening', 'spent', 'mom_paid', 'to_mom', 'deducted')),
  amount bigint not null check (amount > 0 and amount <= 100000000),
  on_date date not null,
  category text check (category is null or char_length(category) between 1 and 30),
  note text check (note is null or char_length(note) <= 200),
  counts boolean not null default true,
  created_at timestamptz not null default now()
);
create index household_entries_user_idx on public.household_entries (user_id, on_date);
alter table public.household_entries enable row level security;

create policy household_owner_read on public.household_entries for select to authenticated
  using (user_id = (select auth.uid()));
create policy household_owner_insert on public.household_entries for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy household_owner_update on public.household_entries for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy household_owner_delete on public.household_entries for delete to authenticated
  using (user_id = (select auth.uid()));
