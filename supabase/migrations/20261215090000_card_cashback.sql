-- Cashback this month (owner, 15 Dec 2026). Each card can keep its cashback
-- buckets (rate, monthly cap, which spends count), and each spend from an
-- alert email remembers whether it came via UPI and which bucket the owner
-- moved it to. The page adds up the calendar month in IST.

alter table public.credit_cards
  add column cashback jsonb check (
    cashback is null
    or (jsonb_typeof(cashback) = 'array' and pg_column_size(cashback) <= 8000)
  );

alter table public.card_transactions
  add column via_upi boolean not null default false,
  add column bucket text check (bucket is null or bucket ~ '^[a-z0-9_-]{1,40}$');

-- The owner can move a spend to another bucket, and nothing else: only the
-- bucket column can be updated.
revoke update on public.card_transactions from authenticated, anon;
grant update (bucket) on public.card_transactions to authenticated;
create policy card_txn_owner_bucket on public.card_transactions for update to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.credit_cards c where c.id = card_id and c.user_id = (select auth.uid())))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.credit_cards c where c.id = card_id and c.user_id = (select auth.uid())));

-- Same as before, plus via_upi from the alert.
create or replace function public.ingest_card_alerts(p_key text, p_alerts jsonb)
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

  if jsonb_typeof(p_alerts) <> 'array' or jsonb_array_length(p_alerts) > 500 then
    raise exception 'bad alerts' using errcode = '22023';
  end if;

  for v_alert in select * from jsonb_array_elements(p_alerts) loop
    select count(*), min(id::text)::uuid into v_cards, v_card
      from public.credit_cards
      where user_id = v_user
        and (last4 = v_alert->>'last4' or addon_last4 = v_alert->>'last4');
    if v_cards <> 1 then
      v_unmatched := array_append(v_unmatched, coalesce(v_alert->>'last4', '?'));
      continue;
    end if;
    insert into public.card_transactions
      (user_id, card_id, amount, kind, merchant, happened_at, source_id, via_upi)
    values (
      v_user, v_card,
      (v_alert->>'amount')::bigint,
      coalesce(v_alert->>'kind', 'spend'),
      left(v_alert->>'merchant', 80),
      (v_alert->>'happened_at')::timestamptz,
      v_alert->>'source_id',
      coalesce((v_alert->>'via_upi')::boolean, false)
    )
    on conflict (user_id, source_id) do nothing;
    get diagnostics v_rows = row_count;
    if v_rows = 1 then v_added := v_added + 1; else v_repeat := v_repeat + 1; end if;
  end loop;

  v_unmatched := array(select distinct unnest(v_unmatched) order by 1);
  update public.card_alert_keys
    set last_used_at = now(), last_added = v_added, last_unmatched = v_unmatched
    where user_id = v_user;

  return jsonb_build_object(
    'added', v_added,
    'repeats', v_repeat,
    'unmatched', to_jsonb(v_unmatched)
  );
end;
$$;

revoke all on function public.ingest_card_alerts(text, jsonb) from public;
grant execute on function public.ingest_card_alerts(text, jsonb) to anon, authenticated;
