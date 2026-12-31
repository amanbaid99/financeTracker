-- Self loan (owner, 31 Dec 2026): big payments the bank could cover but
-- the Budget hadn't planned. You lend the Budget the money, so Overall
-- isn't knocked down, then pay it back over a few months. "took" adds to
-- what you owe yourself, "paid" takes off it. One goal (goals.self_loan)
-- has what's left as its target, so Budget plans the payback.
create table public.self_loan_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('took', 'paid')),
  amount bigint not null check (amount between 1 and 100000000),
  on_date date not null,
  note text check (note is null or char_length(note) between 1 and 60),
  created_at timestamptz not null default now()
);
alter table public.self_loan_entries enable row level security;
create index self_loan_entries_user on public.self_loan_entries (user_id, on_date);

create policy self_loan_owner_read on public.self_loan_entries for select to authenticated
  using (user_id = (select auth.uid()));
create policy self_loan_owner_insert on public.self_loan_entries for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy self_loan_owner_update on public.self_loan_entries for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy self_loan_owner_delete on public.self_loan_entries for delete to authenticated
  using (user_id = (select auth.uid()));
grant select, insert, update, delete on public.self_loan_entries to authenticated;

alter table public.goals add column if not exists self_loan boolean not null default false;
create unique index if not exists goals_one_self_loan on public.goals (user_id) where self_loan;

-- What's left goes to the goal's target whenever the log changes.
create or replace function public.sync_self_loan_goal()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := coalesce(new.user_id, old.user_id);
begin
  update public.goals
    set target_today = greatest(0, coalesce((
      select sum(case when e.kind = 'took' then e.amount else -e.amount end)
      from public.self_loan_entries e where e.user_id = v_user), 0))
    where user_id = v_user and self_loan;
  return null;
end;
$$;

create trigger self_loan_entries_sync
  after insert or update or delete on public.self_loan_entries
  for each row execute function public.sync_self_loan_goal();
