-- Step 4.4: live updates between devices.
-- Run once in the Supabase SQL editor on a project that already has the tables.
-- Safe to run twice: a table that is already published is skipped.
do $$
declare t text;
begin
  foreach t in array array['envelopes', 'expenses', 'month_income'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
