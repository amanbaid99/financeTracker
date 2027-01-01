-- The Splitter (owner, 1 Jan 2027): shared ledgers with people, like a
-- split app. Each person has one balance. A person can get a Splitter-only
-- login (member_email): they see that one ledger and nothing else, and can
-- add, change and remove its entries.

create table public.split_people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  -- Their Splitter-only login, lower case. One ledger per login.
  member_email text unique check (
    member_email is null
    or (member_email = lower(member_email) and member_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')
  ),
  -- What the member sees the owner called: the owner's first name.
  owner_name text not null default '' check (char_length(owner_name) <= 40),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);
alter table public.split_people enable row level security;

create table public.split_entries (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.split_people (id) on delete cascade,
  -- The ledger's owner, copied from the person (trigger below).
  user_id uuid not null references auth.users (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete set null,
  -- expense: something bought. settle: money paid to the other person.
  kind text not null check (kind in ('expense', 'settle')),
  note text not null check (char_length(btrim(note)) between 1 and 80),
  amount bigint not null check (amount between 1 and 100000000),
  -- Who paid, from the owner's side: 'owner' or 'member' (the person).
  paid_by text not null check (paid_by in ('owner', 'member')),
  -- The owner's share of an expense. Null for settle.
  owner_share bigint check (owner_share is null or owner_share >= 0),
  on_date date not null,
  -- The owner's card or UPI spend this is, if tagged.
  spend_source text check (spend_source in ('card', 'bank')),
  spend_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'expense') = (owner_share is not null)),
  check (owner_share is null or owner_share <= amount),
  check ((spend_source is null) = (spend_id is null))
);
alter table public.split_entries enable row level security;
create index split_entries_person on public.split_entries (person_id, on_date desc);
create unique index split_entries_spend on public.split_entries (spend_source, spend_id)
  where spend_id is not null;

/** The signed-in user's email from their token, lower case. */
create or replace function public.split_my_email()
returns text
language sql
stable
set search_path = ''
as $$
  select lower(nullif((select auth.jwt()) ->> 'email', ''))
$$;

/** Can the caller see and change this person's ledger: its owner or member. */
create or replace function public.split_can(p uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.split_people s
    where s.id = p
      and (s.user_id = (select auth.uid()) or s.member_email = public.split_my_email())
  )
$$;

/** Is the caller someone's Splitter-only member. */
create or replace function public.split_is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.split_people s
    where s.member_email = public.split_my_email()
  )
$$;

revoke all on function public.split_can(uuid) from public, anon;
revoke all on function public.split_is_member() from public, anon;
grant execute on function public.split_can(uuid) to authenticated;
grant execute on function public.split_is_member() to authenticated;
grant execute on function public.split_my_email() to authenticated;

-- People: the owner manages them; the member can only read their own.
-- A member can't add people of their own.
create policy split_people_read on public.split_people for select to authenticated
  using (user_id = (select auth.uid()) or member_email = (select public.split_my_email()));
create policy split_people_insert on public.split_people for insert to authenticated
  with check (user_id = (select auth.uid()) and not (select public.split_is_member()));
create policy split_people_update on public.split_people for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy split_people_delete on public.split_people for delete to authenticated
  using (user_id = (select auth.uid()));

-- Inviting a member: the owner (an admin) sets member_email, which puts the
-- email on the invite list. Only admins may, as with the invite list.
create or replace function public.split_people_invite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.member_email is not null
     and new.member_email is distinct from (case when tg_op = 'UPDATE' then old.member_email end) then
    if not public.is_admin() then
      raise exception 'Only admins can give someone a login' using errcode = 'insufficient_privilege';
    end if;
    if new.member_email = public.caller_email() then
      raise exception 'That''s your own email' using errcode = 'invalid_parameter_value';
    end if;
    insert into public.allowed_emails (email, note)
    values (new.member_email, 'Splitter')
    on conflict (email) do nothing;
  end if;
  -- A login taken away stops new sign-ups with it.
  if tg_op = 'UPDATE' and old.member_email is not null
     and new.member_email is distinct from old.member_email then
    delete from public.allowed_emails where email = old.member_email and note = 'Splitter';
  end if;
  if tg_op = 'INSERT' then
    new.owner_name := coalesce(
      (select left(split_part(btrim(p.name), ' ', 1), 40) from public.profiles p where p.user_id = new.user_id),
      ''
    );
  end if;
  return new;
end;
$$;
revoke all on function public.split_people_invite() from public, anon, authenticated;
create trigger split_people_invite
  before insert or update of member_email on public.split_people
  for each row execute function public.split_people_invite();

-- Entries: owner and member alike.
create policy split_entries_read on public.split_entries for select to authenticated
  using ((select public.split_can(person_id)));
create policy split_entries_insert on public.split_entries for insert to authenticated
  with check ((select public.split_can(person_id)));
create policy split_entries_update on public.split_entries for update to authenticated
  using ((select public.split_can(person_id)))
  with check ((select public.split_can(person_id)));
create policy split_entries_delete on public.split_entries for delete to authenticated
  using ((select public.split_can(person_id)));

-- The owner id comes from the person, the ledger can't move, and only the
-- owner can tag their own spends.
create or replace function public.split_entries_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  select s.user_id into owner from public.split_people s where s.id = new.person_id;
  if tg_op = 'UPDATE' and new.person_id <> old.person_id then
    raise exception 'An entry can''t move to another ledger' using errcode = 'invalid_parameter_value';
  end if;
  new.user_id := owner;
  if tg_op = 'UPDATE' then
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    new.updated_at := now();
  end if;
  if new.spend_id is not null and (
       tg_op = 'INSERT'
       or new.spend_id is distinct from old.spend_id
       or new.spend_source is distinct from old.spend_source
     ) then
    if (select auth.uid()) is distinct from owner then
      raise exception 'Only the ledger''s owner can tag a spend' using errcode = 'insufficient_privilege';
    end if;
    if new.spend_source = 'card' and not exists (
      select 1 from public.card_transactions t where t.id = new.spend_id and t.user_id = owner
    ) or new.spend_source = 'bank' and not exists (
      select 1 from public.bank_transactions t where t.id = new.spend_id and t.user_id = owner
    ) then
      raise exception 'That spend isn''t yours' using errcode = 'insufficient_privilege';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.split_entries_check() from public, anon, authenticated;
create trigger split_entries_check
  before insert or update on public.split_entries
  for each row execute function public.split_entries_check();

grant select, insert, update, delete on public.split_people to authenticated;
grant select, insert, update, delete on public.split_entries to authenticated;
