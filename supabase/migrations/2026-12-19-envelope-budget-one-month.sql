-- "This month only" budgets (step 5.2 follow-up): a row flagged one_month applies to its month
-- and no later one; the months after it fall back to the previous permanent row or the base budget.
alter table public.envelope_budgets add column if not exists one_month boolean not null default false;
