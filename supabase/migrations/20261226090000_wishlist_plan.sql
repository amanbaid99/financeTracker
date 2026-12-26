-- Wishlist as a buying plan (owner, 26 Dec 2026).
-- really: Really want (true) or Nice to have (false), for the order.
-- paid_from: a bought want came out of this month's Personal or the pot.
-- wishlist_pot_since: the day the Wishlist pot started. Its amount is the
-- "Wishlist pot" line in the budget; the pot grows by it each salary after.
alter table public.mind_items
  add column if not exists really boolean not null default false,
  add column if not exists paid_from text
    check (paid_from is null or paid_from in ('month', 'pot'));

alter table public.settings
  add column if not exists wishlist_pot_since date;
