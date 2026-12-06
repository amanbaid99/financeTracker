-- Free lounge visits by type (domestic, international) and period (month,
-- quarter, year). Null: not added. {}: no lounge access. Example:
-- {"domestic": {"count": 4, "per": "quarter"}, "international": {"count": 2, "per": "year"}}
alter table public.credit_cards
  add column lounge_allowances jsonb
  check (lounge_allowances is null or jsonb_typeof(lounge_allowances) = 'object');

-- The old quarterly number becomes the domestic allowance.
update public.credit_cards
  set lounge_allowances = case
    when lounges_per_quarter = 0 then '{}'::jsonb
    else jsonb_build_object('domestic', jsonb_build_object('count', lounges_per_quarter, 'per', 'quarter'))
  end
  where lounges_per_quarter is not null;

-- Visits logged against the quarterly allowance count as domestic.
update public.card_lounge_visits set rule_id = 'domestic' where rule_id = 'quarter';
