-- A loan with no EMI (like money owed to family) can have a plan: how much
-- you mean to pay each month. Status lists what's left of it this month.
alter table public.loans
  add column monthly_plan integer
  check (monthly_plan is null or (monthly_plan > 0 and monthly_plan <= 100000000));
