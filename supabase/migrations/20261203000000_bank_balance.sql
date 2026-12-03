-- The bank balance on the Cards page. Typed in by the owner, kept outside
-- net worth because it revolves every month. Null until first set.
alter table public.settings
  add column bank_balance bigint check (bank_balance is null or abs(bank_balance) <= 1000000000000),
  add column bank_balance_on date;
