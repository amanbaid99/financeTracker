-- HDFC card statements are locked PDFs too (owner, 31 Dec 2026). Their
-- password is the first 4 letters of your name in capitals and your birth
-- day and month (DDMM), built from the profile, so nothing new is stored.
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
    select array_agg(distinct pw) from (
      -- HSBC: date of birth (DDMMYY) and the card's last 6 digits.
      select to_char(p.dob, 'DDMMYY') || c.last6 as pw
      from public.credit_cards c
      join public.profiles p on p.user_id = c.user_id
      where c.user_id = v_user and c.last6 is not null and p.dob is not null
      union
      -- HDFC: first 4 letters of the name and DDMM of the date of birth.
      select upper(left(regexp_replace(p.name, '[^A-Za-z]', '', 'g'), 4))
        || to_char(p.dob, 'DDMM')
      from public.profiles p
      where p.user_id = v_user and p.dob is not null
        and char_length(regexp_replace(coalesce(p.name, ''), '[^A-Za-z]', '', 'g')) >= 4
    ) t
  ), '{}');
end;
$$;

revoke all on function public.card_statement_passwords(text) from public;
grant execute on function public.card_statement_passwords(text) to anon, authenticated;
