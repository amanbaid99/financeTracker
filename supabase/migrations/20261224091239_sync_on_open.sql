-- Sync on open (owner, 24 Dec 2026). Opening the app asks the Gmail script to
-- check, unless a sync ran in the last 15 minutes: one the script ran on its
-- own (last_used_at, set when it posts), or one the app asked for, on open or
-- with Sync now (sync_tried_at).

alter table public.card_alert_keys add column sync_tried_at timestamptz;

-- Marks a sync as started for the signed-in owner and says whether to go
-- ahead. With p_force (Sync now) it always goes ahead. Without it (on open),
-- only if the script link is saved and nothing ran in the last 15 minutes.
-- One update, so two tabs opening at once can't both start one.
create function public.claim_sync(p_force boolean default false)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  with claimed as (
    update public.card_alert_keys
    set sync_tried_at = now()
    where user_id = (select auth.uid())
      and script_url is not null
      and (
        p_force
        or greatest(
          coalesce(last_used_at, '-infinity'::timestamptz),
          coalesce(sync_tried_at, '-infinity'::timestamptz)
        ) < now() - interval '15 minutes'
      )
    returning 1
  )
  select exists (select 1 from claimed);
$$;

revoke all on function public.claim_sync(boolean) from public;
grant execute on function public.claim_sync(boolean) to authenticated;
