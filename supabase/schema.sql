-- Phase 4 schema for Envelope Budget
-- Paste this into the Supabase SQL editor (Dashboard → SQL → New query) and run once.
-- All money is integer millimes. RLS keeps every row private to its owner.

-- Envelopes: one row per category for the current budget period.
-- (Multi-month history and carry-over come later; this matches the Phase 3 model.)
create table public.envelopes (
  id          text not null,
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null,
  budgeted    integer not null check (budgeted >= 0), -- millimes
  created_at  timestamptz not null default now(),
  primary key (user_id, id) -- per user, so two users can both have a "rent" envelope
);

-- Expenses belong to a user and an envelope.
create table public.expenses (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  envelope_id   text not null,
  amount        integer not null, -- millimes; positive = spend, negative = refund
  date          date not null,
  note          text,
  created_at    timestamptz not null default now(),
  constraint expenses_envelope_fk
    foreign key (user_id, envelope_id)
    references public.envelopes (user_id, id)
    on delete cascade
);

-- Monthly income (so unassigned can be computed). One row per user per month.
create table public.month_income (
  user_id   uuid not null references auth.users (id) on delete cascade,
  month     text not null check (month ~ '^\d{4}-\d{2}$'), -- "YYYY-MM"
  income    integer not null check (income >= 0), -- millimes
  one_month boolean not null default false, -- true: applies to its month only, not to later months
  primary key (user_id, month)
);

create index expenses_user_date_idx on public.expenses (user_id, date);
create index envelopes_user_idx on public.envelopes (user_id);

alter table public.envelopes enable row level security;
alter table public.expenses enable row level security;
alter table public.month_income enable row level security;

create policy "envelopes_owner"
  on public.envelopes for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "expenses_owner"
  on public.expenses for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "month_income_owner"
  on public.month_income for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Live updates between devices (step 4.4): let Supabase Realtime announce changes to these tables.
-- Row level security still applies: a signed-in person only receives their own rows.
alter publication supabase_realtime add table public.envelopes, public.expenses, public.month_income;

-- Profile (step V3): the name and the light/dark choice of each person, kept on their account.
create table if not exists public.profiles (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  display_name  text not null default '' check (char_length(display_name) <= 40),
  theme         text not null default 'system' check (theme in ('system', 'light', 'dark')),
  updated_at    timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles_owner" on public.profiles;
create policy "profiles_owner"
  on public.profiles for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Archive (step V4): a set date hides the envelope from the lists and totals; its expenses stay.
alter table public.envelopes add column if not exists archived_at timestamptz;

-- Currency label (step V6).
alter table public.profiles add column if not exists currency text not null default 'TND'
  check (currency ~ '^[A-Z]{3}$');

-- Carry-over (step 5.0): unspent money of earlier months moves into the envelope.
alter table public.envelopes add column if not exists carry_over boolean not null default false;
alter table public.envelopes add column if not exists carry_from text;

alter table public.envelopes drop constraint if exists envelopes_carry_check;
alter table public.envelopes add constraint envelopes_carry_check check (
  (carry_over = false and carry_from is null)
  or (carry_over = true and carry_from is not null and carry_from ~ '^\d{4}-(0[1-9]|1[0-2])$')
);

-- Per-month budgets (step 5.2): one row per envelope per month. envelopes.budgeted stays the
-- base budget; the latest row at or before a month wins, months before the first row keep the base.
create table if not exists public.envelope_budgets (
  user_id     uuid not null references auth.users (id) on delete cascade,
  envelope_id text not null,
  month       text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'), -- "YYYY-MM"
  budgeted    integer not null check (budgeted >= 0), -- millimes
  one_month   boolean not null default false, -- true: applies to its month only, not to later months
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

-- Account deletion (App Store requirement): the app calls rpc("delete_own_account"). The function
-- deletes auth.uid()'s own auth.users row; every user table cascades on that delete.
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
