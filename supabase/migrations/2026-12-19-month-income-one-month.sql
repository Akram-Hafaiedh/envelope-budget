-- "This month only" income (parity with envelope budgets, step 5.2): a row flagged one_month
-- applies to its month and no later one; later months fall back to the previous permanent row.
alter table public.month_income add column if not exists one_month boolean not null default false;
