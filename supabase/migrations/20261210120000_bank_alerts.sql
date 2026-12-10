-- Money in and out of the owner's bank account, from the bank's alert
-- emails (sent by the same Gmail script as card spends). The bank balance
-- shown is the one typed last, minus money out and plus money in from
-- alerts that arrived after it was typed.

alter table public.settings
  add column if not exists bank_balance_at timestamptz;

create table public.bank_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  amount bigint not null check (amount > 0),
  kind text not null check (kind in ('debit', 'credit')),
  party text check (party is null or char_length(party) <= 80),
  account_last4 text check (account_last4 is null or account_last4 ~ '^[0-9]{4}$'),
  happened_at timestamptz not null,
  source_id text not null check (char_length(source_id) between 1 and 200),
  created_at timestamptz not null default now(),
  unique (user_id, source_id)
);
create index bank_transactions_user_idx on public.bank_transactions (user_id, happened_at);
alter table public.bank_transactions enable row level security;

-- Only the ingest function below writes rows; the owner can read and delete.
create policy bank_txn_owner_read on public.bank_transactions for select to authenticated
  using (user_id = (select auth.uid()));
create policy bank_txn_owner_delete on public.bank_transactions for delete to authenticated
  using (user_id = (select auth.uid()));

-- Saves parsed bank alerts for whoever owns the card alert key. Each alert:
-- {source_id, amount, kind, party, account_last4, happened_at}. Repeats
-- (same source_id) are skipped.
create function public.ingest_bank_alerts(p_key text, p_alerts jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_alert jsonb;
  v_added int := 0;
  v_repeat int := 0;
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
    insert into public.bank_transactions
      (user_id, amount, kind, party, account_last4, happened_at, source_id)
    values (
      v_user,
      (v_alert->>'amount')::bigint,
      v_alert->>'kind',
      left(v_alert->>'party', 80),
      v_alert->>'account_last4',
      (v_alert->>'happened_at')::timestamptz,
      v_alert->>'source_id'
    )
    on conflict (user_id, source_id) do nothing;
    get diagnostics v_rows = row_count;
    if v_rows = 1 then v_added := v_added + 1; else v_repeat := v_repeat + 1; end if;
  end loop;

  return jsonb_build_object('added', v_added, 'repeats', v_repeat);
end;
$$;

revoke all on function public.ingest_bank_alerts(text, jsonb) from public;
grant execute on function public.ingest_bank_alerts(text, jsonb) to anon, authenticated;
