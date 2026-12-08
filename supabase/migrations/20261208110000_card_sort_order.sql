-- The order the owner wants cards in (lowest first). Cards without one come
-- after, busiest first as before.
alter table public.credit_cards
  add column sort_order smallint check (sort_order between 0 and 100);
