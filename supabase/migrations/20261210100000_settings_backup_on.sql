-- The day of the owner's last backup download, for the monthly nudge.
alter table public.settings add column if not exists backup_on date;
