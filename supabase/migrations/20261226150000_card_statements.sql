-- Card statement emails become a bill on the card (owner, 26 Dec 2026:
-- saved on their own, like card spends). Called by /sync/card-alerts with
-- the Gmail script's key. One bill per card per statement month: a repeat
-- email, or a bill already typed for that month, is left as it is.
-- The card is the one whose number ends with the digits the email shows
-- (SBI shows two); none or more than one, and it's skipped as unmatched.
create or replace function public.ingest_card_statements(p_key text, p_statements jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_s jsonb;
  v_card uuid;
  v_label text;
  v_cards int;
  v_end text;
  v_added int := 0;
  v_repeat int := 0;
  v_unmatched text[] := '{}';
  v_new jsonb := '[]'::jsonb;
  v_rows int;
  v_min bigint;
  v_subs jsonb := '[]'::jsonb;
begin
  if p_key is null or char_length(p_key) < 32 then
    raise exception 'bad key' using errcode = '28000';
  end if;
  select user_id into v_user from public.card_alert_keys
    where key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex');
  if v_user is null then
    raise exception 'bad key' using errcode = '28000';
  end if;
  if jsonb_typeof(p_statements) <> 'array' or jsonb_array_length(p_statements) > 50 then
    raise exception 'bad statements' using errcode = '22023';
  end if;

  for v_s in select * from jsonb_array_elements(p_statements) loop
    v_end := v_s->>'ending';
    if v_end is null or v_end !~ '^\d{2,4}$' then
      continue;
    end if;
    select count(*), min(id::text)::uuid into v_cards, v_card
      from public.credit_cards
      where user_id = v_user
        and (right(last4, char_length(v_end)) = v_end
          or right(addon_last4, char_length(v_end)) = v_end);
    if v_cards <> 1 then
      v_unmatched := array_append(v_unmatched, v_end);
      continue;
    end if;
    v_min := nullif(v_s->>'min_due', '')::bigint;
    insert into public.card_bills (user_id, card_id, month, amount, due_date, paid, note)
    values (
      v_user, v_card,
      (left(v_s->>'month', 7) || '-01')::date,
      (v_s->>'amount')::bigint,
      (v_s->>'due_date')::date,
      false,
      case when v_min is not null
        then 'From the statement email. Minimum due Rs ' || v_min::text
        else 'From the statement email' end
    )
    on conflict (card_id, month) do nothing;
    get diagnostics v_rows = row_count;
    if v_rows = 1 then
      v_added := v_added + 1;
      select label into v_label from public.credit_cards where id = v_card;
      v_new := v_new || jsonb_build_array(jsonb_build_object(
        'card', v_label,
        'amount', (v_s->>'amount')::bigint,
        'due_date', v_s->>'due_date'));
    else
      v_repeat := v_repeat + 1;
    end if;
  end loop;

  -- Phones to tell about new bills, only when there are some.
  if v_added > 0 then
    select coalesce(jsonb_agg(jsonb_build_object(
        'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb)
      into v_subs
      from public.push_subscriptions s where s.user_id = v_user;
  end if;

  return jsonb_build_object(
    'added', v_added,
    'repeats', v_repeat,
    'unmatched', to_jsonb(array(select distinct unnest(v_unmatched) order by 1)),
    'bills', v_new,
    'subscriptions', v_subs
  );
end;
$$;

revoke all on function public.ingest_card_statements(text, jsonb) from public;
grant execute on function public.ingest_card_statements(text, jsonb) to anon, authenticated;
