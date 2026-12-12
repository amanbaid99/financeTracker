-- Kotak's daily balance email sets the bank balance on its own (owner asked,
-- 12 Dec 2026). It uses the combined available balance and counts from the
-- moment the email was sent, like a typed balance does. A balance typed
-- after the email wins until the next one arrives.

alter table public.settings
  add column if not exists bank_balance_emailed boolean not null default false;

-- p_balance: {source_id, balance, account_last4, on, at}. Returns
-- {updated: true} when it's newer than the balance already saved.
create function public.ingest_bank_balance(p_key text, p_balance jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_at timestamptz;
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
  if jsonb_typeof(p_balance) <> 'object' then
    raise exception 'bad balance' using errcode = '22023';
  end if;
  v_at := (p_balance->>'at')::timestamptz;
  if v_at > now() + interval '1 day' then
    raise exception 'bad balance' using errcode = '22023';
  end if;

  insert into public.settings
    (user_id, bank_balance, bank_balance_on, bank_balance_at, bank_balance_emailed)
  values (
    v_user,
    (p_balance->>'balance')::bigint,
    (p_balance->>'on')::date,
    v_at,
    true
  )
  on conflict (user_id) do update set
    bank_balance = excluded.bank_balance,
    bank_balance_on = excluded.bank_balance_on,
    bank_balance_at = excluded.bank_balance_at,
    bank_balance_emailed = true
  where public.settings.bank_balance_at is null
     or public.settings.bank_balance_at < excluded.bank_balance_at;
  get diagnostics v_rows = row_count;
  return jsonb_build_object('updated', v_rows = 1);
end;
$$;

revoke all on function public.ingest_bank_balance(text, jsonb) from public;
grant execute on function public.ingest_bank_balance(text, jsonb) to anon, authenticated;
