-- Split a spend (owner, 31 Dec 2026): only your share counts. The rest is
-- owed to you by someone (and closes when their money is matched as paid
-- back), or went toward a loan from a person, such as Mom's.
create table public.spend_splits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  spend_source text not null check (spend_source in ('card', 'bank')),
  spend_id uuid not null,
  your_share bigint not null check (your_share >= 0),
  who text check (who is null or char_length(who) between 1 and 60),
  loan_id uuid references public.loans (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, spend_source, spend_id)
);
alter table public.spend_splits enable row level security;

create or replace function public.split_parts_are_mine(
  p_source text, p_spend uuid, p_share bigint, p_loan uuid
) returns boolean
language sql stable security invoker set search_path = ''
as $$
  select (
      (p_source = 'card' and exists (
        select 1 from public.card_transactions c
        where c.id = p_spend and c.user_id = (select auth.uid()) and c.kind = 'spend'
          and p_share <= c.amount))
      or (p_source = 'bank' and exists (
        select 1 from public.bank_transactions b
        where b.id = p_spend and b.user_id = (select auth.uid()) and b.kind = 'debit'
          and p_share <= b.amount))
    )
    and (p_loan is null or exists (
      select 1 from public.loans l where l.id = p_loan and l.user_id = (select auth.uid())));
$$;

create policy spend_splits_owner_read on public.spend_splits for select to authenticated
  using (user_id = (select auth.uid()));
create policy spend_splits_owner_insert on public.spend_splits for insert to authenticated
  with check (user_id = (select auth.uid())
    and public.split_parts_are_mine(spend_source, spend_id, your_share, loan_id));
create policy spend_splits_owner_update on public.spend_splits for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
    and public.split_parts_are_mine(spend_source, spend_id, your_share, loan_id));
create policy spend_splits_owner_delete on public.spend_splits for delete to authenticated
  using (user_id = (select auth.uid()));

-- One friend's payment can pay back several spends: a credit can have one
-- row per spend now, and one "no" row at most.
alter table public.spend_paybacks drop constraint if exists spend_paybacks_user_id_credit_id_key;
create unique index if not exists spend_paybacks_credit_spend
  on public.spend_paybacks (user_id, credit_id, spend_source, spend_id) nulls not distinct;
