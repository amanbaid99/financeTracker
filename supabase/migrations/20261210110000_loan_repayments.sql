-- Payments logged against a loan with no EMI (a credit line, money owed to
-- someone): any amount, any day, with an optional note. They sit beside EMI
-- payments; only EMIs stay one per due date.
alter table public.loan_payments
  add column if not exists kind text not null default 'emi'
    check (kind in ('emi', 'repayment')),
  add column if not exists note text check (char_length(note) <= 200);

alter table public.loan_payments
  drop constraint if exists loan_payments_loan_id_due_date_key;
create unique index if not exists loan_payments_emi_once
  on public.loan_payments (loan_id, due_date) where kind = 'emi';
