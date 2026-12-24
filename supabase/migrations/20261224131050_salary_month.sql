-- Salary month (owner, 24 Dec 2026). When the salary lands in the bank (a
-- Kotak alert), Status offers to start the salary month: Budget's lines,
-- except Personal and EMIs that come from loans, go into Due this month as
-- To pay items, ticked off as they're paid. Items from one salary share a
-- batch ("salary-2026-12") so a month is added once and Undo removes exactly
-- those. `settings.salary_from` is who pays the salary, as the bank alert
-- names them, saved the first time the owner confirms it. Existing
-- runway_items and settings policies (owner only) cover the new columns.

alter table public.runway_items
  add column batch text check (batch is null or batch ~ '^salary-[0-9]{4}-[0-9]{2}$');
create index runway_items_user_batch
  on public.runway_items (user_id, batch) where batch is not null;

alter table public.settings
  add column salary_from text check (salary_from is null or char_length(salary_from) between 1 and 80);
