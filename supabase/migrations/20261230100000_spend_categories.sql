-- Spending is back (owner, 30 Dec 2026), with a category on every spend:
-- card spends and bank money out. Travel splits into Daily travel (cabs,
-- metro, fuel, autos) and Travel (trips). UPI payments get categories too.
-- Not personal is money that isn't Personal spending: to your own account,
-- investments, rent. Paid to people is UPI to a person the app can't place.

alter table public.merchant_categories
  drop constraint if exists merchant_categories_category_check;
alter table public.merchant_categories
  add constraint merchant_categories_category_check check (category in
    ('food', 'groceries', 'shopping', 'daily_travel', 'travel', 'bills', 'fun',
     'health', 'people', 'not_personal', 'others'));

-- One spend's own category, set by the owner. It wins over the payee's.
alter table public.card_transactions
  add column category text check (category is null or category in
    ('food', 'groceries', 'shopping', 'daily_travel', 'travel', 'bills', 'fun',
     'health', 'people', 'not_personal', 'others'));
alter table public.bank_transactions
  add column category text check (category is null or category in
    ('food', 'groceries', 'shopping', 'daily_travel', 'travel', 'bills', 'fun',
     'health', 'people', 'not_personal', 'others'));

-- Card spends: the owner could already update the bucket only (policy
-- card_txn_owner_bucket). Now the category too.
grant update (category) on public.card_transactions to authenticated;

-- Bank money: only the category column, only your own rows.
revoke update on public.bank_transactions from authenticated, anon;
grant update (category) on public.bank_transactions to authenticated;
create policy bank_txn_owner_category on public.bank_transactions for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
