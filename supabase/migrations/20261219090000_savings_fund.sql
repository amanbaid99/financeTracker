-- Fund goals (owner, 19 Dec 2026): a pot you put a set amount into each
-- month, with no target or date (a fun fund). The monthly amount lives in
-- goals.planning_settings (fundMonthly); target_today stays 0.
alter type public.goal_type add value if not exists 'savings_fund';
