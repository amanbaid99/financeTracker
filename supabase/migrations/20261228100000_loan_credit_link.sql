-- A loan can carry money coming back on Status (owner, 28 Dec 2026: a loan
-- from your own savings, kept in Overall as money owed to you). Linked, the
-- item always equals what's left on the loan, so a payment logged on the
-- loan lowers it too, and it's done when the loan reaches 0.

alter table public.loans
  add column credit_item_id uuid unique references public.runway_items (id) on delete set null;

create or replace function public.sync_loan_credit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.credit_item_id is null then
    return new;
  end if;
  -- The item must be your own money coming back (RLS hides anyone else's).
  if not exists (
    select 1 from public.runway_items
    where id = new.credit_item_id and user_id = new.user_id and kind = 'owed_to_me'
  ) then
    raise exception 'not your item' using errcode = '42501';
  end if;
  if new.outstanding > 0 then
    -- Back on the list only when just linked, or the loan was at 0 (a
    -- payment removed); a Remove on Status otherwise stays removed.
    update public.runway_items
      set amount = least(new.outstanding, 100000000),
        done = case
          when tg_op = 'INSERT'
            or old.credit_item_id is distinct from new.credit_item_id
            or old.outstanding <= 0 then false
          else done end
      where id = new.credit_item_id;
  else
    update public.runway_items set done = true where id = new.credit_item_id;
  end if;
  return new;
end;
$$;

create trigger loans_sync_credit
  after insert or update of outstanding, credit_item_id on public.loans
  for each row execute function public.sync_loan_credit();

-- A loan that carries money coming back is a loan from your own savings:
-- you don't owe anyone, so it stays out of net worth (owner, 28 Dec 2026).
create or replace function public.record_net_worth(uid uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Skip while an account is being deleted.
  if uid is null or not exists (select 1 from auth.users where id = uid) then
    return;
  end if;
  insert into net_worth_history (user_id, day, assets, liabilities, card_bills)
  values (
    uid,
    (now() at time zone 'Asia/Kolkata')::date,
    coalesce((select sum(current_value) from holdings where user_id = uid), 0),
    coalesce((select sum(outstanding) from loans
      where user_id = uid and credit_item_id is null), 0),
    0
  )
  on conflict (user_id, day) do update
    set assets = excluded.assets,
        liabilities = excluded.liabilities,
        card_bills = 0,
        updated_at = now();
end;
$$;
revoke all on function public.record_net_worth(uuid) from public, anon, authenticated;

-- Linking or unlinking changes net worth, so record it then too.
drop trigger if exists loans_net_worth on public.loans;
create trigger loans_net_worth
  after insert or update of outstanding, user_id, credit_item_id or delete on public.loans
  for each row execute function public.net_worth_changed();
