-- Phone notifications (owner, 24 Dec 2026). When the Gmail script saves a
-- card spend or a bank payment from an alert email, the owner's phone gets a
-- notification. Each phone that turned them on in Settings keeps one row
-- here (its Web Push address and keys). Every saved card and bank row is
-- notified at most once (notified_at).

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) between 20 and 200),
  auth text not null check (char_length(auth) between 8 and 100),
  created_at timestamptz not null default now(),
  unique (user_id, endpoint)
);
alter table public.push_subscriptions enable row level security;

create policy push_owner_read on public.push_subscriptions for select to authenticated
  using (user_id = (select auth.uid()));
create policy push_owner_insert on public.push_subscriptions for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy push_owner_delete on public.push_subscriptions for delete to authenticated
  using (user_id = (select auth.uid()));

-- Rows saved before this are never notified.
alter table public.card_transactions add column notified_at timestamptz;
alter table public.bank_transactions add column notified_at timestamptz;
update public.card_transactions set notified_at = now();
update public.bank_transactions set notified_at = now();

-- For the key's owner: the alerts just sent (by source_id) that haven't been
-- notified yet, and the phones to notify. Marks them notified, so a repeat
-- run never sends the same one twice. Returns
-- {subscriptions: [{endpoint, p256dh, auth}],
--  card: [{amount, kind, merchant, card}], bank: [{amount, kind, party}]}.
create function public.alert_notifications(p_key text, p_source_ids text[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_card jsonb;
  v_bank jsonb;
  v_subs jsonb;
begin
  if p_key is null or char_length(p_key) < 32 then
    raise exception 'bad key' using errcode = '28000';
  end if;
  select user_id into v_user from public.card_alert_keys
    where key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex');
  if v_user is null then
    raise exception 'bad key' using errcode = '28000';
  end if;
  if p_source_ids is null or cardinality(p_source_ids) > 500 then
    raise exception 'bad ids' using errcode = '22023';
  end if;

  with marked as (
    update public.card_transactions t set notified_at = now()
    where t.user_id = v_user and t.notified_at is null
      and t.source_id = any (p_source_ids)
    returning t.amount, t.kind, t.merchant, t.card_id, t.happened_at
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'amount', m.amount, 'kind', m.kind, 'merchant', m.merchant, 'card', c.label)
      order by m.happened_at), '[]'::jsonb)
    into v_card
    from marked m join public.credit_cards c on c.id = m.card_id;

  with marked as (
    update public.bank_transactions t set notified_at = now()
    where t.user_id = v_user and t.notified_at is null
      and t.source_id = any (p_source_ids)
    returning t.amount, t.kind, t.party, t.happened_at
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'amount', m.amount, 'kind', m.kind, 'party', m.party)
      order by m.happened_at), '[]'::jsonb)
    into v_bank
    from marked m;

  select coalesce(jsonb_agg(jsonb_build_object(
      'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb)
    into v_subs
    from public.push_subscriptions s where s.user_id = v_user;

  return jsonb_build_object('subscriptions', v_subs, 'card', v_card, 'bank', v_bank);
end;
$$;

-- Phones the push service says are gone (uninstalled, turned off) are
-- removed, for the key's owner only.
create function public.forget_push_endpoints(p_key text, p_endpoints text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  if p_key is null or char_length(p_key) < 32 then
    raise exception 'bad key' using errcode = '28000';
  end if;
  select user_id into v_user from public.card_alert_keys
    where key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex');
  if v_user is null then
    raise exception 'bad key' using errcode = '28000';
  end if;
  delete from public.push_subscriptions
    where user_id = v_user and endpoint = any (p_endpoints);
end;
$$;

revoke all on function public.alert_notifications(text, text[]) from public;
grant execute on function public.alert_notifications(text, text[]) to anon, authenticated;
revoke all on function public.forget_push_endpoints(text, text[]) from public;
grant execute on function public.forget_push_endpoints(text, text[]) to anon, authenticated;
