-- Wishlist learns from what you bought (owner, 22 Dec 2026): a type for each
-- want, whether a bought one was worth it, when it left the list, and a
-- Skipped status so dropped wants stay as history instead of being deleted.
alter table public.mind_items
  add column category text not null default 'other'
    check (category in ('gadget', 'clothes', 'home', 'trip', 'hobby', 'other')),
  -- Only for a bought want: true worth it, false not, null not answered yet.
  add column worth boolean,
  -- When it left the list (bought, made a goal or skipped). Null while open.
  add column done_at timestamptz;

alter table public.mind_items drop constraint mind_items_status_check;
alter table public.mind_items
  add constraint mind_items_status_check
    check (status in ('open', 'handled', 'goal', 'skipped'));

update public.mind_items set done_at = updated_at where status <> 'open';
