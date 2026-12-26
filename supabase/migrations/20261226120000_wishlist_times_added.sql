-- How many times a want was added (owner, 26 Dec 2026): adding an archived
-- or bought want again puts it back and counts it, and a want that keeps
-- coming back goes higher in the plan's order.
alter table public.mind_items
  add column if not exists times_added integer not null default 1
    check (times_added >= 1);
