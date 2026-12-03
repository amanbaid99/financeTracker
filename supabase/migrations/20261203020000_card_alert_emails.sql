-- Card spends from bank alert emails. A script in the owner's Google account
-- sends new alert emails to /sync/card-alerts with a private key; the app reads
-- them and calls ingest_card_alerts. The outstanding shown on a card is the
-- amount you typed plus spends after you typed it (outstanding_at).

alter table public.credit_cards
  add column last4 text check (last4 is null or last4 ~ '^[0-9]{4}$'),
  add column outstanding_at timestamptz;

-- Rows typed before this migration: count spends from the next day on.
update public.credit_cards
  set outstanding_at = (outstanding_on + 1)::timestamp at time zone 'Asia/Kolkata'
  where outstanding_on is not null and outstanding_at is null;

create table public.card_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  card_id uuid not null references public.credit_cards (id) on delete cascade,
  amount bigint not null check (amount > 0),
  kind text not null default 'spend' check (kind in ('spend', 'credit')),
  merchant text check (merchant is null or char_length(merchant) <= 80),
  happened_at timestamptz not null,
  source_id text not null check (char_length(source_id) between 1 and 200),
  created_at timestamptz not null default now(),
  unique (user_id, source_id)
);
create index card_transactions_card_idx on public.card_transactions (card_id, happened_at);
alter table public.card_transactions enable row level security;

create policy card_txn_owner_read on public.card_transactions for select to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.credit_cards c where c.id = card_id and c.user_id = (select auth.uid())));
create policy card_txn_owner_delete on public.card_transactions for delete to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.credit_cards c where c.id = card_id and c.user_id = (select auth.uid())));

-- One private key per person for the email script. Only its SHA-256 is kept.
create table public.card_alert_keys (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  key_hash text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
alter table public.card_alert_keys enable row level security;

create policy card_alert_key_owner_read on public.card_alert_keys for select to authenticated
  using (user_id = (select auth.uid()));
create policy card_alert_key_owner_add on public.card_alert_keys for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy card_alert_key_owner_delete on public.card_alert_keys for delete to authenticated
  using (user_id = (select auth.uid()));

-- Saves parsed alerts for whoever owns the key. Each alert:
-- {source_id, last4, amount, kind, merchant, happened_at}. Cards are matched
-- by last 4 digits; repeats (same source_id) are skipped.
create function public.ingest_card_alerts(p_key text, p_alerts jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_alert jsonb;
  v_card uuid;
  v_cards int;
  v_added int := 0;
  v_repeat int := 0;
  v_unmatched text[] := '{}';
  v_rows int;
begin
  if p_key is null or char_length(p_key) < 32 then
    raise exception 'bad key' using errcode = '28000';
  end if;
  select user_id into v_user from public.card_alert_keys
    where key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex');
  if v_user is null then
    raise exception 'bad key' using errcode = '28000';
  end if;
  update public.card_alert_keys set last_used_at = now() where user_id = v_user;

  if jsonb_typeof(p_alerts) <> 'array' or jsonb_array_length(p_alerts) > 500 then
    raise exception 'bad alerts' using errcode = '22023';
  end if;

  for v_alert in select * from jsonb_array_elements(p_alerts) loop
    select count(*), min(id::text)::uuid into v_cards, v_card
      from public.credit_cards
      where user_id = v_user and last4 = v_alert->>'last4';
    if v_cards <> 1 then
      v_unmatched := array_append(v_unmatched, coalesce(v_alert->>'last4', '?'));
      continue;
    end if;
    insert into public.card_transactions
      (user_id, card_id, amount, kind, merchant, happened_at, source_id)
    values (
      v_user, v_card,
      (v_alert->>'amount')::bigint,
      coalesce(v_alert->>'kind', 'spend'),
      left(v_alert->>'merchant', 80),
      (v_alert->>'happened_at')::timestamptz,
      v_alert->>'source_id'
    )
    on conflict (user_id, source_id) do nothing;
    get diagnostics v_rows = row_count;
    if v_rows = 1 then v_added := v_added + 1; else v_repeat := v_repeat + 1; end if;
  end loop;

  return jsonb_build_object(
    'added', v_added,
    'repeats', v_repeat,
    'unmatched', to_jsonb(array(select distinct unnest(v_unmatched)))
  );
end;
$$;

revoke all on function public.ingest_card_alerts(text, jsonb) from public;
grant execute on function public.ingest_card_alerts(text, jsonb) to anon, authenticated;
