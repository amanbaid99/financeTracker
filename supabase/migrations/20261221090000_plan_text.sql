-- The plan: a few points the owner writes, shown on Status under the big
-- card as a reminder to follow. One point per line. settings already has
-- RLS (owner only).
alter table public.settings
  add column plan_text text check (plan_text is null or char_length(plan_text) <= 2000);
