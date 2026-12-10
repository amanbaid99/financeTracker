-- Tables no screen, action or database function uses any more: the old
-- radar, insurance, income log, month bills and planned expenses. Kept:
-- runway_items (Debit and Credit lines), budget_ratio_plans (the Budget),
-- expenses, income_streams, goal_allocations, allocation_plans and
-- portfolio_reviews (still read by app_snapshot and goal coverage).

drop function if exists public.radar_latest_snapshots();
drop table if exists public.radar_snapshots;
drop table if exists public.radar_watchlist;
drop table if exists public.radar_access;

drop table if exists public.income_entries;
drop function if exists public.check_income_entry();

drop table if exists public.insurance_policies;
drop table if exists public.month_bills;
drop table if exists public.bill_status;
drop table if exists public.planned_expenses;
