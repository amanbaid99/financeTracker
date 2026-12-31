-- HSBC sends the card statement only as a locked PDF (owner, 31 Dec 2026).
-- Its password is your date of birth (DDMMYY) and the card number's last 6
-- digits. The owner chose to keep those in the database: the date of birth
-- is already on profiles, and the last 6 digits go here.
alter table public.credit_cards
  add column if not exists last6 text check (last6 is null or last6 ~ '^\d{6}$');

-- The passwords to try on a statement PDF, for whoever owns the email key.
-- Only the Gmail script holds the key; a wrong one raises 28000.
create or replace function public.card_statement_passwords(p_key text)
returns text[]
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
  return coalesce((
    select array_agg(distinct to_char(p.dob, 'DDMMYY') || c.last6)
    from public.credit_cards c
    join public.profiles p on p.user_id = c.user_id
    where c.user_id = v_user and c.last6 is not null and p.dob is not null
  ), '{}');
end;
$$;

revoke all on function public.card_statement_passwords(text) from public;
grant execute on function public.card_statement_passwords(text) to anon, authenticated;
