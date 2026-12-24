-- Salary month Skip (owner, 24 Dec 2026): the salary month the owner chose
-- not to start, so Status stops asking for it. Owner-only settings policies
-- cover it.
alter table public.settings
  add column salary_skip text check (salary_skip is null or salary_skip ~ '^salary-[0-9]{4}-[0-9]{2}$');
