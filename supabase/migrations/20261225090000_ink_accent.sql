-- Ink: the Ascent look, near-black buttons with one tangerine highlight
-- (owner, 25 Dec 2026). New profiles start on it; existing choices stay.
alter table public.profiles drop constraint if exists profiles_accent_check;
alter table public.profiles
  add constraint profiles_accent_check check (
    accent in ('ink', 'green', 'teal', 'blue', 'indigo', 'violet', 'plum', 'rose', 'terracotta', 'gold', 'graphite')
  );
alter table public.profiles alter column accent set default 'ink';
