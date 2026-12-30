-- Functions from removed screens that nothing calls (cleanup, 31 Dec 2026):
-- the old SIP plan confirm and reset, and the update reminder snooze.

drop function if exists public.confirm_hybrid_plan(text, jsonb, jsonb, jsonb, bigint, bigint, jsonb);
drop function if exists public.reset_monthly_planning(boolean);
drop function if exists public.snooze_update(text, date);
