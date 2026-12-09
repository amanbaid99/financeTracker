-- What the bank says you've spent this card year (from its app or chat), and
-- the day you read it. Milestones then count from it plus alert-email spends
-- after that day, instead of adding up bills.
alter table public.credit_cards
  add column bank_spent bigint check (bank_spent >= 0 and bank_spent <= 100000000000),
  add column bank_spent_on date;
