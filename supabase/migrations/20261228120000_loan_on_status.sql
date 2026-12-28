-- Show a loan's progress on Status, the home screen (owner, 28 Dec 2026):
-- a small row with how much is repaid. Off unless switched on in Edit.
alter table public.loans add column on_status boolean not null default false;
