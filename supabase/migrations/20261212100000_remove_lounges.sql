-- Lounge visits removed (owner, 12 Dec 2026): the visit log, the free
-- visit allowances and the old quarterly count.
drop table if exists public.card_lounge_visits;
alter table public.credit_cards drop column if exists lounge_allowances;
alter table public.credit_cards drop column if exists lounges_per_quarter;
-- Lounge rules read from card brochures.
update public.credit_cards
  set feature_details = feature_details - 'lounges'
  where feature_details ? 'lounges';
