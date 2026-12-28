-- Self loan tools removed (owner, 28 Dec 2026: simpler). A loan no longer
-- carries money coming back, and every loan counts in net worth again.

drop trigger if exists loans_sync_credit on public.loans;
drop function if exists public.sync_loan_credit();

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
    coalesce((select sum(outstanding) from loans where user_id = uid), 0),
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

drop trigger if exists loans_net_worth on public.loans;
create trigger loans_net_worth
  after insert or update of outstanding, user_id or delete on public.loans
  for each row execute function public.net_worth_changed();

alter table public.loans drop column if exists credit_item_id;
