-- Home card (owner, 25 Dec 2026): one card is kept for home spends that
-- count with Mom. Its spends from alert emails show on Household by
-- themselves as Unallocated until the owner gives each a type.
--   settings.household_card_id: the card; household_card_since: spends from
--   this day on count (so older ones don't flood in).
--   household_entries.card_txn_id: a card spend the owner typed or removed.
--   household_entries.ignored: removed (not a home spend), kept so it
--   doesn't come back.

alter table public.settings
  add column household_card_id uuid references public.credit_cards (id) on delete set null,
  add column household_card_since date;

alter table public.household_entries
  add column card_txn_id uuid references public.card_transactions (id) on delete cascade,
  add column ignored boolean not null default false;
create unique index household_entries_card_txn on public.household_entries (card_txn_id)
  where card_txn_id is not null;
