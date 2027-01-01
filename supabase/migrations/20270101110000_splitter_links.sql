-- Splitter share links (owner, 1 Jan 2027): a secret link per person opens
-- that one ledger without a login. Only these functions read or write
-- through a link, and each checks the token; every table stays closed to
-- signed-out visitors. Turning the link off (share_token null) ends it.

alter table public.split_people
  add column share_token text unique check (share_token is null or share_token ~ '^[A-Za-z0-9_-]{32,64}$');

/** The ledger behind a link: the person, the owner's first name, every entry. */
create or replace function public.split_link_read(t text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'person', jsonb_build_object('id', p.id, 'name', p.name, 'owner_name', p.owner_name),
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'kind', e.kind, 'note', e.note, 'amount', e.amount,
        'paid_by', e.paid_by, 'owner_share', e.owner_share, 'on_date', e.on_date,
        'tagged', e.spend_id is not null,
        'by', case when e.created_by = p.user_id then 'owner' else 'member' end
      ) order by e.on_date desc, e.created_at desc)
      from public.split_entries e where e.person_id = p.id
    ), '[]'::jsonb)
  )
  from public.split_people p
  where t is not null and p.share_token = t
$$;

/** Add (p_id null) or change an entry through a link. Returns its id. */
create or replace function public.split_link_save(
  t text, p_id uuid, p_kind text, p_note text, p_amount bigint,
  p_paid_by text, p_owner_share bigint, p_on_date date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  person uuid;
  tagged boolean;
  out_id uuid;
begin
  select p.id into person from public.split_people p where t is not null and p.share_token = t;
  if person is null then
    raise exception 'This link is turned off' using errcode = 'insufficient_privilege';
  end if;
  if p_on_date > (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'The date can''t be in the future' using errcode = 'invalid_parameter_value';
  end if;
  if p_id is null then
    insert into public.split_entries (person_id, kind, note, amount, paid_by, owner_share, on_date)
    values (person, p_kind, p_note, p_amount, p_paid_by, p_owner_share, p_on_date)
    returning id into out_id;
  else
    select e.spend_id is not null into tagged
    from public.split_entries e where e.id = p_id and e.person_id = person;
    if tagged is null then
      raise exception 'That entry isn''t there any more' using errcode = 'no_data_found';
    end if;
    if tagged then
      raise exception 'This one is linked to a card or UPI spend, so only its owner can change it'
        using errcode = 'insufficient_privilege';
    end if;
    update public.split_entries
    set kind = p_kind, note = p_note, amount = p_amount, paid_by = p_paid_by,
        owner_share = p_owner_share, on_date = p_on_date
    where id = p_id and person_id = person
    returning id into out_id;
  end if;
  return out_id;
end;
$$;

/** Remove an entry through a link. */
create or replace function public.split_link_delete(t text, p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  person uuid;
  n int;
begin
  select p.id into person from public.split_people p where t is not null and p.share_token = t;
  if person is null then
    raise exception 'This link is turned off' using errcode = 'insufficient_privilege';
  end if;
  delete from public.split_entries e
  where e.id = p_id and e.person_id = person and e.spend_id is null;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

revoke all on function public.split_link_read(text) from public;
revoke all on function public.split_link_save(text, uuid, text, text, bigint, text, bigint, date) from public;
revoke all on function public.split_link_delete(text, uuid) from public;
grant execute on function public.split_link_read(text) to anon, authenticated;
grant execute on function public.split_link_save(text, uuid, text, text, bigint, text, bigint, date) to anon, authenticated;
grant execute on function public.split_link_delete(text, uuid) to anon, authenticated;
