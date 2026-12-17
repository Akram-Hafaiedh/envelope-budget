-- Step V4: archive an envelope instead of deleting it. An archived envelope is hidden from the lists and the totals,
-- but its expenses stay in the history. Paste into the Supabase SQL editor and run once. Safe to run twice.

alter table public.envelopes add column if not exists archived_at timestamptz;
