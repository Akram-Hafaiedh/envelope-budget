-- Step V6: the currency each person shows next to amounts. Only a label, nothing is converted.
-- Paste into the Supabase SQL editor and run once. Safe to run twice.

alter table public.profiles add column if not exists currency text not null default 'TND'
  check (currency ~ '^[A-Z]{3}$');
