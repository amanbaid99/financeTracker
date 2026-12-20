-- Payday (owner, 20 Dec 2026): one tap on Status adds the month's fixed costs
-- from Budget to To pay. Items from one payday share a batch ("fixed-2027-01"),
-- so the same month isn't added twice and Undo removes exactly those items.
-- Typed To pay and Credit items have no batch. Existing runway_items policies
-- (owner only) cover the new column.

alter table public.runway_items
  add column if not exists batch text
  check (batch is null or batch ~ '^fixed-[0-9]{4}-[0-9]{2}$');

create index if not exists runway_items_user_batch
  on public.runway_items (user_id, batch) where batch is not null;
