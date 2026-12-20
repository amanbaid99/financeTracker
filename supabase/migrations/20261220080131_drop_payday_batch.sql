-- Payday was removed (owner, 20 Dec 2026): runway_items.batch is unused.
drop index if exists public.runway_items_user_batch;
alter table public.runway_items drop column if exists batch;
