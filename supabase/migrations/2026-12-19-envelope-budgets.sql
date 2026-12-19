-- Per-month budgets (step 5.2): one row per envelope per month.
-- envelopes.budgeted stays the base budget; the latest row at or before a month wins,
-- the same "latest earlier month" rule month_income uses. Months before the first row
-- keep the base budget.
create table if not exists public.envelope_budgets (
  user_id     uuid not null references auth.users (id) on delete cascade,
  envelope_id text not null,
  month       text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'), -- "YYYY-MM"
  budgeted    integer not null check (budgeted >= 0), -- millimes
  primary key (user_id, envelope_id, month),
  constraint envelope_budgets_envelope_fk
    foreign key (user_id, envelope_id)
    references public.envelopes (user_id, id)
    on delete cascade
);

alter table public.envelope_budgets enable row level security;

drop policy if exists "envelope_budgets_owner" on public.envelope_budgets;
create policy "envelope_budgets_owner"
  on public.envelope_budgets for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

alter publication supabase_realtime add table public.envelope_budgets;
