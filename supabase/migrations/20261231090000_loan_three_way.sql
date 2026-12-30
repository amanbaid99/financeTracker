-- A loan kept in step with a goal and money owed to you (owner, 31 Dec
-- 2026, for the Mom loan, temporary). When what's left on the loan
-- changes, the goal saving to close it (goals.loan_id) gets that as its
-- target, so Budget plans for what's left. The Credit item it names gets
-- the amount borrowed plus `receivable_extra` (paid before it was tracked),
-- so paying the loan doesn't change what's owed to you.

alter table public.loans
  add column receivable_item_id uuid references public.runway_items (id) on delete set null,
  add column receivable_extra bigint not null default 0 check (receivable_extra >= 0);

create or replace function public.sync_loan_links()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.outstanding is distinct from old.outstanding then
    update public.goals
      set target_today = greatest(new.outstanding, 0)
      where loan_id = new.id and user_id = new.user_id;
  end if;
  if new.receivable_item_id is not null
    and (new.principal is distinct from old.principal
      or new.receivable_extra is distinct from old.receivable_extra
      or new.receivable_item_id is distinct from old.receivable_item_id) then
    update public.runway_items
      set amount = coalesce(new.principal, 0) + new.receivable_extra
      where id = new.receivable_item_id and user_id = new.user_id;
  end if;
  return new;
end;
$$;

create trigger loans_sync_links
  after update on public.loans
  for each row execute function public.sync_loan_links();
