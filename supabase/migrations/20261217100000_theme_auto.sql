-- Automatic theme: follows the phone's light or dark setting (White by day,
-- Black at night). New accounts start on it; saved choices stay as they are.
alter table public.profiles drop constraint profiles_theme_check;
alter table public.profiles
  add constraint profiles_theme_check
  check (theme in ('auto', 'white', 'black', 'beige'));
alter table public.profiles alter column theme set default 'auto';
