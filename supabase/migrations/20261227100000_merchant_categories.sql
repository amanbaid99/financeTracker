-- Your own category for a card merchant (owner, 27 Dec 2026): tap a spend
-- under Others on Spending and pick where it belongs. Saved per merchant,
-- so every spend from it, past and future, goes there. `merchant` is the
-- name from the alert, trimmed and in lower case.

create table public.merchant_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  merchant text not null check (char_length(merchant) between 1 and 120),
  category text not null check (category in
    ('food', 'groceries', 'shopping', 'travel', 'bills', 'fun', 'health', 'others')),
  created_at timestamptz not null default now(),
  unique (user_id, merchant)
);
alter table public.merchant_categories enable row level security;

create policy merchant_categories_owner_read on public.merchant_categories for select to authenticated
  using (user_id = (select auth.uid()));
create policy merchant_categories_owner_insert on public.merchant_categories for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy merchant_categories_owner_update on public.merchant_categories for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy merchant_categories_owner_delete on public.merchant_categories for delete to authenticated
  using (user_id = (select auth.uid()));
