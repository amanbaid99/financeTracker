-- Tabs the owner hid in Settings (28 Dec 2026). Only Goals and Net worth
-- can be hidden; Status and Budget always show. RLS on profiles already
-- limits each row to its owner.
alter table public.profiles
  add column if not exists hidden_tabs text[] not null default '{}'
  constraint profiles_hidden_tabs_check
    check (hidden_tabs <@ array['goals', 'net-worth']::text[]);
