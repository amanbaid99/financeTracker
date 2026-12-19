-- CAS statements from email (owner, 19 Dec 2026). The Gmail script sends a
-- CAS PDF attachment to /api/cas_email, which reads it and saves the
-- fund-level result here (no PAN, folio or names: see api/_casreader.py).
-- Nothing changes in holdings until the owner taps Review on Status and
-- confirms, as with an uploaded statement.

create table public.pending_statements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  email_id text not null check (char_length(email_id) between 1 and 200),
  source text not null check (char_length(source) <= 40),
  statement_date date,
  received_at timestamptz not null,
  statement jsonb not null check (jsonb_typeof(statement) = 'object'),
  status text not null default 'new' check (status in ('new', 'done', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (user_id, email_id)
);
alter table public.pending_statements enable row level security;

create index pending_statements_user_new
  on public.pending_statements (user_id, received_at desc) where status = 'new';

-- Rows are only added by ingest_cas_statement (the email key). The owner can
-- read them, mark them reviewed or dismissed, and delete them.
create policy pending_statement_owner_read on public.pending_statements
  for select to authenticated using (user_id = (select auth.uid()));
create policy pending_statement_owner_update on public.pending_statements
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy pending_statement_owner_delete on public.pending_statements
  for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.pending_statements from anon;
grant select, update, delete on public.pending_statements to authenticated;

-- Checks the email script's key before a statement is read. Raises 28000
-- when it's wrong.
create function public.check_alert_key(p_key text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_key is null or char_length(p_key) < 32 or not exists (
    select 1 from public.card_alert_keys
    where key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')
  ) then
    raise exception 'bad key' using errcode = '28000';
  end if;
  return true;
end;
$$;

revoke all on function public.check_alert_key(text) from public;
grant execute on function public.check_alert_key(text) to anon, authenticated;

-- Saves a read statement for whoever owns the key. The same email twice is
-- skipped. Returns {added: true|false}.
create function public.ingest_cas_statement(
  p_key text,
  p_email_id text,
  p_received_at timestamptz,
  p_statement jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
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
  if jsonb_typeof(p_statement) <> 'object'
     or jsonb_typeof(p_statement->'holdings') <> 'array'
     or octet_length(p_statement::text) > 500000
     or p_received_at > now() + interval '1 day' then
    raise exception 'bad statement' using errcode = '22023';
  end if;

  insert into public.pending_statements
    (user_id, email_id, source, statement_date, received_at, statement)
  values (
    v_user,
    p_email_id,
    left(coalesce(p_statement->>'source', 'CAS'), 40),
    (p_statement->>'statementDate')::date,
    p_received_at,
    p_statement
  )
  on conflict (user_id, email_id) do nothing;
  get diagnostics v_rows = row_count;
  return jsonb_build_object('added', v_rows = 1);
end;
$$;

revoke all on function public.ingest_cas_statement(text, text, timestamptz, jsonb) from public;
grant execute on function public.ingest_cas_statement(text, text, timestamptz, jsonb)
  to anon, authenticated;
