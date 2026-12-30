-- Money a friend pays back (owner, 30 Dec 2026): a bank credit from a
-- person that paid back one of your spends, so it doesn't count as spent.
-- The app suggests matches; the owner says yes (a row with the spend) or
-- no (a row without one, so it isn't suggested again). One row per credit.

create table public.spend_paybacks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  credit_id uuid not null references public.bank_transactions (id) on delete cascade,
  spend_source text check (spend_source in ('card', 'bank')),
  spend_id uuid,
  amount bigint check (amount > 0),
  created_at timestamptz not null default now(),
  unique (user_id, credit_id),
  check ((spend_id is null) = (spend_source is null) and (spend_id is null) = (amount is null))
);
create index spend_paybacks_user_idx on public.spend_paybacks (user_id);
alter table public.spend_paybacks enable row level security;

-- The credit must be your money in; the spend, if any, your spend.
create or replace function public.payback_parts_are_mine(
  p_credit uuid, p_source text, p_spend uuid
) returns boolean
language sql stable security invoker set search_path = ''
as $$
  select exists (
      select 1 from public.bank_transactions t
      where t.id = p_credit and t.user_id = (select auth.uid()) and t.kind = 'credit')
    and (
      p_spend is null
      or (p_source = 'card' and exists (
        select 1 from public.card_transactions c
        where c.id = p_spend and c.user_id = (select auth.uid()) and c.kind = 'spend'))
      or (p_source = 'bank' and exists (
        select 1 from public.bank_transactions b
        where b.id = p_spend and b.user_id = (select auth.uid()) and b.kind = 'debit'))
    );
$$;

create policy spend_paybacks_owner_read on public.spend_paybacks for select to authenticated
  using (user_id = (select auth.uid()));
create policy spend_paybacks_owner_insert on public.spend_paybacks for insert to authenticated
  with check (user_id = (select auth.uid())
    and public.payback_parts_are_mine(credit_id, spend_source, spend_id));
create policy spend_paybacks_owner_delete on public.spend_paybacks for delete to authenticated
  using (user_id = (select auth.uid()));
