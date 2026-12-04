-- Sync now: the link to the owner's Gmail script published as a web app, so
-- the app can ask it to check Gmail straight away. Only Google Apps Script
-- web app links are accepted.

alter table public.card_alert_keys
  add column script_url text check (
    script_url is null
    or script_url ~ '^https://script\.google\.com/macros/s/[A-Za-z0-9_-]{20,200}/exec$'
  );

create policy card_alert_key_owner_update on public.card_alert_keys for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
